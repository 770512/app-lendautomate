/**
 * Scheduled Reports Cron
 * Runs every hour, finds due reports, generates content, and emails recipients.
 * Currently handles: broker_report (Submissions Queue CSV digest)
 */

import { and, eq, lte, or, isNull, gte, desc } from "drizzle-orm";
import { getDb } from "./db";
import { scheduledReports, brokerDealSubmissions, brokers, brokerages, constructionDraws, loans, deals, funds, scheduledReportDeliveries, tenantSettings } from "../../drizzle/schema";
import { sendEmail } from "./_core/email";
import { notifyOwner } from "./_core/notification";

// ─── Status pill styles ──────────────────────────────────────────────────────
const STATUS_PILL_STYLES: Record<string, { bg: string; color: string; border: string; label: string }> = {
  submitted:    { bg: "#dbeafe", color: "#1d4ed8", border: "#bfdbfe", label: "Submitted" },
  under_review: { bg: "#fef9c3", color: "#92400e", border: "#fde68a", label: "Under Review" },
  approved:     { bg: "#dcfce7", color: "#166534", border: "#bbf7d0", label: "Approved" },
  declined:     { bg: "#fee2e2", color: "#991b1b", border: "#fecaca", label: "Declined" },
  converted:    { bg: "#ede9fe", color: "#5b21b6", border: "#ddd6fe", label: "Converted" },
};

function statusPill(status: string): string {
  const s = STATUS_PILL_STYLES[status] ?? {
    bg: "#f1f5f9", color: "#475569", border: "#e2e8f0",
    label: status.replace(/_/g, " "),
  };
  return `<span style="display:inline-block;padding:2px 9px;border-radius:9999px;background:${s.bg};color:${s.color};border:1px solid ${s.border};font-size:11px;font-weight:600;">${s.label}</span>`;
}

// ─── Summary stat boxes ───────────────────────────────────────────────────────
function buildStatBoxes(rows: Array<Record<string, unknown>>): string {
  const counts: Record<string, number> = {};
  for (const r of rows) {
    const s = String(r.status ?? "other");
    counts[s] = (counts[s] ?? 0) + 1;
  }
  const stats = [
    { label: "Total",        value: rows.length,                   bg: "#f8fafc", color: "#0f172a" },
    { label: "Submitted",    value: counts["submitted"] ?? 0,      bg: "#dbeafe", color: "#1d4ed8" },
    { label: "Under Review", value: counts["under_review"] ?? 0,   bg: "#fef9c3", color: "#92400e" },
    { label: "Approved",     value: counts["approved"] ?? 0,       bg: "#dcfce7", color: "#166534" },
    { label: "Declined",     value: counts["declined"] ?? 0,       bg: "#fee2e2", color: "#991b1b" },
    { label: "Converted",    value: counts["converted"] ?? 0,      bg: "#ede9fe", color: "#5b21b6" },
  ];
  const boxes = stats.map(s =>
    `<td style="padding:0 6px;">
      <div style="background:${s.bg};border-radius:8px;padding:10px 14px;text-align:center;min-width:70px;">
        <div style="font-size:22px;font-weight:700;color:${s.color};line-height:1;">${s.value}</div>
        <div style="font-size:10px;color:${s.color};opacity:0.8;margin-top:3px;white-space:nowrap;">${s.label}</div>
      </div>
    </td>`
  ).join("");
  return `<table style="border-collapse:collapse;"><tr>${boxes}</tr></table>`;
}

