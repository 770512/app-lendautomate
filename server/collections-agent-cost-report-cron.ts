/**
 * collections-agent-cost-report-cron.ts
 *
 * Monthly job that emails every tenant admin a one-page summary of the
 * agentic collections agent spend for the previous calendar month.
 *
 * Includes:
 *   - Total SMS sent + estimated cost
 *   - Total emails sent + estimated cost
 *   - Total actions executed (success / skipped / failed)
 *   - Recovery rate (actionsSuccess / casesEvaluated)
 *   - Top 3 playbooks by actions executed
 *
 * Runs on the 1st of every month at 08:00 server time.
 * Recipients: all users with role = 'admin' or 'super_admin' per tenant.
 *
 * Mirrors the pattern used by maturing-loans-alert-cron.ts.
 */

import cron from "node-cron";
import { getDb } from "./db";
import { tenants, tenantSettings, users, collectionsAgentRunSummary, collectionsAgentPlaybooks } from "../../drizzle/schema";
import { eq, and, or, gte, lte } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { generateUnsubscribeToken } from "./collections-agent-unsubscribe";

// ── Default cost rates (cents) ─────────────────────────────────────────────────
const DEFAULT_SMS_RATE_CENTS = 0.75;
const DEFAULT_EMAIL_RATE_CENTS = 0.10;

