/**
 * audit-log-export-cron.ts
 *
 * Weekly job that auto-exports the past 7 days of audit logs to CSV and
 * emails it to all admin users in each tenant.
 *
 * Runs every Monday at 07:00 server time.
 * Cron expression: 0 0 7 * * 1  (sec min hour dom month dow)
 *
 * Reuses:
 *  - exportAuditLogsToCSV  from modules/notifications/audit/auditLog.db.ts
 *  - sendEmail             from _core/email.ts
 */

import cron from "node-cron";
import { getDb } from "./db";
import { auditLog, users, tenants } from "../drizzle/schema";
import { and, eq, gte, or } from "drizzle-orm";
import { sendEmail } from "./_core/email";

// ── HTML email builder ─────────────────────────────────────────────────────────
function buildHtml(adminName: string, weekStart: Date, weekEnd: Date, rowCount: number): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
      <h2 style="color:#1d4ed8">Weekly Audit Log Export</h2>
      <p>Hi ${adminName},</p>
      <p>
        Please find attached the audit log export for your platform covering
        <strong>${fmt(weekStart)}</strong> – <strong>${fmt(weekEnd)}</strong>.
      </p>
      <table style="border-collapse:collapse;width:100%;margin:16px 0">
        <tr style="background:#f3f4f6">
          <td style="padding:8px 12px;font-weight:600">Total log entries</td>
          <td style="padding:8px 12px">${rowCount}</td>
        </tr>
      </table>
      <p>The full export is attached as a CSV file for your compliance records.</p>
      <p style="color:#6b7280;font-size:12px;margin-top:32px">
        This report is sent automatically every Monday by LendAutomate.
        To view the full audit trail, visit <em>Admin → Audit Trail</em>.
      </p>
    </div>
  `;
}

// ── Count rows in a CSV string (excluding header) ─────────────────────────────
function countCsvRows(csv: string): number {
  if (!csv) return 0;
  const lines = csv.split("\n").filter((l) => l.trim().length > 0);
  return Math.max(0, lines.length - 1); // subtract header row
}

// ── Core job function ──────────────────────────────────────────────────────────
export async function sendWeeklyAuditLogExport(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[AuditLogExportCron] Database not available");
    return;
  }

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    // Fetch all tenants
    const allTenants = await db.select({ id: tenants.id, name: tenants.name }).from(tenants);

    for (const tenant of allTenants) {
      try {
        // Check if there are any audit logs for this tenant in the past 7 days
        const recentLogs = await db
          .select({ id: auditLog.id })
          .from(auditLog)
          .where(and(eq(auditLog.tenantId, tenant.id), gte(auditLog.createdAt, weekAgo)))
          .limit(1);

        if (recentLogs.length === 0) {
          console.log(`[AuditLogExportCron] No audit logs for tenant ${tenant.id} (${tenant.name}) — skipping`);
          continue;
        }

        // Generate CSV directly from the main audit_log table for this tenant
        const allLogs = await db
          .select()
          .from(auditLog)
          .where(and(eq(auditLog.tenantId, tenant.id), gte(auditLog.createdAt, weekAgo)))
          .orderBy(auditLog.createdAt);

        const header = ["Timestamp", "User Email", "Entity Type", "Entity ID", "Action", "IP Address", "User Agent"];
        const csvRows = [header.join(",")];
        for (const log of allLogs) {
          const row = [
            new Date(log.createdAt).toISOString(),
            log.userEmail ?? "",
            log.entityType,
            log.entityId ?? "",
            log.action,
            log.ipAddress ?? "",
            (log.userAgent ?? "").replace(/"/g, '""'),
          ];
          csvRows.push(row.map((cell) => `"${cell}"`).join(","));
        }
        const csv = csvRows.join("\n");
        const rowCount = countCsvRows(csv);

        if (!csv || rowCount === 0) {
          console.log(`[AuditLogExportCron] Empty CSV for tenant ${tenant.id} — skipping`);
          continue;
        }

        // Find admin users for this tenant
        const admins = await db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(
            and(
              eq(users.tenantId, tenant.id),
              or(eq(users.role, "admin"), eq(users.role, "super_admin"))
            )
          );

        if (admins.length === 0) {
          console.warn(`[AuditLogExportCron] No admin users found for tenant ${tenant.id}`);
          continue;
        }

        const csvBuffer = Buffer.from(csv, "utf-8");
        const dateLabel = now.toISOString().slice(0, 10);
        const filename = `audit-log-${tenant.id}-${dateLabel}.csv`;

        for (const admin of admins) {
          if (!admin.email) continue;
          try {
            await sendEmail({
              to: admin.email,
              subject: `[LendAutomate] Weekly Audit Log Export — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
              html: buildHtml(admin.name ?? "Admin", weekAgo, now, rowCount),
              attachments: [
                {
                  filename,
                  content: csvBuffer,
                  contentType: "text/csv",
                },
              ],
            });
            console.log(
              `[AuditLogExportCron] Sent audit log CSV to ${admin.email} (tenant ${tenant.id}, ${rowCount} rows)`
            );
          } catch (emailErr) {
            console.error(`[AuditLogExportCron] Failed to send to ${admin.email}:`, emailErr);
          }
        }
      } catch (tenantErr) {
        console.error(`[AuditLogExportCron] Error processing tenant ${tenant.id}:`, tenantErr);
      }
    }
  } catch (err) {
    console.error("[AuditLogExportCron] Unhandled error:", err);
  }
}

// ── Cron registration ──────────────────────────────────────────────────────────
/**
 * Start the weekly audit log export cron.
 * Runs every Monday at 07:00 server time.
 * Cron expression: 0 0 7 * * 1  (sec min hour dom month dow)
 */
export function startAuditLogExportCron(): void {
  cron.schedule("0 0 7 * * 1", async () => {
    console.log(
      `[AuditLogExportCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await sendWeeklyAuditLogExport();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[AuditLogExportCron] Unhandled error:", message);
    }
  });
  console.log(
    "[AuditLogExportCron] Scheduled — runs every Monday at 07:00 to email weekly audit log CSV to tenant admins."
  );
}
