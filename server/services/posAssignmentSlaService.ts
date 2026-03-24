/**
 * posAssignmentSlaService
 *
 * Pure business logic for POS case assignment and SLA tracking.
 * No DB calls — all side-effects live in the tRPC router.
 */

export const DEFAULT_SLA_DAYS = 30;
const WARNING_THRESHOLD_DAYS = 3;

// ── Terminal stages (SLA not tracked) ─────────────────────────────────────────
const TERMINAL_STAGES = new Set(["sold", "redeemed", "dismissed"]);

// ── Default SLA per stage (days) ──────────────────────────────────────────────
export const DEFAULT_SLA_CONFIG: Record<string, number> = {
  notice_of_default: 21,
  demand_letter: 14,
  legal_filing: 30,
  court_proceedings: 60,
  sale_scheduled: 14,
};

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AssignmentInput {
  caseId: number;
  assigneeId: number;
  tenantId: number;
  currentAssigneeId?: number;
  assigneeTenantId?: number;
}

export interface AssignmentValidationResult {
  valid: boolean;
  errors: string[];
  isReassignment: boolean;
}

export interface SlaStatusInput {
  stage: string;
  stageEnteredAt: number; // epoch ms
  slaConfig: Record<string, number>;
}

export interface SlaStatus {
  status: "ok" | "warning" | "overdue";
  daysInStage: number;
  daysRemaining: number;
  daysOverdue: number;
  slaDays: number;
}

export interface OverdueCaseSummary {
  id: number;
  daysOverdue: number;
}

export interface OverdueCaseDetail {
  id: number;
  loanNumber: string;
  borrowerName: string;
  stage: string;
  daysOverdue: number;
}

export interface AssignmentAuditEntry {
  action: "assigned" | "reassigned";
  caseId: number;
  assigneeId: number;
  assigneeName: string;
  previousAssigneeId?: number;
  previousAssigneeName?: string;
  actorId: number;
  actorName: string;
  occurredAt: number;
}

// ── validateAssignment ────────────────────────────────────────────────────────

export function validateAssignment(input: AssignmentInput): AssignmentValidationResult {
  const errors: string[] = [];

  if (!input.caseId) errors.push("caseId is required");
  if (!input.assigneeId) errors.push("assigneeId is required");
  if (input.assigneeTenantId !== undefined && input.assigneeTenantId !== input.tenantId) {
    errors.push("assignee belongs to a different tenant");
  }

  const isReassignment = input.currentAssigneeId !== undefined;

  return {
    valid: errors.length === 0,
    errors,
    isReassignment,
  };
}

// ── getSlaConfig ──────────────────────────────────────────────────────────────

export function getSlaConfig(overrides: Record<string, number>): Record<string, number> {
  const config: Record<string, number> = { ...DEFAULT_SLA_CONFIG };

  for (const [stage, days] of Object.entries(overrides)) {
    if (days < 0) {
      // Negative override: ignore, keep default
      continue;
    }
    if (days === 0) {
      // Zero means "no SLA" — treat as Infinity
      config[stage] = Infinity;
    } else {
      config[stage] = days;
    }
  }

  return config;
}

// ── daysInStage ───────────────────────────────────────────────────────────────

export function daysInStage(stageEnteredAt: number): number {
  const now = Date.now();
  return Math.floor((now - stageEnteredAt) / 86_400_000);
}

// ── isOverdue ─────────────────────────────────────────────────────────────────

export function isOverdue(daysInStageValue: number, slaDays: number): boolean {
  return daysInStageValue > slaDays;
}

// ── computeSlaStatus ──────────────────────────────────────────────────────────

export function computeSlaStatus(input: SlaStatusInput): SlaStatus {
  const { stage, stageEnteredAt, slaConfig } = input;

  // Terminal stages are always "ok"
  if (TERMINAL_STAGES.has(stage)) {
    const days = daysInStage(stageEnteredAt);
    return {
      status: "ok",
      daysInStage: days,
      daysRemaining: Infinity,
      daysOverdue: 0,
      slaDays: Infinity,
    };
  }

  const slaDays = slaConfig[stage] ?? DEFAULT_SLA_DAYS;
  const days = daysInStage(stageEnteredAt);
  const remaining = slaDays - days;

  let status: "ok" | "warning" | "overdue";
  if (remaining < 0) {
    status = "overdue";
  } else if (remaining <= WARNING_THRESHOLD_DAYS) {
    status = "warning";
  } else {
    status = "ok";
  }

  return {
    status,
    daysInStage: days,
    daysRemaining: Math.max(0, remaining),
    daysOverdue: remaining < 0 ? Math.abs(remaining) : 0,
    slaDays,
  };
}

// ── sortCasesByOverdueSeverity ────────────────────────────────────────────────

export function sortCasesByOverdueSeverity<T extends { daysOverdue: number }>(cases: T[]): T[] {
  return [...cases].sort((a, b) => b.daysOverdue - a.daysOverdue);
}

// ── formatSlaAlertSubject ─────────────────────────────────────────────────────

export function formatSlaAlertSubject(count: number, tenantName: string): string {
  const noun = count === 1 ? "case" : "cases";
  return `[${tenantName}] SLA Alert: ${count} overdue ${noun} require attention`;
}

// ── formatSlaAlertBody ────────────────────────────────────────────────────────

export function formatSlaAlertBody(cases: OverdueCaseDetail[], tenantName: string): string {
  const rows = cases
    .map(
      (c) =>
        `<tr>
          <td>${c.loanNumber}</td>
          <td>${c.borrowerName}</td>
          <td>${c.stage.replace(/_/g, " ")}</td>
          <td style="color:#dc2626;font-weight:bold">${c.daysOverdue} days overdue</td>
        </tr>`
    )
    .join("\n");

  return `
<html><body>
<h2>${tenantName} — POS SLA Overdue Alert</h2>
<p>The following cases have exceeded their SLA deadline and require immediate attention:</p>
<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%">
  <thead>
    <tr>
      <th>Loan #</th><th>Borrower</th><th>Stage</th><th>Status</th>
    </tr>
  </thead>
  <tbody>
    ${rows}
  </tbody>
</table>
<p>Please log in to the platform to review and take action.</p>
</body></html>`;
}

// ── buildAssignmentAuditEntry ─────────────────────────────────────────────────

export function buildAssignmentAuditEntry(input: {
  caseId: number;
  assigneeId: number;
  assigneeName: string;
  actorId: number;
  actorName: string;
  previousAssigneeId?: number;
  previousAssigneeName?: string;
}): AssignmentAuditEntry {
  const action: "assigned" | "reassigned" =
    input.previousAssigneeId !== undefined ? "reassigned" : "assigned";

  return {
    action,
    caseId: input.caseId,
    assigneeId: input.assigneeId,
    assigneeName: input.assigneeName,
    previousAssigneeId: input.previousAssigneeId,
    previousAssigneeName: input.previousAssigneeName,
    actorId: input.actorId,
    actorName: input.actorName,
    occurredAt: Date.now(),
  };
}