// ── Currency formatter ─────────────────────────────────────────────────────────
function fmtCents(cents: number): string {
  if (cents >= 100000) return `$${(cents / 100).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
  if (cents >= 100) return `$${(cents / 100).toFixed(2)}`;
  return `${cents.toFixed(1)}¢`;
}

function fmtPct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

// ── HTML email builder ─────────────────────────────────────────────────────────
function buildCostReportEmail(opts: {
  tenantName: string;
  adminName: string;
  monthLabel: string;
  totalSms: number;
  totalEmails: number;
  smsCostCents: number;
  emailCostCents: number;
  totalCostCents: number;
  actionsSuccess: number;
  actionsSkipped: number;
  actionsFailed: number;
  casesEvaluated: number;
  recoveryRate: number;
  topPlaybooks: Array<{ name: string; actionsSuccess: number; runs: number }>;
  smsRateCents: number;
  emailRateCents: number;
  unsubscribeUrl: string;
}): string {
  const totalActions = opts.actionsSuccess + opts.actionsSkipped + opts.actionsFailed;
  const topRows = opts.topPlaybooks.map(p => `
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${p.name}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">${p.actionsSuccess.toLocaleString()}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">${p.runs}</td>
    </tr>`).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agent Cost Report</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.1);">
      <!-- Header -->
      <tr><td style="background:#1e3a5f;padding:28px 32px;">
        <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">🤖 Agent Cost Report</h1>
        <p style="margin:4px 0 0;color:#93c5fd;font-size:14px;">${opts.monthLabel} · ${opts.tenantName}</p>
      </td></tr>
      <!-- Greeting -->
      <tr><td style="padding:24px 32px 0;">
        <p style="margin:0;color:#374151;font-size:15px;">Hi ${opts.adminName},</p>
        <p style="margin:8px 0 0;color:#6b7280;font-size:14px;">Here is your agentic collections agent spend summary for <strong>${opts.monthLabel}</strong>.</p>
      </td></tr>
      <!-- KPI Cards -->
      <tr><td style="padding:20px 32px 0;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="48%" style="background:#f0fdf4;border-radius:6px;padding:16px;vertical-align:top;">
              <p style="margin:0;color:#16a34a;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">Total Estimated Cost</p>
              <p style="margin:4px 0 0;color:#111827;font-size:28px;font-weight:700;">${fmtCents(opts.totalCostCents)}</p>
              <p style="margin:4px 0 0;color:#6b7280;font-size:12px;">SMS: ${fmtCents(opts.smsCostCents)} · Email: ${fmtCents(opts.emailCostCents)}</p>
            </td>
            <td width="4%"></td>
            <td width="48%" style="background:#eff6ff;border-radius:6px;padding:16px;vertical-align:top;">
              <p style="margin:0;color:#2563eb;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">Recovery Rate</p>
              <p style="margin:4px 0 0;color:#111827;font-size:28px;font-weight:700;">${fmtPct(opts.recoveryRate)}</p>
              <p style="margin:4px 0 0;color:#6b7280;font-size:12px;">${opts.actionsSuccess.toLocaleString()} successful / ${opts.casesEvaluated.toLocaleString()} evaluated</p>
            </td>
          </tr>
        </table>
      </td></tr>
      <!-- Channel Breakdown -->
      <tr><td style="padding:20px 32px 0;">
        <h2 style="margin:0 0 12px;color:#111827;font-size:15px;font-weight:600;">Channel Breakdown</h2>
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
          <thead>
            <tr style="background:#f9fafb;">
              <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Channel</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Sent</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Rate</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Cost</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;">📱 SMS</td>
              <td style="padding:10px 12px;text-align:right;border-bottom:1px solid #e5e7eb;">${opts.totalSms.toLocaleString()}</td>
              <td style="padding:10px 12px;text-align:right;border-bottom:1px solid #e5e7eb;">${fmtCents(opts.smsRateCents)}/msg</td>
              <td style="padding:10px 12px;text-align:right;border-bottom:1px solid #e5e7eb;font-weight:600;">${fmtCents(opts.smsCostCents)}</td>
            </tr>
            <tr>
              <td style="padding:10px 12px;">✉️ Email</td>
              <td style="padding:10px 12px;text-align:right;">${opts.totalEmails.toLocaleString()}</td>
              <td style="padding:10px 12px;text-align:right;">${fmtCents(opts.emailRateCents)}/msg</td>
              <td style="padding:10px 12px;text-align:right;font-weight:600;">${fmtCents(opts.emailCostCents)}</td>
            </tr>
          </tbody>
        </table>
      </td></tr>
      <!-- Action Outcomes -->
      <tr><td style="padding:20px 32px 0;">
        <h2 style="margin:0 0 12px;color:#111827;font-size:15px;font-weight:600;">Action Outcomes</h2>
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
          <thead>
            <tr style="background:#f9fafb;">
              <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Outcome</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Count</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">% of Total</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">✅ Success</td><td style="padding:8px 12px;text-align:right;border-bottom:1px solid #e5e7eb;">${opts.actionsSuccess.toLocaleString()}</td><td style="padding:8px 12px;text-align:right;border-bottom:1px solid #e5e7eb;">${totalActions > 0 ? fmtPct(opts.actionsSuccess / totalActions) : "—"}</td></tr>
            <tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">⏭️ Skipped</td><td style="padding:8px 12px;text-align:right;border-bottom:1px solid #e5e7eb;">${opts.actionsSkipped.toLocaleString()}</td><td style="padding:8px 12px;text-align:right;border-bottom:1px solid #e5e7eb;">${totalActions > 0 ? fmtPct(opts.actionsSkipped / totalActions) : "—"}</td></tr>
            <tr><td style="padding:8px 12px;">❌ Failed</td><td style="padding:8px 12px;text-align:right;">${opts.actionsFailed.toLocaleString()}</td><td style="padding:8px 12px;text-align:right;">${totalActions > 0 ? fmtPct(opts.actionsFailed / totalActions) : "—"}</td></tr>
          </tbody>
        </table>
      </td></tr>
      ${opts.topPlaybooks.length > 0 ? `
      <!-- Top Playbooks -->
      <tr><td style="padding:20px 32px 0;">
        <h2 style="margin:0 0 12px;color:#111827;font-size:15px;font-weight:600;">Top Playbooks</h2>
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
          <thead>
            <tr style="background:#f9fafb;">
              <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Playbook</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Actions</th>
              <th style="padding:10px 12px;text-align:right;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Runs</th>
            </tr>
          </thead>
          <tbody>${topRows}</tbody>
        </table>
      </td></tr>` : ""}
      <!-- Footer -->
      <tr><td style="padding:24px 32px;border-top:1px solid #e5e7eb;margin-top:20px;">
        <p style="margin:0;color:#9ca3af;font-size:12px;">Cost estimates use configurable per-unit rates. To update rates, visit the AI Agent → Dashboard tab in your LendAutomate portal.</p>
        <p style="margin:8px 0 0;color:#9ca3af;font-size:12px;">This report was automatically generated by LendAutomate on ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.</p>
        <p style="margin:8px 0 0;color:#9ca3af;font-size:12px;">Don't want these emails? <a href="${opts.unsubscribeUrl}" style="color:#6b7280;text-decoration:underline;">Unsubscribe in one click</a> — no login required.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

// ── Core job function ──────────────────────────────────────────────────────────
export async function sendAgentCostReport(overrideMonth?: { year: number; month: number }): Promise<void> {
  const db = await getDb();
  if (!db) return;

  // Determine the reporting month (previous calendar month by default)
  const now = new Date();
  const reportYear = overrideMonth?.year ?? (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());
  const reportMonth = overrideMonth?.month ?? (now.getMonth() === 0 ? 12 : now.getMonth()); // 1-12
  const monthStart = new Date(reportYear, reportMonth - 1, 1);
  const monthEnd = new Date(reportYear, reportMonth, 1); // exclusive upper bound
  const monthLabel = monthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Get all active tenants
  const allTenants = await db.select({ id: tenants.id, name: tenants.name }).from(tenants);

  for (const tenant of allTenants) {
    try {
      // Get admin users for this tenant
      const adminUsers = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(and(
          eq(users.tenantId, tenant.id),
          or(eq(users.role, "admin"), eq(users.role, "super_admin"))
        ));

      if (adminUsers.length === 0) continue;

      // Get tenant cost rate settings and check opt-out
      const settings = await db
        .select({
          agentSmsRateCents: tenantSettings.agentSmsRateCents,
          agentEmailRateCents: tenantSettings.agentEmailRateCents,
          costReportEmailOptOut: tenantSettings.costReportEmailOptOut,
        })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenant.id))
        .limit(1);

      if (settings[0]?.costReportEmailOptOut) {
        console.log(`[AgentCostReport] Tenant ${tenant.id} has opted out — skipping.`);
        continue;
      }

      const smsRateCents = settings[0]?.agentSmsRateCents
        ? parseFloat(String(settings[0].agentSmsRateCents))
        : DEFAULT_SMS_RATE_CENTS;
      const emailRateCents = settings[0]?.agentEmailRateCents
        ? parseFloat(String(settings[0].agentEmailRateCents))
        : DEFAULT_EMAIL_RATE_CENTS;

      // Aggregate run summaries for the reporting month
      const runs = await db
        .select()
        .from(collectionsAgentRunSummary)
        .where(and(
          eq(collectionsAgentRunSummary.tenantId, tenant.id),
          gte(collectionsAgentRunSummary.startedAt, monthStart),
          lte(collectionsAgentRunSummary.startedAt, monthEnd)
        ));

      if (runs.length === 0) continue; // No agent activity — skip report

      const totalSms = runs.reduce((s, r) => s + (r.smsSent ?? 0), 0);
      const totalEmails = runs.reduce((s, r) => s + (r.emailsSent ?? 0), 0);
      const actionsSuccess = runs.reduce((s, r) => s + (r.actionsSuccess ?? 0), 0);
      const actionsFailed = runs.reduce((s, r) => s + (r.actionsFailed ?? 0), 0);
      const casesEvaluated = runs.reduce((s, r) => s + (r.casesEvaluated ?? 0), 0);
      const casesSkipped = runs.reduce((s, r) => s + (r.casesSkippedCooldown ?? 0) + (r.casesSkippedOverride ?? 0) + (r.casesSkippedNoDpd ?? 0), 0);
      const smsCostCents = totalSms * smsRateCents;
      const emailCostCents = totalEmails * emailRateCents;
      const totalCostCents = smsCostCents + emailCostCents;
      const recoveryRate = casesEvaluated > 0 ? actionsSuccess / casesEvaluated : 0;

      // Top 3 playbooks by actionsSuccess
      const playbookMap = new Map<number, { actionsSuccess: number; runs: number }>();
      for (const r of runs) {
        if (!r.playbookId) continue;
        const prev = playbookMap.get(r.playbookId) ?? { actionsSuccess: 0, runs: 0 };
        playbookMap.set(r.playbookId, {
          actionsSuccess: prev.actionsSuccess + (r.actionsSuccess ?? 0),
          runs: prev.runs + 1,
        });
      }
      const playbookIds = [...playbookMap.keys()];
      const playbookNames = playbookIds.length > 0
        ? await db
            .select({ id: collectionsAgentPlaybooks.id, name: collectionsAgentPlaybooks.name })
            .from(collectionsAgentPlaybooks)
            .where(eq(collectionsAgentPlaybooks.tenantId, tenant.id))
        : [];
      const topPlaybooks = playbookIds
        .map(id => ({
          name: playbookNames.find((p: any) => p.id === id)?.name ?? `Playbook #${id}`,
          actionsSuccess: playbookMap.get(id)!.actionsSuccess,
          runs: playbookMap.get(id)!.runs,
        }))
        .sort((a, b) => b.actionsSuccess - a.actionsSuccess)
        .slice(0, 3);

      // Generate a fresh unsubscribe token for this tenant (one per run)
      const rawToken = await generateUnsubscribeToken(tenant.id);
      const appOrigin = process.env.APP_ORIGIN ?? `https://app.lendautomate.com`;
      const unsubscribeUrl = `${appOrigin}/api/agent-cost-report/unsubscribe?token=${rawToken}`;

      // Send email to each admin
      for (const admin of adminUsers) {
        if (!admin.email) continue;
        const html = buildCostReportEmail({
          tenantName: tenant.name ?? "Your Organization",
          adminName: admin.name ?? "Admin",
          monthLabel,
          totalSms,
          totalEmails,
          smsCostCents,
          emailCostCents,
          totalCostCents,
          actionsSuccess,
          actionsSkipped: casesSkipped,
          actionsFailed,
          casesEvaluated,
          recoveryRate,
          topPlaybooks,
          smsRateCents,
          emailRateCents,
          unsubscribeUrl,
        });
        await sendEmail({
          to: admin.email,
          subject: `[LendAutomate] Agent Cost Report — ${monthLabel}`,
          html,
        });
      }

      console.log(`[AgentCostReport] Sent ${monthLabel} report for tenant ${tenant.id} (${tenant.name}) to ${adminUsers.length} admin(s).`);
    } catch (err) {
      console.error(`[AgentCostReport] Error processing tenant ${tenant.id}:`, err);
    }
  }
}

// ── Cron registration ─────────────────────────────────────────────────────────
export function startAgentCostReportCron(): void {
  // Runs on the 1st of every month at 08:00
  cron.schedule("0 8 1 * *", () => void sendAgentCostReport());
  console.log("[AgentCostReport] Monthly cost report cron registered (1st of month at 08:00).");
}
