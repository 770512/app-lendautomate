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

// ── formatDigestSummary ───────────────────────────────────────────────────────

/**
 * Returns a short one-line summary suitable for cron logs.
 */
export function formatDigestSummary(result: SlaDigestResult, tenantId: number): string {
  return `[SlaEscalationCron] Tenant ${tenantId}: ${result.overdueCount} overdue case(s)`;
}
