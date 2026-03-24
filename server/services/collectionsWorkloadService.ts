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
}

export interface WorkloadRow {
  assigneeId: number | null;
  assigneeName: string;
  caseCount: number;
}

export interface WorkloadResult {
  rows: WorkloadRow[];
  totalCases: number;
}

// ── Compute workload ──────────────────────────────────────────────────────────

export function computeAssigneeWorkload(cases: WorkloadInput[]): WorkloadResult {
  // Filter to active cases only
  const activeCases = cases.filter(c => ACTIVE_STATUSES.has(c.status));

  // Aggregate counts per assignee
  const map = new Map<number | null, { name: string; count: number }>();

  for (const c of activeCases) {
    const key = c.assignedTo ?? null;
    const existing = map.get(key);
    if (existing) {
      existing.count++;
    } else {
      map.set(key, {
        name: c.assigneeName ?? "Unassigned",
        count: 1,
      });
    }
  }

  // Build rows
  const rows: WorkloadRow[] = Array.from(map.entries()).map(([assigneeId, { name, count }]) => ({
    assigneeId,
    assigneeName: assigneeId === null ? "Unassigned" : name,
    caseCount: count,
  }));

  // Sort descending by caseCount
  rows.sort((a, b) => b.caseCount - a.caseCount);

  const totalCases = rows.reduce((sum, r) => sum + r.caseCount, 0);

  return { rows, totalCases };
}
