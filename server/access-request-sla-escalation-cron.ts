/**
 * access-request-sla-escalation-cron.ts
 *
 * Hourly cron that fires once per tenant at their configured escalation hour.
 * For each tenant it:
 *   1. Reads escalationCheckHour (default 8) and accessRequestSlaDays (default 3)
 *   2. Finds pending access requests older than slaDays
 *   3. Notifies the platform owner (in-app)
 *   4. Emails all admin users of that tenant (admin digest)
 *   5. Emails each requester individually (UX-51)
 *
 * UX-45 (Round 5j) — initial implementation
 * UX-48 (Round 5k) — per-tenant SLA threshold
 * UX-51 (Round 5L) — SLA breach email to the requesting user
 * UX-52 (Round 5L) — configurable escalation check hour per tenant
 */
import cron from "node-cron";
import { getDb } from "./db";
import { accessRequests, users, tenantSettings } from "../../drizzle/schema";
import { and, eq, lte } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

/** Global fallback SLA threshold in days. */
export const ACCESS_REQUEST_SLA_DAYS = 3;
/** Global fallback escalation check hour (UTC). */
export const ACCESS_REQUEST_ESCALATION_HOUR = 8;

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
 * Build the escalation email HTML for admins (digest of all overdue requests).
 */
function buildAdminEscalationEmailHtml(opts: {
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
        <tr><td style="background:#7c3aed;padding:24px;text-align:left;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;">LendAutomate</span>
          <span style="color:#ddd6fe;font-size:13px;margin-left:8px;">Access Request SLA Escalation</span>
        </td></tr>
        <tr><td style="padding:32px 24px 8px;color:#111827;font-size:16px;line-height:1.6;">
          The following access request${requests.length !== 1 ? "s have" : " has"} been pending for
          <strong>${slaDays}+ days</strong> without a decision.
          Please review and resolve them to keep the team unblocked.
        </td></tr>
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
        <tr><td style="padding:24px 24px 8px;">
          <a href="#" style="display:inline-block;background:#7c3aed;color:#ffffff;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;">
            Go to Access Requests Queue
          </a>
        </td></tr>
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
 * Build the SLA breach notification email HTML for the requester (UX-51).
 */
export function buildRequesterSlaEmailHtml(opts: {
  requesterName: string;
  requestId: number;
  targetStage: string;
  slaDays: number;
  createdAt: Date;
  /** UX-56: Deep link to the access request detail page. */
  appUrl?: string;
}): string {
  const { requesterName, requestId, targetStage, slaDays, createdAt, appUrl } = opts;
  const daysAgo = buildOverdueLabel(createdAt);
  const stageName = targetStage.replace(/_/g, " ");
  const baseUrl = (appUrl ?? process.env.APP_URL ?? "https://app.lendautomate.com").replace(/\/$/, "");
  const detailUrl = `${baseUrl}/access-requests/${requestId}`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:Inter,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;border:1px solid #e5e7eb;overflow:hidden;">
        <tr><td style="background:#7c3aed;padding:24px;text-align:left;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;">LendAutomate</span>
          <span style="color:#ddd6fe;font-size:13px;margin-left:8px;">Access Request Update</span>
        </td></tr>
        <tr><td style="padding:32px 24px 16px;color:#111827;font-size:16px;line-height:1.6;">
          <p style="margin:0 0 12px;">Hi ${requesterName},</p>
          <p style="margin:0 0 12px;">
            Your access request <strong>#${requestId}</strong> for the
            <strong style="text-transform:capitalize;">${stageName}</strong> stage
            has been pending for <strong>${slaDays}+ days</strong> (submitted ${daysAgo}).
          </p>
          <p style="margin:0 0 12px;">
            Our team is aware of your request and will review it as soon as possible.
            If you have any questions or need to provide additional context, please contact your administrator directly.
          </p>
          <p style="margin:0;color:#6b7280;font-size:14px;">
            You do not need to re-submit your request — it remains in the queue and will be actioned shortly.
          </p>
        </td></tr>
        <tr><td style="padding:8px 24px 24px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;">
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#6b7280;width:120px;">Request ID</td>
              <td style="padding:12px 16px;font-size:13px;color:#111827;font-weight:600;">#${requestId}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#6b7280;border-top:1px solid #e5e7eb;">Stage</td>
              <td style="padding:12px 16px;font-size:13px;color:#111827;font-weight:600;border-top:1px solid #e5e7eb;text-transform:capitalize;">${stageName}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#6b7280;border-top:1px solid #e5e7eb;">Submitted</td>
              <td style="padding:12px 16px;font-size:13px;color:#d97706;font-weight:600;border-top:1px solid #e5e7eb;">${daysAgo}</td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:8px 24px 24px;">
          <a href="${detailUrl}" style="display:inline-block;background:#7c3aed;color:#ffffff;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;">
            View My Access Request
          </a>
          <p style="margin:8px 0 0;font-size:12px;color:#9ca3af;">Or copy this link: <a href="${detailUrl}" style="color:#7c3aed;">${detailUrl}</a></p>
        </td></tr>
        <tr><td style="padding:24px;border-top:1px solid #f3f4f6;color:#9ca3af;font-size:12px;">
          This is an automated notification from LendAutomate. Please do not reply to this email.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Fetch the per-tenant SLA settings (slaDays + escalationCheckHour).
 * Falls back to global defaults when no row exists.
 */
async function getTenantSlaSettings(
  db: Awaited<ReturnType<typeof getDb>>,
  tenantId: number
): Promise<{ slaDays: number; escalationCheckHour: number }> {
  if (!db) return { slaDays: ACCESS_REQUEST_SLA_DAYS, escalationCheckHour: ACCESS_REQUEST_ESCALATION_HOUR };
  const rows = await db
    .select({
      accessRequestSlaDays: tenantSettings.accessRequestSlaDays,
      escalationCheckHour: tenantSettings.escalationCheckHour,
    })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, tenantId))
    .limit(1);
  return {
    slaDays: rows[0]?.accessRequestSlaDays ?? ACCESS_REQUEST_SLA_DAYS,
    escalationCheckHour: rows[0]?.escalationCheckHour ?? ACCESS_REQUEST_ESCALATION_HOUR,
  };
}

/**
 * Kept for backward-compatibility with existing tests.
 */
export async function getTenantSlaDays(
  db: Awaited<ReturnType<typeof getDb>>,
  tenantId: number
): Promise<number> {
  const { slaDays } = await getTenantSlaSettings(db, tenantId);
  return slaDays;
}

/**
 * Find access requests that have been pending for the tenant's configured SLA threshold
 * and notify admins + requesters via email.
 *
 * @param currentHour - UTC hour to check against each tenant's escalationCheckHour.
 *                      Pass undefined to skip the hour-gating (used in manual runs / tests).
 */
export async function runAccessRequestSlaEscalation(
  currentHour?: number
): Promise<{ escalated: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[AccessRequestSlaEscalationCron] Database unavailable, skipping run.");
    return { escalated: 0 };
  }

  // Use the global default cutoff to fetch all potentially overdue requests first.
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

  // Group by tenant
  const byTenant = new Map<
    number,
    Array<{
      id: number;
      targetStage: string;
      requesterName: string;
      requesterEmail: string | null;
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
      requesterEmail: row.requesterEmail ?? null,
      createdAt: row.createdAt,
      message: row.message ?? null,
    });
    byTenant.set(row.tenantId, existing);
  }

  let totalEscalated = 0;

  for (const [tenantId, allRequests] of byTenant) {
    // Fetch this tenant's configured SLA threshold and escalation hour
    const { slaDays, escalationCheckHour } = await getTenantSlaSettings(db, tenantId);

    // UX-52: Only escalate for this tenant if the current UTC hour matches their configured hour
    if (currentHour !== undefined && currentHour !== escalationCheckHour) {
      console.log(
        `[AccessRequestSlaEscalationCron] Tenant ${tenantId}: skipping — escalation hour is ${escalationCheckHour}, current hour is ${currentHour}.`
      );
      continue;
    }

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

    // Email all admin users of this tenant (digest)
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

      const adminEmailHtml = buildAdminEscalationEmailHtml({ slaDays, requests });

      for (const admin of admins) {
        if (!admin.email) continue;
        const result = await sendEmail({
          to: admin.email,
          subject: `SLA Alert: ${count} access request${count !== 1 ? "s" : ""} pending ${slaDays}+ days`,
          html: adminEmailHtml,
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

    // UX-51: Email each requester individually so they know their request is overdue
    for (const req of requests) {
      if (!req.requesterEmail) continue;
      try {
        const requesterHtml = buildRequesterSlaEmailHtml({
          requesterName: req.requesterName,
          requestId: req.id,
          targetStage: req.targetStage,
          slaDays,
          createdAt: req.createdAt,
        });
        const result = await sendEmail({
          to: req.requesterEmail,
          subject: `Your access request #${req.id} is still pending — ${slaDays}+ days`,
          html: requesterHtml,
        });
        if (!result.sent) {
          console.warn(
            `[AccessRequestSlaEscalationCron] Failed to email requester ${req.requesterEmail} for request #${req.id}: ${result.error}`
          );
        } else {
          console.log(
            `[AccessRequestSlaEscalationCron] Notified requester ${req.requesterEmail} about overdue request #${req.id}.`
          );
        }
      } catch (err) {
        console.error(
          `[AccessRequestSlaEscalationCron] Error emailing requester for request #${req.id}:`,
          err
        );
      }
    }

    totalEscalated += count;
    console.log(
      `[AccessRequestSlaEscalationCron] Escalated ${count} overdue request(s) for tenant ${tenantId} (SLA: ${slaDays} days, check hour: ${escalationCheckHour} UTC).`
    );
  }

  console.log(
    `[AccessRequestSlaEscalationCron] Done — escalated ${totalEscalated} total overdue request(s) at ${new Date().toISOString()}.`
  );
  return { escalated: totalEscalated };
}

/**
 * Start the access request SLA escalation cron.
 *
 * Runs every hour on the hour ("0 0 * * * *").
 * Each tick reads the current UTC hour and only processes tenants whose
 * escalationCheckHour matches — this is the UX-52 per-tenant scheduling mechanism.
 */
export function startAccessRequestSlaEscalationCron(): void {
  // Run every hour on the hour
  cron.schedule("0 0 * * * *", async () => {
    const currentHour = new Date().getUTCHours();
    console.log(
      `[AccessRequestSlaEscalationCron] Hourly tick at UTC hour ${currentHour} (${new Date().toISOString()})`
    );
    try {
      await runAccessRequestSlaEscalation(currentHour);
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
    "[AccessRequestSlaEscalationCron] Scheduled — runs hourly, fires per-tenant at their configured escalation hour (UTC)."
  );
}