// ─── Submissions table ────────────────────────────────────────────────────────
function buildSubmissionsHtmlTable(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) {
    return `<p style="padding:20px 24px;color:#64748b;font-size:13px;margin:0;">No submissions found for this period.</p>`;
  }
  const headers = ["Borrower", "Broker", "Brokerage", "Loan Amount", "Product", "Property", "Status", "Submitted"];
  const headerHtml = headers.map(h =>
    `<th style="padding:9px 12px;background:#1e3a5f;color:#fff;text-align:left;font-size:10px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;white-space:nowrap;">${h}</th>`
  ).join("");
  const rowsHtml = rows.map((r, i) => {
    const bg = i % 2 === 0 ? "#f8fafc" : "#ffffff";
    const amount = r.loanAmount ? `$${Number(r.loanAmount).toLocaleString()}` : "—";
    const submitted = r.createdAt
      ? new Date(r.createdAt as string).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : "—";
    const property = [r.propertyAddress, r.propertyCity].filter(Boolean).join(", ") || "—";
    const broker = [r.brokerFirstName, r.brokerLastName].filter(Boolean).join(" ") || "—";
    const pill = statusPill(String(r.status ?? ""));
    return `<tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
      <td style="padding:8px 12px;font-size:12px;font-weight:600;color:#0f172a;">${r.borrowerFirstName ?? ""} ${r.borrowerLastName ?? ""}</td>
      <td style="padding:8px 12px;font-size:12px;color:#334155;">${broker}</td>
      <td style="padding:8px 12px;font-size:12px;color:#64748b;">${r.brokerageName ?? "—"}</td>
      <td style="padding:8px 12px;font-size:12px;font-weight:600;color:#0f172a;">${amount}</td>
      <td style="padding:8px 12px;font-size:12px;color:#334155;text-transform:capitalize;">${r.productType ?? "—"}</td>
      <td style="padding:8px 12px;font-size:12px;color:#64748b;max-width:160px;">${property}</td>
      <td style="padding:8px 12px;">${pill}</td>
      <td style="padding:8px 12px;font-size:12px;color:#64748b;white-space:nowrap;">${submitted}</td>
    </tr>`;
  }).join("");
  return `<table style="border-collapse:collapse;width:100%;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>`;
}

