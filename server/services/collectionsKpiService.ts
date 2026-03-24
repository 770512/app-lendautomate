/**
 * Collections KPI Service
 * Pure logic for computing dashboard KPI card values.
 * Feature AE: Collections Dashboard KPI Cards
 */

const ACTIVE_STATUSES = new Set(["open", "in_progress", "promise_to_pay", "legal"]);
const THIRTY_DAYS_MS = 30 * 86_400_000;

export interface KpiInputCase {
  id: number;
  status: "open" | "in_progress" | "promise_to_pay" | "legal" | "charge_off" | "resolved" | "closed";
  loanId: number;
  totalOwed: number;
}

export interface KpiInputPtp {
  caseId: number;
  status: "pending" | "kept" | "broken" | "partial";
  updatedAt: number; // epoch ms
}

export type KpiInputPosLoanId = Set<number>;

export interface CollectionsKpiInput {
  cases: KpiInputCase[];
  ptps: KpiInputPtp[];
  posLoanIds: KpiInputPosLoanId;
}

export interface CollectionsKpiResult {
  totalActiveCases: number;
  totalOutstandingBalance: number;
  casesOverdueForPtp: number;
  casesEscalatedToPos: number;
}

/**
 * Compute the four KPI card values for the Collections dashboard.
 * All inputs are pure data — no DB calls here.
 */
export function computeCollectionsKpi(input: CollectionsKpiInput): CollectionsKpiResult {
  const { cases, ptps, posLoanIds } = input;
  const now = Date.now();

  // 1. Active cases
  const activeCases = cases.filter(c => ACTIVE_STATUSES.has(c.status));

  // 2. Total outstanding balance across active cases
  const totalOutstandingBalance = activeCases.reduce((sum, c) => sum + c.totalOwed, 0);

  // 3. Cases with a broken PTP in the last 30 days (unique caseIds)
  const overdueForPtpIds = new Set<number>();
  for (const ptp of ptps) {
    if (ptp.status === "broken" && now - ptp.updatedAt <= THIRTY_DAYS_MS) {
      overdueForPtpIds.add(ptp.caseId);
    }
  }
  const casesOverdueForPtp = overdueForPtpIds.size;

  // 4. Active cases whose loan has a POS case
  const activeCaseIds = new Set<number>();
  for (const c of activeCases) {
    if (posLoanIds.has(c.loanId)) {
      activeCaseIds.add(c.id);
    }
  }
  const casesEscalatedToPos = activeCaseIds.size;

  return {
    totalActiveCases: activeCases.length,
    totalOutstandingBalance,
    casesOverdueForPtp,
    casesEscalatedToPos,
  };
}
