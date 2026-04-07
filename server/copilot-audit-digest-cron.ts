/**
 * copilot-audit-digest-cron.ts
 *
 * Weekly job that emails the tenant admin a CSV summary of all Copilot PDF
 * exports from the past 7 days. Runs every Monday at 08:00 server time.
 *
 * Recipients: all users with role = 'admin' or 'super_admin' in each tenant.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { copilotExportLogs, users } from "../../drizzle/schema";
import { and, gte, eq, or } from "drizzle-orm";
import { sendEmail } from "./_core/email";

// ── CSV builder ────────────────────────────────────────────────────────────────
function buildCsv(
  rows: Array<{
    id: number;
    userId: number;
    tenantId: number;
    loanId: number;
    conversationId: number;
    filename: string;
    exportedAt: Date | null;
    userName?: string | null;
    userEmail?: string | null;
  }>
): string {
  const header = "Export ID,User,Email,Loan ID,Conversation ID,Filename,Exported At";
  const lines = rows.map((r) =>
    [
      r.id,
      `"${(r.userName ?? "Unknown").replace(/"/g, '""')}"`,
      `"${(r.userEmail ?? "").replace(/"/g, '""')}"`,
      r.loanId,
      r.conversationId,
      `"${r.filename.replace(/"/g, '""')}"`,
      r.exportedAt ? r.exportedAt.toISOString() : "",
    ].join(",")
  );
  return [header, ...lines].join("\n");
}

// ── HTML email body ────────────────────────────────────────────────────────────
function buildHtmlEmail(
  adminName: string,
  weekStart: Date,
  weekEnd: Date,
  rowCount: number
): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
      <h2 style="color:#1d4ed8">Copilot PDF Export Audit — Weekly Digest</h2>
      <p>Hi ${adminName},</p>
      <p>
        Here is the weekly summary of all Copilot PDF exports from your platform
        for the period <strong>${fmt(weekStart)}</strong> – <strong>${fmt(weekEnd)}</strong>.
      </p>
      <table style="border-collapse:collapse;width:100%;margin:16px 0">
        <tr style="background:#f3f4f6">
          <td style="padding:8px 12px;font-weight:600">Total exports this week</td>
          <td style="padding:8px 12px">${rowCount}</td>
        </tr>
      </table>
      <p>The full export log is attached as a CSV file for your compliance records.</p>
      <p style="color:#6b7280;font-size:12px;margin-top:32px">
        This digest is sent automatically every Monday by LendAutomate.
        To view the full audit log, visit <em>Super Admin → Copilot Audit Log</em>.
      </p>
    </div>
  `;
}

// ── Core job function ──────────────────────────────────────────────────────────
export async function sendCopilotAuditDigest(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[CopilotAuditDigest] Database not available");
    return;
  }

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    // 1. Fetch all export logs from the past 7 days with user info
    const logs = await db
      .select({
        id: copilotExportLogs.id,
        userId: copilotExportLogs.userId,
        tenantId: copilotExportLogs.tenantId,
        loanId: copilotExportLogs.loanId,
        conversationId: copilotExportLogs.conversationId,
        filename: copilotExportLogs.filename,
        exportedAt: copilotExportLogs.exportedAt,
        userName: users.name,
        userEmail: users.email,
      })
      .from(copilotExportLogs)
      .leftJoin(users, eq(users.id, copilotExportLogs.userId))
      .where(gte(copilotExportLogs.exportedAt, weekAgo))
      .orderBy(copilotExportLogs.exportedAt);

    if (logs.length === 0) {
      console.log("[CopilotAuditDigest] No exports in the past 7 days — skipping digest");
      return;
    }

    // 2. Group logs by tenant
    const byTenant = new Map<number, typeof logs>();
    for (const log of logs) {
      const list = byTenant.get(log.tenantId) ?? [];
      list.push(log);
      byTenant.set(log.tenantId, list);
    }

    // 3. For each tenant, find admin users and send the digest
    for (const [tenantId, tenantLogs] of byTenant) {
      const admins = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenantId),
            or(eq(users.role, "admin"), eq(users.role, "super_admin"))
          )
        );

      if (admins.length === 0) {
        console.warn(`[CopilotAuditDigest] No admin users found for tenant ${tenantId}`);
        continue;
      }

      const csv = buildCsv(tenantLogs);
      const csvBuffer = Buffer.from(csv, "utf-8");

      for (const admin of admins) {
        if (!admin.email) continue;
        try {
          await sendEmail({
            to: admin.email,
            subject: `[LendAutomate] Weekly Copilot PDF Export Audit — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
            html: buildHtmlEmail(admin.name ?? "Admin", weekAgo, now, tenantLogs.length),
            attachments: [
              {
                filename: `copilot-audit-${tenantId}-${now.toISOString().slice(0, 10)}.csv`,
                content: csvBuffer,
                contentType: "text/csv",
              },
            ],
          });
          console.log(
            `[CopilotAuditDigest] Sent digest to ${admin.email} (tenant ${tenantId}, ${tenantLogs.length} exports)`
          );
        } catch (err) {
          console.error(`[CopilotAuditDigest] Failed to send to ${admin.email}:`, err);
        }
      }
    }
  } catch (err) {
    console.error("[CopilotAuditDigest] Unhandled error:", err);
  }
}

// ── Cron registration ──────────────────────────────────────────────────────────
/**
 * Start the Copilot audit digest cron.
 * Runs every Monday at 08:00 server time.
 * Cron expression: 0 0 8 * * 1  (sec min hour dom month dow)
 */
export function startCopilotAuditDigestCron(): void {
  cron.schedule("0 0 8 * * 1", async () => {
    console.log(
      `[CopilotAuditDigestCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await sendCopilotAuditDigest();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[CopilotAuditDigestCron] Unhandled error:", message);
    }
  });
  console.log(
    "[CopilotAuditDigestCron] Scheduled — runs every Monday at 08:00 to send weekly PDF export audit digests."
  );
}