// ─── Full branded email wrapper ───────────────────────────────────────────────
function buildDigestEmail(opts: {
  reportName: string;
  periodLabel: string;
  rows: Array<Record<string, unknown>>;
  portalUrl?: string;
}): string {
  const { reportName, periodLabel, rows, portalUrl } = opts;
  const statBoxes = buildStatBoxes(rows);
  const tableHtml = buildSubmissionsHtmlTable(rows);
  const ctaButton = portalUrl
    ? `<a href="${portalUrl}/broker-submissions" style="display:inline-block;margin-top:12px;padding:9px 20px;background:#1e3a5f;color:#fff;border-radius:6px;font-size:13px;font-weight:600;text-decoration:none;">View in Portal →</a>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 0;">
    <tr><td align="center">
      <table width="680" cellpadding="0" cellspacing="0" style="max-width:680px;width:100%;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#1e3a5f 0%,#1e4d8c 100%);padding:28px 32px;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#93c5fd;margin-bottom:6px;">LendAutomate</div>
                  <h1 style="margin:0;font-size:22px;font-weight:700;color:#ffffff;line-height:1.2;">Broker Submissions Digest</h1>
                  <p style="margin:6px 0 0;font-size:13px;color:#bfdbfe;">${reportName} &nbsp;·&nbsp; ${periodLabel}</p>
                </td>
                <td align="right" valign="middle">
                  <div style="width:48px;height:48px;background:rgba(255,255,255,0.12);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;text-align:center;line-height:48px;">📊</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Stats row -->
        <tr>
          <td style="background:#ffffff;padding:20px 32px;border-bottom:1px solid #e2e8f0;">
            ${statBoxes}
          </td>
        </tr>

        <!-- Table -->
        <tr>
          <td style="background:#ffffff;padding:0;overflow-x:auto;">
            ${tableHtml}
          </td>
        </tr>

        <!-- CTA Footer -->
        <tr>
          <td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <p style="margin:0;font-size:13px;color:#475569;">
                    Download the full CSV or take action on individual deals directly in the admin portal.
                  </p>
                  ${ctaButton}
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Footer note -->
        <tr>
          <td style="background:#f1f5f9;padding:14px 32px;border-top:1px solid #e2e8f0;">
            <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">
              This is an automated report from LendAutomate.
              To manage report settings, visit <strong>Admin → Broker Submissions → Weekly Digest</strong>.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Main report runner ───────────────────────────────────────────────────────
export async function runBrokerReport(report: typeof scheduledReports.$inferSelect): Promise<void> {
  const db = await getDb();
  if (!db) return;

  // Determine period start based on frequency
  const now = new Date();
  let periodStart: Date | null = null;
  if (report.frequency === "weekly") {
    periodStart = new Date(now);
    periodStart.setDate(now.getDate() - 7);
  } else if (report.frequency === "monthly") {
    periodStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  } else if (report.frequency === "daily") {
    periodStart = new Date(now);
    periodStart.setDate(now.getDate() - 1);
  }

  const rows = await db
    .select({
      borrowerFirstName: brokerDealSubmissions.borrowerFirstName,
      borrowerLastName: brokerDealSubmissions.borrowerLastName,
      loanAmount: brokerDealSubmissions.loanAmount,
      productType: brokerDealSubmissions.productType,
      propertyAddress: brokerDealSubmissions.propertyAddress,
      propertyCity: brokerDealSubmissions.propertyCity,
      status: brokerDealSubmissions.status,
      createdAt: brokerDealSubmissions.createdAt,
      brokerFirstName: brokers.firstName,
      brokerLastName: brokers.lastName,
      brokerageName: brokerages.name,
    })
    .from(brokerDealSubmissions)
    .leftJoin(brokers, eq(brokerDealSubmissions.brokerId, brokers.id))
    .leftJoin(brokerages, eq(brokers.brokerageId, brokerages.id))
    .where(eq(brokerDealSubmissions.tenantId, report.tenantId))
    .orderBy(brokerDealSubmissions.createdAt)
    .limit(500);

  // Filter out drafts; apply period filter if applicable
  const filtered = rows.filter(r => {
    if (r.status === "draft") return false;
    if (periodStart && r.createdAt) {
      return new Date(r.createdAt) >= periodStart;
    }
    return true;
  });

  const periodLabel = report.frequency === "weekly"
    ? `Last 7 Days (${periodStart?.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})`
    : report.frequency === "monthly"
      ? `Last Month`
      : `Last 24 Hours`;

  const html = buildDigestEmail({
    reportName: report.name,
    periodLabel,
    rows: filtered as Array<Record<string, unknown>>,
  });

  let recipients: string[] = [];
  try { recipients = JSON.parse(report.recipients); } catch { recipients = []; }

  for (const to of recipients) {
    await sendEmail({ to, subject: `[LendAutomate] ${report.name} — ${periodLabel}`, html });
  }
}

// ─── Construction Draws Report ───────────────────────────────────────────────
function buildConstructionDrawsEmail(opts: {
  reportName: string;
  periodLabel: string;
  summary: { totalBudget: number; totalDisbursed: number; totalHoldback: number; activeLoanCount: number };
  loanRows: Array<{ loanNumber: string; borrowerName: string; budget: number; disbursed: number; pctDisbursed: number; pendingCount: number }>;
}): string {
  const fmt = (n: number) =>
    n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(2)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(1)}K` : `$${n.toFixed(2)}`;
  const rows = opts.loanRows.map(r => `
    <tr style="border-bottom:1px solid #e5e7eb;">
      <td style="padding:9px 12px;font-weight:600;">${r.loanNumber}</td>
      <td style="padding:9px 12px;">${r.borrowerName}</td>
      <td style="padding:9px 12px;text-align:right;">${fmt(r.budget)}</td>
      <td style="padding:9px 12px;text-align:right;">${fmt(r.disbursed)}</td>
      <td style="padding:9px 12px;text-align:center;">${r.pctDisbursed.toFixed(1)}%</td>
      <td style="padding:9px 12px;text-align:center;">${r.pendingCount}</td>
    </tr>`).join("");
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${opts.reportName}</title></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:0;">
  <div style="max-width:720px;margin:32px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08);">
    <div style="background:#1e3a5f;padding:24px 32px;">
      <h1 style="color:#fff;margin:0;font-size:20px;">🏗️ ${opts.reportName}</h1>
      <p style="color:#93c5fd;margin:6px 0 0;font-size:14px;">${opts.periodLabel}</p>
    </div>
    <div style="padding:24px 32px;">
      <div style="display:flex;gap:16px;margin-bottom:24px;flex-wrap:wrap;">
        <div style="flex:1;min-width:140px;background:#f0fdf4;border-radius:6px;padding:14px 16px;">
          <p style="color:#166534;font-size:11px;font-weight:600;margin:0 0 4px;text-transform:uppercase;">Total Budget</p>
          <p style="color:#14532d;font-size:20px;font-weight:700;margin:0;">${fmt(opts.summary.totalBudget)}</p>
        </div>
        <div style="flex:1;min-width:140px;background:#eff6ff;border-radius:6px;padding:14px 16px;">
          <p style="color:#1d4ed8;font-size:11px;font-weight:600;margin:0 0 4px;text-transform:uppercase;">Disbursed</p>
          <p style="color:#1e3a8a;font-size:20px;font-weight:700;margin:0;">${fmt(opts.summary.totalDisbursed)}</p>
        </div>
        <div style="flex:1;min-width:140px;background:#fffbeb;border-radius:6px;padding:14px 16px;">
          <p style="color:#92400e;font-size:11px;font-weight:600;margin:0 0 4px;text-transform:uppercase;">Holdback</p>
          <p style="color:#78350f;font-size:20px;font-weight:700;margin:0;">${fmt(opts.summary.totalHoldback)}</p>
        </div>
        <div style="flex:1;min-width:140px;background:#f5f3ff;border-radius:6px;padding:14px 16px;">
          <p style="color:#5b21b6;font-size:11px;font-weight:600;margin:0 0 4px;text-transform:uppercase;">Active Loans</p>
          <p style="color:#4c1d95;font-size:20px;font-weight:700;margin:0;">${opts.summary.activeLoanCount}</p>
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead>
          <tr style="background:#f3f4f6;text-align:left;">
            <th style="padding:9px 12px;color:#6b7280;font-weight:600;">Loan #</th>
            <th style="padding:9px 12px;color:#6b7280;font-weight:600;">Borrower</th>
            <th style="padding:9px 12px;color:#6b7280;font-weight:600;text-align:right;">Budget</th>
            <th style="padding:9px 12px;color:#6b7280;font-weight:600;text-align:right;">Disbursed</th>
            <th style="padding:9px 12px;color:#6b7280;font-weight:600;text-align:center;">% Done</th>
            <th style="padding:9px 12px;color:#6b7280;font-weight:600;text-align:center;">Pending</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
      <p style="color:#9ca3af;font-size:12px;margin:0;">Automated report from LendAutomate. Log in to view the full Construction Draws report.</p>
    </div>
  </div>
</body></html>`;
}

export async function runConstructionDrawsReport(report: typeof scheduledReports.$inferSelect): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const { sql: drizzleSql, inArray, asc } = await import("drizzle-orm");

  // Get all construction/bridge-construction loans for this tenant
  const loanRows = await db
    .select({
      loanId: loans.id,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      constructionBudget: loans.constructionBudget,
      holdbackBalance: loans.holdbackBalance,
    })
    .from(loans)
    .where(
      and(
        eq(loans.tenantId, report.tenantId),
        inArray(loans.productType, ["construction", "bridge_construction"])
      )
    )
    .limit(200);

  if (!loanRows.length) return;

  const loanIds = loanRows.map(l => l.loanId);
  const drawAggs = await db
    .select({
      loanId: constructionDraws.loanId,
      totalDisbursed: drizzleSql<string>`sum(case when ${constructionDraws.status} = 'disbursed' then cast(${constructionDraws.disbursedAmount} as decimal(15,2)) else 0 end)`,
      pendingCount: drizzleSql<string>`sum(case when ${constructionDraws.status} in ('submitted','under_review','approved') then 1 else 0 end)`,
    })
    .from(constructionDraws)
    .where(inArray(constructionDraws.loanId, loanIds))
    .groupBy(constructionDraws.loanId);

  const aggMap = new Map(drawAggs.map(a => [a.loanId, a]));

  const processedLoans = loanRows.map(l => {
    const agg = aggMap.get(l.loanId);
    const budget = parseFloat(l.constructionBudget ?? "0");
    const disbursed = parseFloat(agg?.totalDisbursed ?? "0");
    const pctDisbursed = budget > 0 ? (disbursed / budget) * 100 : 0;
    return {
      loanNumber: l.loanNumber,
      borrowerName: `${l.borrowerFirstName} ${l.borrowerLastName}`,
      budget,
      disbursed,
      pctDisbursed,
      pendingCount: Number(agg?.pendingCount ?? 0),
    };
  });

  const summary = {
    totalBudget: processedLoans.reduce((s, l) => s + l.budget, 0),
    totalDisbursed: processedLoans.reduce((s, l) => s + l.disbursed, 0),
    totalHoldback: loanRows.reduce((s, l) => s + parseFloat(l.holdbackBalance ?? "0"), 0),
    activeLoanCount: loanRows.length,
  };

  const now = new Date();
  const periodLabel = report.frequency === "weekly"
    ? `Week of ${new Date(now.getTime() - 7 * 86400000).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
    : report.frequency === "monthly" ? `Month of ${now.toLocaleDateString("en-US", { month: "long", year: "numeric" })}`
    : `As of ${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  const html = buildConstructionDrawsEmail({ reportName: report.name, periodLabel, summary, loanRows: processedLoans });

  let recipients: string[] = [];
  try { recipients = JSON.parse(report.recipients); } catch { recipients = []; }
  for (const to of recipients) {
    await sendEmail({ to, subject: `[LendAutomate] ${report.name} — ${periodLabel}`, html });
  }
}

// ─── Cron runner ─────────────────────────────────────────────────────────────
export function startScheduledReportsCron(): void {
  // Run once on startup (in case server was down during a scheduled window)
  void runDueReports();
  // Then run every hour
  setInterval(() => void runDueReports(), 60 * 60 * 1000);
  console.log("[ScheduledReports] Cron started — checking every hour");
}

async function runDueReports(): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    const now = new Date();
    const due = await db
      .select()
      .from(scheduledReports)
      .where(and(
        eq(scheduledReports.isActive, true),
        or(
          isNull(scheduledReports.nextRunAt),
          lte(scheduledReports.nextRunAt, now),
        ),
      ));

    for (const report of due) {
      try {
        if (report.reportType === "broker_report") {
          await runBrokerReport(report);
        } else if (report.reportType === "construction_draws") {
          await runConstructionDrawsReport(report);
        } else {
          await runGenericReport(report);
        }
        const next = computeNextRunAt(report.frequency, report.dayOfWeek, report.dayOfMonth);
        await db
          .update(scheduledReports)
          .set({ lastRunAt: now, nextRunAt: next })
          .where(eq(scheduledReports.id, report.id));
        console.log(`[ScheduledReports] Ran report "${report.name}" (id=${report.id}), next run: ${next.toISOString()}`);
      } catch (e) {
        console.error(`[ScheduledReports] Failed to run report id=${report.id}:`, e);
        // Record the failure in delivery history so the History drawer surfaces it
        try {
          await db.insert(scheduledReportDeliveries).values({
            scheduleId: report.id,
            tenantId: report.tenantId,
            status: "failure",
            recipients: report.recipients,
            rowCount: 0,
            errorMessage: e instanceof Error ? e.message : String(e),
          });
          // Check for N+ consecutive failures (threshold from tenantSettings) and notify owner
          try {
            const settingsRows = await db
              .select({ consecutiveFailureThreshold: tenantSettings.consecutiveFailureThreshold })
              .from(tenantSettings)
              .where(eq(tenantSettings.tenantId, report.tenantId))
              .limit(1);
            const consecutiveFailureThreshold = settingsRows[0]?.consecutiveFailureThreshold ?? 3;
            const recentRows = await db
              .select()
              .from(scheduledReportDeliveries)
              .where(
                and(
                  eq(scheduledReportDeliveries.scheduleId, report.id),
                  eq(scheduledReportDeliveries.tenantId, report.tenantId)
                )
              )
              .orderBy(desc(scheduledReportDeliveries.sentAt))
              .limit(consecutiveFailureThreshold);
            const consecutiveFailures = recentRows.length === consecutiveFailureThreshold && recentRows.every(r => r.status === "failure");
            if (consecutiveFailures) {
              await notifyOwner({
                title: `Scheduled Report Alert: ${report.name}`,
                content: `The scheduled report "${report.name}" has failed ${consecutiveFailureThreshold} consecutive times. Latest error: ${e instanceof Error ? e.message : String(e)}`,
              });
            }
          } catch (notifyErr) {
            console.error(`[ScheduledReports] Failed to send consecutive failure notification for report id=${report.id}:`, notifyErr);
          }
        } catch (insertErr) {
          console.error(`[ScheduledReports] Failed to record delivery failure for report id=${report.id}:`, insertErr);
        }
      }
    }
  } catch (e) {
    console.error("[ScheduledReports] Cron error:", e);
  }
}

// ─── Generic CSV report runner ──────────────────────────────────────────────────────────────────────────────────────
export async function runGenericReport(report: typeof scheduledReports.$inferSelect): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const recipients: string[] = JSON.parse(report.recipients || "[]");
  if (!recipients.length) return;

  const now = new Date();
  const lookbackMs = report.frequency === "daily" ? 24 * 60 * 60 * 1000
    : report.frequency === "monthly" ? 31 * 24 * 60 * 60 * 1000
    : report.frequency === "quarterly" ? 92 * 24 * 60 * 60 * 1000
    : 7 * 24 * 60 * 60 * 1000;
  const periodStart = new Date(now.getTime() - lookbackMs);
  const dateLabel = now.toISOString().slice(0, 10);
  const cadenceLabel = report.frequency.charAt(0).toUpperCase() + report.frequency.slice(1);

  let csvRows: string[] = [];
  let rowCount = 0;

  if (report.reportType === "portfolio_summary") {
    const rows = await db.select().from(loans).where(eq(loans.tenantId, report.tenantId));
    const header = ["Loan Number", "Borrower", "Product", "Original Principal", "Current Principal", "Rate", "Status", "Maturity Date"];
    csvRows = [header.join(","), ...rows.map(r => [
      r.loanNumber, `${r.borrowerFirstName} ${r.borrowerLastName}`, r.productType,
      r.originalPrincipal, r.currentPrincipal, r.interestRate, r.status,
      r.maturityDate ? new Date(r.maturityDate).toISOString().slice(0, 10) : "",
    ].map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))];
    rowCount = rows.length;

  } else if (report.reportType === "origination_trend") {
    const rows = await db.select().from(deals)
      .where(and(eq(deals.tenantId, report.tenantId), gte(deals.createdAt, periodStart)))
      .orderBy(desc(deals.createdAt));
    const header = ["Loan Number", "Borrower", "Product", "Loan Amount", "Stage", "Created"];
    csvRows = [header.join(","), ...rows.map(r => [
      r.loanNumber ?? "", `${r.borrowerFirstName} ${r.borrowerLastName}`, r.productType,
      r.loanAmount, r.stage, new Date(r.createdAt).toISOString().slice(0, 10),
    ].map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))];
    rowCount = rows.length;

  } else if (report.reportType === "pipeline_funnel") {
    const rows = await db.select({ stage: deals.stage }).from(deals).where(eq(deals.tenantId, report.tenantId));
    const stages = ["lead", "application", "processing", "underwriting", "approved", "funded", "declined", "withdrawn"];
    const counts: Record<string, number> = {};
    for (const s of stages) counts[s] = 0;
    for (const r of rows) counts[r.stage ?? "application"] = (counts[r.stage ?? "application"] ?? 0) + 1;
    csvRows = ["Stage,Count", ...stages.map(s => `"${s}",${counts[s] ?? 0}`)];
    rowCount = stages.length;

  } else if (report.reportType === "lo_performance") {
    const rows = await db.select({ stage: deals.stage, assignedLo: deals.assignedLo, loanAmount: deals.loanAmount }).from(deals).where(eq(deals.tenantId, report.tenantId));
    const loMap: Record<string, { total: number; funded: number; volume: number }> = {};
    for (const r of rows) {
      const key = String(r.assignedLo ?? "Unassigned");
      if (!loMap[key]) loMap[key] = { total: 0, funded: 0, volume: 0 };
      loMap[key].total++;
      if (r.stage === "funded") loMap[key].funded++;
      loMap[key].volume += Number(r.loanAmount ?? 0);
    }
    csvRows = ["LO,Total Deals,Funded,Pipeline Volume",
      ...Object.entries(loMap).map(([k, v]) => `"${k}",${v.total},${v.funded},${v.volume}`)];
    rowCount = Object.keys(loMap).length;

  } else if (report.reportType === "fund_performance") {
    const rows = await db.select().from(funds).where(eq(funds.tenantId, report.tenantId));
    const header = ["Fund", "Type", "Status", "Target Size", "Committed Capital", "Total NAV", "NAV/Unit"];
    csvRows = [header.join(","), ...rows.map(r => [
      r.name, r.fundType, r.status, r.targetSize, r.committedCapital, r.totalNav, r.navPerUnit,
    ].map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))];
    rowCount = rows.length;

  } else if (report.reportType === "delinquency_report") {
    const rows = await db.select().from(loans)
      .where(and(eq(loans.tenantId, report.tenantId), eq(loans.status, "delinquent")));
    const header = ["Loan Number", "Borrower", "Current Principal", "Rate", "Maturity Date"];
    csvRows = [header.join(","), ...rows.map(r => [
      r.loanNumber, `${r.borrowerFirstName} ${r.borrowerLastName}`,
      r.currentPrincipal, r.interestRate,
      r.maturityDate ? new Date(r.maturityDate).toISOString().slice(0, 10) : "",
    ].map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))];
    rowCount = rows.length;
  }

  if (rowCount === 0) {
    console.log(`[ScheduledReports] No data for ${report.reportType} (id=${report.id}) — skipping`);
    return;
  }

  const csv = csvRows.join("\n");
  const csvBuffer = Buffer.from(csv, "utf-8");
  const filename = `${report.reportType.replace(/_/g, "-")}-${report.tenantId}-${dateLabel}.csv`;
  const reportLabel = report.reportType.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  for (const email of recipients) {
    try {
      await sendEmail({
        to: email,
        subject: `[LendAutomate] ${cadenceLabel} ${reportLabel} — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
        html: `<p>Hi,</p><p>Your ${cadenceLabel.toLowerCase()} <strong>${reportLabel}</strong> report is attached (${rowCount} rows).</p><p>Period: ${periodStart.toLocaleDateString("en-US")} – ${now.toLocaleDateString("en-US")}</p><p>— LendAutomate</p>`,
        attachments: [{ filename, content: csvBuffer, contentType: "text/csv" }],
      });
      console.log(`[ScheduledReports] Sent ${report.reportType} to ${email} (${rowCount} rows)`);
    } catch (err) {
      console.error(`[ScheduledReports] Failed to send to ${email}:`, err);
    }
  }
}

function computeNextRunAt(frequency: string, dayOfWeek?: number | null, dayOfMonth?: number | null): Date {
  const now = new Date();
  const next = new Date(now);
  if (frequency === "daily") {
    next.setDate(next.getDate() + 1);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "weekly") {
    const targetDay = dayOfWeek ?? 1;
    const daysUntil = (targetDay - now.getDay() + 7) % 7 || 7;
    next.setDate(next.getDate() + daysUntil);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "monthly") {
    const targetDay = dayOfMonth ?? 1;
    next.setMonth(next.getMonth() + 1);
    next.setDate(targetDay);
    next.setHours(8, 0, 0, 0);
  } else if (frequency === "quarterly") {
    const targetDay = dayOfMonth ?? 1;
    next.setMonth(next.getMonth() + 3);
    next.setDate(targetDay);
    next.setHours(8, 0, 0, 0);
  }
  return next;
}
