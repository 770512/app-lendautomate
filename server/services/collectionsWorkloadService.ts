/**
 * Feature AH: Collections Assignee Workload Widget
 * Pure service logic — no DB calls, fully unit-testable.
 */

// Statuses that count as "active" (not resolved/closed)
const ACTIVE_STATUSES = new Set([
  "open",
  "in_progress",
  "promise_to_pay",
  "legal",
  "charge_off",
]);

export interface WorkloadInput {
  id: number;
  assignedTo: number | null;
  assigneeName: string | null;
  status: string;
  loanId?: number | null;
}

export interface WorkloadRow {
  assigneeId: number | null;
  assigneeName: string;
  caseCount: number;
  /** loanIds for all active cases belonging to this assignee — used for bulk-tag pre-selection */
  loanIds: number[];
}

export interface WorkloadResult {
  rows: WorkloadRow[];
  totalCases: number;
}

// ── Compute workload ──────────────────────────────────────────────────────────

export function computeAssigneeWorkload(cases: WorkloadInput[]): WorkloadResult {
  // Filter to active cases only
  const activeCases = cases.filter(c => ACTIVE_STATUSES.has(c.status));

  // Aggregate counts and loanIds per assignee
  const map = new Map<number | null, { name: string; count: number; loanIds: number[] }>();

  for (const c of activeCases) {
    const key = c.assignedTo ?? null;
    const existing = map.get(key);
    const loanId = (c as WorkloadInput).loanId;
    const validLoanId = typeof loanId === "number" && loanId !== null ? loanId : null;
    if (existing) {
      existing.count++;
      if (validLoanId !== null) existing.loanIds.push(validLoanId);
    } else {
      map.set(key, {
        name: c.assigneeName ?? "Unassigned",
        count: 1,
        loanIds: validLoanId !== null ? [validLoanId] : [],
      });
    }
  }

  // Build rows
  const rows: WorkloadRow[] = Array.from(map.entries()).map(([assigneeId, { name, count, loanIds }]) => ({
    assigneeId,
    assigneeName: assigneeId === null ? "Unassigned" : name,
    caseCount: count,
    loanIds,
  }));

  // Sort descending by caseCount
  rows.sort((a, b) => b.caseCount - a.caseCount);

  const totalCases = rows.reduce((sum, r) => sum + r.caseCount, 0);

  return { rows, totalCases };
}
