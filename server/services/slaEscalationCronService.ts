/**
 * SLA Escalation Cron Service
 *
 * Pure business logic for scanning POS cases that have breached their SLA.
 * No DB calls — all I/O lives in the cron runner.
 */
import {
  computeSlaStatus,
  getSlaConfig,
  sortCasesByOverdueSeverity,
  formatSlaAlertSubject,
  formatSlaAlertBody,
  type OverdueCaseDetail,
} from "./posAssignmentSlaService";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface RawPosCase {
  id: number;
  stage: string;
  stageEnteredAt: number | null;
  slaConfigJson: string | null;
  loanNumber?: string | null;
  borrowerName?: string | null;
  assignedToName?: string | null;
}

export interface OverdueSlaCase {
  id: number;
  stage: string;
  daysInStage: number;
  daysOverdue: number;
  slaDays: number;
  loanNumber: string;
  borrowerName: string;
  assignedToName: string | null;
}

export interface SlaDigestResult {
  overdueCount: number;
  cases: OverdueSlaCase[];
  notifyOwnerTitle: string;
  notifyOwnerContent: string;
  emailSubject: string;
  emailHtml: string;
}

// ── scanOverduePOSCases ───────────────────────────────────────────────────────

/**
 * Given a list of raw POS case rows, returns only those that are overdue
 * according to their per-stage SLA configuration, sorted by severity.
 */
export function scanOverduePOSCases(cases: RawPosCase[]): OverdueSlaCase[] {
  const overdue: OverdueSlaCase[] = [];

  for (const c of cases) {
    // Skip cases without a stageEnteredAt (can't compute SLA)
    if (!c.stageEnteredAt) continue;

    // Parse per-case SLA overrides
    let overrides: Record<string, number> = {};
    if (c.slaConfigJson) {
      try {
        overrides = JSON.parse(c.slaConfigJson);
      } catch {
        // Ignore malformed JSON
      }
    }

    const slaConfig = getSlaConfig(overrides);
    const slaStatus = computeSlaStatus({
      stage: c.stage,
      stageEnteredAt: c.stageEnteredAt,
      slaConfig,
    });

    if (slaStatus.status === "overdue") {
      overdue.push({
        id: c.id,
        stage: c.stage,
        daysInStage: slaStatus.daysInStage,
        daysOverdue: slaStatus.daysOverdue,
        slaDays: slaStatus.slaDays,
        loanNumber: c.loanNumber ?? `CASE-${c.id}`,
        borrowerName: c.borrowerName ?? "Unknown Borrower",
        assignedToName: c.assignedToName ?? null,
      });
    }
  }

  return sortCasesByOverdueSeverity(overdue);
}

// ── buildSlaDigest ────────────────────────────────────────────────────────────

/**
 * Builds the owner notification and email content for a set of overdue cases.
 */
export function buildSlaDigest(
  overdueCases: OverdueSlaCase[],
  tenantName: string
): SlaDigestResult {
  const overdueCount = overdueCases.length;

  const detailCases: OverdueCaseDetail[] = overdueCases.map(c => ({
    id: c.id,
    loanNumber: c.loanNumber,
    borrowerName: c.borrowerName,
    stage: c.stage,
    daysOverdue: c.daysOverdue,
  }));

  const emailSubject = formatSlaAlertSubject(overdueCount, tenantName);
  const emailHtml = formatSlaAlertBody(detailCases, tenantName);

  const topCases = overdueCases
    .slice(0, 5)
    .map(c => `• ${c.loanNumber} (${c.stage.replace(/_/g, " ")}) — ${c.daysOverdue}d overdue`)
    .join("\n");

  const notifyOwnerTitle = `SLA Escalation Alert: ${overdueCount} overdue POS case${overdueCount !== 1 ? "s" : ""}`;
  const notifyOwnerContent =
    overdueCount === 0
      ? "No overdue POS cases found."
      : `${overdueCount} POS case${overdueCount !== 1 ? "s" : ""} have breached their SLA threshold.\n\nTop cases:\n${topCases}`;

  return {
    overdueCount,
    cases: overdueCases,
    notifyOwnerTitle,
    notifyOwnerContent,
    emailSubject,
    emailHtml,
  };
}

//// ── buildOfficerSlaEmail ─────────────────────────────────────────────────────

export interface OfficerSlaEmailResult {
  subject: string;
  html: string;
}

/**
 * Builds a personalised SLA breach email for a specific assigned officer,
 * listing only the cases assigned to them.
 */
export function buildOfficerSlaEmail(
  officerName: string,
  cases: OverdueSlaCase[],
  tenantName: string
): OfficerSlaEmailResult {
  const count = cases.length;
  const subject = `Action Required: ${count} SLA breach${count !== 1 ? "es" : ""} in your POS cases — ${tenantName}`;

  const rows = cases
    .map(
      c => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;">${c.loanNumber}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;">${c.borrowerName}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;">${c.stage.replace(/_/g, " ")}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;color:#b45309;font-weight:600;">${c.daysOverdue}d overdue</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;color:#6b7280;">SLA: ${c.slaDays}d</td>
        </tr>`
    )
    .join("");

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:640px;margin:0 auto;">
      <div style="background:#1e3a5f;padding:24px 32px;border-radius:8px 8px 0 0;">
        <h2 style="color:#fff;margin:0;font-size:20px;">SLA Breach Alert</h2>
        <p style="color:#93c5fd;margin:4px 0 0;font-size:14px;">${tenantName}</p>
      </div>
      <div style="background:#fff;padding:24px 32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
        <p style="margin:0 0 16px;color:#374151;">Hi ${officerName},</p>
        <p style="margin:0 0 20px;color:#374151;">
          You have <strong>${count} POS case${count !== 1 ? "s" : ""}</strong> that ${count !== 1 ? "have" : "has"} exceeded the SLA threshold.
          Please review and take action as soon as possible.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="background:#f8fafc;">
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600;">Loan #</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600;">Borrower</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600;">Stage</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600;">Overdue</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600;">Limit</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <p style="margin:24px 0 0;color:#9ca3af;font-size:12px;">This is an automated SLA escalation notification from ${tenantName}.</p>
      </div>
    </div>`;

  return { subject, html };
}

// ── formatDigestSummary ─────────────────────────────────────────────────────

/**
 * Returns a short one-line summary suitable for cron logs.
 */
export function formatDigestSummary(result: SlaDigestResult, tenantId: number): string {
  return `[SlaEscalationCron] Tenant ${tenantId}: ${result.overdueCount} overdue case(s)`;
}
