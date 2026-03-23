/**
 * escalationWeeklyReportService — pure business logic for the weekly
 * escalation dry-run report. No DB calls — all DB interaction is
 * handled in the cron job.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export interface EscalationPreviewItem {
  caseId: number;
  loanId: number;
  loanNumber: string;
  borrowerName: string;
  dpd: number;
  threshold: number;
  strategyName: string;
  currentStage: string;
  wouldEscalate: boolean;
  daysUntilEscalation: number;
}

export interface ReportSummary {
  reportDate: Date;
  totalLoansReviewed: number;
  wouldEscalateCount: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  averageDpd: number;
  maxDpd: number;
}

export interface ReportInput {
  items: EscalationPreviewItem[];
  summary: ReportSummary;
  tenantName: string;
  reportDate: Date;
}

// ── categorizeByRisk ──────────────────────────────────────────────────────────

export type RiskTier = "high" | "medium" | "low";

export function categorizeByRisk(item: EscalationPreviewItem): RiskTier {
  if (item.threshold <= 0) return "low";
  const ratio = item.dpd / item.threshold;
  if (ratio >= 0.8) return "high";
  if (ratio >= 0.5) return "medium";
  return "low";
}

// ── buildReportSummary ────────────────────────────────────────────────────────

export function buildReportSummary(
  items: EscalationPreviewItem[],
  reportDate: Date,
): ReportSummary {
  if (items.length === 0) {
    return {
      reportDate,
      totalLoansReviewed: 0,
      wouldEscalateCount: 0,
      highRiskCount: 0,
      mediumRiskCount: 0,
      lowRiskCount: 0,
      averageDpd: 0,
      maxDpd: 0,
    };
  }

  let wouldEscalateCount = 0;
  let highRiskCount = 0;
  let mediumRiskCount = 0;
  let lowRiskCount = 0;
  let totalDpd = 0;
  let maxDpd = 0;

  for (const item of items) {
    if (item.wouldEscalate) wouldEscalateCount++;
    const tier = categorizeByRisk(item);
    if (tier === "high") highRiskCount++;
    else if (tier === "medium") mediumRiskCount++;
    else lowRiskCount++;
    totalDpd += item.dpd;
    if (item.dpd > maxDpd) maxDpd = item.dpd;
  }

  return {
    reportDate,
    totalLoansReviewed: items.length,
    wouldEscalateCount,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    averageDpd: totalDpd / items.length,
    maxDpd,
  };
}

// ── formatReportSubject ───────────────────────────────────────────────────────

export function formatReportSubject({
  atRiskCount,
  tenantName,
  reportDate,
}: {
  atRiskCount: number;
  tenantName: string;
  reportDate: Date;
}): string {
  const dateStr = reportDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const loanWord = atRiskCount === 1 ? "1 loan" : `${atRiskCount} loans`;
  return `[${tenantName}] Weekly Escalation Risk Report — ${loanWord} approaching POS threshold — ${dateStr}`;
}

// ── buildReportHtml ───────────────────────────────────────────────────────────

export function buildReportHtml({ items, summary, tenantName, reportDate }: ReportInput): string {
  const dateStr = reportDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  const atRiskItems = items.filter(i => i.wouldEscalate || categorizeByRisk(i) !== "low");
  const highItems = items.filter(i => i.wouldEscalate || categorizeByRisk(i) === "high");
  const mediumItems = items.filter(i => !i.wouldEscalate && categorizeByRisk(i) === "medium");

  const riskBadge = (item: EscalationPreviewItem) => {
    if (item.wouldEscalate) return `<span style="background:#dc2626;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:700;">Would Escalate</span>`;
    const tier = categorizeByRisk(item);
    if (tier === "high") return `<span style="background:#ea580c;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:700;">High Risk</span>`;
    return `<span style="background:#d97706;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:700;">Medium Risk</span>`;
  };

  const renderRow = (item: EscalationPreviewItem) => `
    <tr style="border-bottom:1px solid #e5e7eb;">
      <td style="padding:10px 12px;font-size:13px;color:#111;">${item.loanNumber}</td>
      <td style="padding:10px 12px;font-size:13px;color:#374151;">${item.borrowerName}</td>
      <td style="padding:10px 12px;font-size:13px;text-align:center;font-weight:700;color:#dc2626;">${item.dpd}</td>
      <td style="padding:10px 12px;font-size:13px;text-align:center;color:#6b7280;">${item.threshold}</td>
      <td style="padding:10px 12px;font-size:13px;text-align:center;">${riskBadge(item)}</td>
      <td style="padding:10px 12px;font-size:13px;text-align:center;color:#374151;">${item.daysUntilEscalation > 0 ? `${item.daysUntilEscalation}d` : "Now"}</td>
    </tr>`;

  const noRiskMessage = atRiskItems.length === 0
    ? `<p style="color:#16a34a;font-size:14px;margin:16px 0;">✅ No loans are approaching the POS escalation threshold this week.</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Weekly Escalation Risk Report — ${tenantName}</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;background:#f4f4f7;margin:0;padding:20px;">
  <table width="700" cellpadding="0" cellspacing="0" style="margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
    <!-- Header -->
    <tr>
      <td style="background:#1e3a5f;padding:24px 32px;">
        <h1 style="color:#ffffff;margin:0;font-size:20px;">${tenantName}</h1>
        <p style="color:#a8c4e0;margin:4px 0 0;font-size:13px;">Weekly Escalation Risk Report — ${dateStr}</p>
      </td>
    </tr>
    <!-- Summary -->
    <tr>
      <td style="padding:24px 32px 8px;">
        <h2 style="font-size:16px;color:#1e3a5f;margin:0 0 16px;">Summary</h2>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width:25%;text-align:center;padding:12px;background:#fef2f2;border-radius:6px;margin:4px;">
              <p style="margin:0;font-size:24px;font-weight:700;color:#dc2626;">${summary.wouldEscalateCount}</p>
              <p style="margin:4px 0 0;font-size:11px;color:#9ca3af;">Would Escalate</p>
            </td>
            <td style="width:4px;"></td>
            <td style="width:25%;text-align:center;padding:12px;background:#fff7ed;border-radius:6px;">
              <p style="margin:0;font-size:24px;font-weight:700;color:#ea580c;">${summary.highRiskCount}</p>
              <p style="margin:4px 0 0;font-size:11px;color:#9ca3af;">High Risk</p>
            </td>
            <td style="width:4px;"></td>
            <td style="width:25%;text-align:center;padding:12px;background:#fffbeb;border-radius:6px;">
              <p style="margin:0;font-size:24px;font-weight:700;color:#d97706;">${summary.mediumRiskCount}</p>
              <p style="margin:4px 0 0;font-size:11px;color:#9ca3af;">Medium Risk</p>
            </td>
            <td style="width:4px;"></td>
            <td style="width:25%;text-align:center;padding:12px;background:#f0fdf4;border-radius:6px;">
              <p style="margin:0;font-size:24px;font-weight:700;color:#16a34a;">${summary.lowRiskCount}</p>
              <p style="margin:4px 0 0;font-size:11px;color:#9ca3af;">Low Risk</p>
            </td>
          </tr>
        </table>
        <p style="font-size:13px;color:#6b7280;margin:12px 0 0;">
          ${summary.totalLoansReviewed} loan${summary.totalLoansReviewed !== 1 ? "s" : ""} reviewed &bull;
          Avg DPD: ${summary.averageDpd.toFixed(1)} &bull;
          Max DPD: ${summary.maxDpd}
        </p>
      </td>
    </tr>
    <!-- Loan Details -->
    <tr>
      <td style="padding:16px 32px 24px;">
        <h2 style="font-size:16px;color:#1e3a5f;margin:0 0 12px;">Loan Details</h2>
        ${noRiskMessage}
        ${atRiskItems.length > 0 ? `
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#f0f4f8;">
              <th style="padding:10px 12px;text-align:left;color:#374151;font-weight:600;">Loan #</th>
              <th style="padding:10px 12px;text-align:left;color:#374151;font-weight:600;">Borrower</th>
              <th style="padding:10px 12px;text-align:center;color:#374151;font-weight:600;">DPD</th>
              <th style="padding:10px 12px;text-align:center;color:#374151;font-weight:600;">Threshold</th>
              <th style="padding:10px 12px;text-align:center;color:#374151;font-weight:600;">Risk</th>
              <th style="padding:10px 12px;text-align:center;color:#374151;font-weight:600;">Days Left</th>
            </tr>
          </thead>
          <tbody>
            ${atRiskItems.map(renderRow).join("")}
          </tbody>
        </table>` : ""}
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="background:#f0f4f8;padding:16px 32px;text-align:center;">
        <p style="margin:0;font-size:12px;color:#888;">
          This is an automated weekly report from ${tenantName}. To disable, update your escalation strategy settings.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── buildReportText ───────────────────────────────────────────────────────────

export function buildReportText({ items, summary, tenantName, reportDate }: ReportInput): string {
  const dateStr = reportDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  const atRiskItems = items.filter(i => i.wouldEscalate || categorizeByRisk(i) !== "low");

  const loanLines = atRiskItems.map(item => {
    const tier = item.wouldEscalate ? "WOULD ESCALATE" : categorizeByRisk(item).toUpperCase();
    return `  - ${item.loanNumber} | ${item.borrowerName} | DPD: ${item.dpd}/${item.threshold} | ${tier} | ${item.daysUntilEscalation > 0 ? `${item.daysUntilEscalation} days left` : "Escalation due now"}`;
  }).join("\n");

  const noRiskLine = atRiskItems.length === 0
    ? "No loans are approaching the POS escalation threshold this week."
    : "";

  return `${tenantName} — Weekly Escalation Risk Report
${dateStr}
${"=".repeat(60)}

SUMMARY
-------
Total Loans Reviewed : ${summary.totalLoansReviewed}
Would Escalate       : ${summary.wouldEscalateCount}
High Risk            : ${summary.highRiskCount}
Medium Risk          : ${summary.mediumRiskCount}
Low Risk             : ${summary.lowRiskCount}
Average DPD          : ${summary.averageDpd.toFixed(1)}
Max DPD              : ${summary.maxDpd}

LOAN DETAILS
------------
${noRiskLine}${loanLines}

---
This is an automated weekly report from ${tenantName}.
`;
}
