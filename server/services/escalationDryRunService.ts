/**
 * escalationDryRunService — pure business logic for the Collections
 * escalation dry-run mode. No DB calls — all DB interaction is handled
 * in the tRPC router.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export interface DryRunCaseInput {
  caseId: number;
  loanId: number;
  loanNumber: string;
  borrowerName: string;
  currentDpd: number;
  currentStage: string;
  strategyId: number;
  strategyName: string;
  posEscalationEnabled: boolean;
  posEscalationDpdThreshold: number | null;
  lastEscalatedAt: Date | null;
  posAlreadyOpen: boolean;
}

export interface DryRunResult extends DryRunCaseInput {
  wouldEscalate: boolean;
  reason: string;
}

export interface DryRunReport {
  cases: DryRunResult[];
  generatedAt: Date;
  escalationCount: number;
  totalCases: number;
}

export interface DryRunSummary {
  totalCases: number;
  escalationCount: number;
  safeCount: number;
  escalationRate: number;
  highDpdCount: number;
  averageDpd: number;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const ESCALATION_COOLDOWN_HOURS = 24;
const HIGH_DPD_THRESHOLD = 120;

// ── runEscalationDryRun ───────────────────────────────────────────────────────

/**
 * Evaluates each case against its strategy's escalation rule and returns
 * a DryRunResult for every case. Does NOT open any POS cases.
 */
export function runEscalationDryRun(cases: DryRunCaseInput[]): DryRunResult[] {
  return cases.map(c => {
    // 1. Escalation disabled on strategy
    if (!c.posEscalationEnabled) {
      return { ...c, wouldEscalate: false, reason: "Escalation disabled on strategy" };
    }

    // 2. No threshold configured
    if (c.posEscalationDpdThreshold == null || c.posEscalationDpdThreshold <= 0) {
      return { ...c, wouldEscalate: false, reason: "No escalation threshold configured" };
    }

    // 3. DPD must be positive and >= threshold
    if (c.currentDpd < 0) {
      return { ...c, wouldEscalate: false, reason: "DPD is negative — loan is current" };
    }
    if (c.currentDpd < c.posEscalationDpdThreshold) {
      return {
        ...c,
        wouldEscalate: false,
        reason: `DPD ${c.currentDpd} is below threshold of ${c.posEscalationDpdThreshold}`,
      };
    }

    // 4. POS case already open
    if (c.posAlreadyOpen) {
      return { ...c, wouldEscalate: false, reason: "POS case already open for this loan" };
    }

    // 5. Cooldown — escalated within the last 24 hours
    if (c.lastEscalatedAt != null) {
      const hoursSince =
        (Date.now() - new Date(c.lastEscalatedAt).getTime()) / (1000 * 60 * 60);
      if (hoursSince < ESCALATION_COOLDOWN_HOURS) {
        return {
          ...c,
          wouldEscalate: false,
          reason: `Escalated ${Math.round(hoursSince)}h ago — cooldown not expired`,
        };
      }
    }

    // All checks passed — would escalate
    return {
      ...c,
      wouldEscalate: true,
      reason: `DPD ${c.currentDpd} ≥ threshold ${c.posEscalationDpdThreshold} — eligible for POS escalation`,
    };
  });
}

// ── buildDryRunReport ─────────────────────────────────────────────────────────

export function buildDryRunReport(results: DryRunResult[]): DryRunReport {
  return {
    cases: results,
    generatedAt: new Date(),
    escalationCount: results.filter(r => r.wouldEscalate).length,
    totalCases: results.length,
  };
}

// ── summarizeDryRun ───────────────────────────────────────────────────────────

export function summarizeDryRun(results: DryRunResult[]): DryRunSummary {
  const total = results.length;
  const escalationCount = results.filter(r => r.wouldEscalate).length;
  const safeCount = total - escalationCount;
  const escalationRate = total > 0 ? (escalationCount / total) * 100 : 0;
  const highDpdCount = results.filter(r => r.currentDpd > HIGH_DPD_THRESHOLD).length;
  const averageDpd =
    total > 0 ? results.reduce((s, r) => s + r.currentDpd, 0) / total : 0;

  return { totalCases: total, escalationCount, safeCount, escalationRate, highDpdCount, averageDpd };
}
