/**
 * access-request-sla-escalation-cron.ts
 *
 * Daily cron that queries access_requests where status='pending' and the
 * request was created N or more days ago (N = tenant's accessRequestSlaDays setting,
 * default 3), then fires a notifyOwner alert and emails all admin users of that tenant.
 *
 * Runs every day at 08:00 AM server time.
 *
 * UX-45 (Round 5j) — updated UX-48 (Round 5k) to use per-tenant SLA threshold.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { accessRequests, users, tenantSettings } from "../drizzle/schema";
import { and, eq, lte } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

/** Global fallback — used when a tenant has no explicit setting. */
export const ACCESS_REQUEST_SLA_DAYS = 3;

/**
 * Build a human-readable "N days overdue" label.
 */
export function buildOverdueLabel(createdAt: Date): string {
  const msElapsed = Date.now() - createdAt.getTime();
  const days = Math.floor(msElapsed / (1000 * 60 * 60 * 24));
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

/**
 * Build the escalation email HTML for admins.
 */
function buildEscalationEmailHtml(opts: {
  slaDays: number;
  requests: Array<{
    id: number;
    targetStage: string;
    requesterName: string;
    createdAt: Date;
    message: string | null;
  }>;
}): string {
  const { slaDays, requests } = opts;
  const rows = requests
    .map(
      (r) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#111827;">#${r.id}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#111827;">${r.requesterName}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#6b7280;text-transform:capitalize;">${r.targetStage.replace(/_/g, " ")}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:14px;color:#d97706;font-weight:600;">${buildOverdueLabel(r.createdAt)}</td>
        </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:Inter,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;border:1px solid #e5e7eb;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#7c3aed;padding:24px;text-align:left;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;">LendAutomate</span>
          <span style="color:#ddd6fe;font-size:13px;margin-left:8px;">Access Request SLA Escalation</span>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px 24px 8px;color:#111827;font-size:16px;line-height:1.6;">
          The following access request${requests.length !== 1 ? "s have" : " has"} been pending for
          <strong>${slaDays}+ days</strong> without a decision.
          Please review and resolve them to keep the team unblocked.
        </td></tr>
        <!-- Request table -->
        <tr><td style="padding:16px 24px 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
            <thead>
              <tr style="background:#f8fafc;">
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">ID</th>
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Requester</th>
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Stage</th>
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Submitted</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </td></tr>
        <!-- CTA -->
        <tr><td style="padding:24px 24px 8px;">
          <a href="#" style="display:inline-block;background:#7c3aed;color:#ffffff;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;">
            Go to Access Requests Queue
          </a>
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:24px;border-top:1px solid #f3f4f6;color:#9ca3af;font-size:12px;">
          This is an automated SLA escalation alert from LendAutomate. Please do not reply to this email.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Fetch the per-tenant SLA threshold (falls back to ACCESS_REQUEST_SLA_DAYS if not set).
 */
async function getTenantSlaDays(db: Awaited<ReturnType<typeof getDb>>, tenantId: number): Promise<number> {
  if (!db) return ACCESS_REQUEST_SLA_DAYS;
  const rows = await db
    .select({ accessRequestSlaDays: tenantSettings.accessRequestSlaDays })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, tenantId))
    .limit(1);
  return rows[0]?.accessRequestSlaDays ?? ACCESS_REQUEST_SLA_DAYS;
}

/**
 * Find access requests that have been pending for the tenant's configured SLA threshold
 * (or the global default) and notify admins via in-app notification and email.
 */
export async function runAccessRequestSlaEscalation(): Promise<{ escalated: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[AccessRequestSlaEscalationCron] Database unavailable, skipping run.");
    return { escalated: 0 };
  }

  // Use the global default cutoff to fetch all potentially overdue requests.
  // We then re-check per-tenant thresholds below.
  const globalCutoff = new Date(Date.now() - ACCESS_REQUEST_SLA_DAYS * 24 * 60 * 60 * 1000);

  // Fetch all pending requests older than the global SLA threshold, with requester info
  const rows = await db
    .select({
      id: accessRequests.id,
      tenantId: accessRequests.tenantId,
      targetStage: accessRequests.targetStage,
      message: accessRequests.message,
      createdAt: accessRequests.createdAt,
      requesterName: users.name,
      requesterEmail: users.email,
    })
    .from(accessRequests)
    .leftJoin(users, eq(accessRequests.requesterId, users.id))
    .where(
      and(
        eq(accessRequests.status, "pending"),
        lte(accessRequests.createdAt, globalCutoff)
      )
    );

  if (rows.length === 0) {
    console.log(`[AccessRequestSlaEscalationCron] No overdue access requests found.`);
    return { escalated: 0 };
  }

  // Group by tenant so we send one digest per tenant
  const byTenant = new Map<
    number,
    Array<{
      id: number;
      targetStage: string;
      requesterName: string;
      createdAt: Date;
      message: string | null;
    }>
  >();

  for (const row of rows) {
    if (!row.tenantId) continue;
    const existing = byTenant.get(row.tenantId) ?? [];
    existing.push({
      id: row.id,
      targetStage: row.targetStage,
      requesterName: row.requesterName ?? "Team Member",
      createdAt: row.createdAt,
      message: row.message ?? null,
    });
    byTenant.set(row.tenantId, existing);
  }

  let totalEscalated = 0;

  for (const [tenantId, allRequests] of byTenant) {
    // Fetch this tenant's configured SLA threshold
    const slaDays = await getTenantSlaDays(db, tenantId);
    const tenantCutoff = new Date(Date.now() - slaDays * 24 * 60 * 60 * 1000);

    // Filter to only requests that exceed THIS tenant's threshold
    const requests = allRequests.filter((r) => r.createdAt <= tenantCutoff);
    if (requests.length === 0) continue;

    const count = requests.length;
    const stageList = requests.map((r) => r.targetStage.replace(/_/g, " ")).join(", ");

    // In-app notification to the platform owner
    await notifyOwner({
      title: `SLA Alert: ${count} access request${count !== 1 ? "s" : ""} pending ${slaDays}+ days`,
      content: `Tenant ${tenantId}: ${count} access request${count !== 1 ? "s" : ""} for stage${count !== 1 ? "s" : ""} [${stageList}] ${count !== 1 ? "have" : "has"} been pending for ${slaDays}+ days without resolution. Please review the Access Requests Queue.`,
    });

    // Email all admin users of this tenant
    try {
      const admins = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenantId),
            eq(users.role, "admin")
          )
        );

      const emailHtml = buildEscalationEmailHtml({ slaDays, requests });

      for (const admin of admins) {
        if (!admin.email) continue;
        const result = await sendEmail({
          to: admin.email,
          subject: `SLA Alert: ${count} access request${count !== 1 ? "s" : ""} pending ${slaDays}+ days`,
          html: emailHtml,
        });
        if (!result.sent) {
          console.warn(
            `[AccessRequestSlaEscalationCron] Failed to email admin ${admin.email}: ${result.error}`
          );
        }
      }
    } catch (emailErr) {
      console.error(
        `[AccessRequestSlaEscalationCron] Failed to email admins for tenant ${tenantId}:`,
        emailErr
      );
    }

    totalEscalated += count;
    console.log(
      `[AccessRequestSlaEscalationCron] Escalated ${count} overdue request(s) for tenant ${tenantId} (SLA: ${slaDays} days).`
    );
  }

  console.log(
    `[AccessRequestSlaEscalationCron] Done — escalated ${totalEscalated} total overdue request(s) at ${new Date().toISOString()}.`
  );
  return { escalated: totalEscalated };
}

/**
 * Start the access request SLA escalation cron.
 * Runs every day at 08:00 AM server time.
 */
export function startAccessRequestSlaEscalationCron(): void {
  // "0 0 8 * * *" = every day at 08:00:00
  cron.schedule("0 0 8 * * *", async () => {
    console.log(
      `[AccessRequestSlaEscalationCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await runAccessRequestSlaEscalation();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[AccessRequestSlaEscalationCron] Unhandled error:", message);
      void notifyOwner({
        title: "Access Request SLA Escalation Cron Failed",
        content: `Error: ${message}`,
      });
    }
  });
  console.log(
    "[AccessRequestSlaEscalationCron] Scheduled — runs daily at 08:00 AM to escalate overdue access requests."
  );
}
