/**
 * portfolioGeoService.ts
 * Aggregates loan portfolio data by state/province for the geographic heat map.
 * Priority 4 — Geographic Portfolio Heat Map
 */

export interface StatePortfolioSummary {
  state: string;
  loanCount: number;
  totalUpb: number;
  avgLtv: number;
  avgInterestRate: number;
  avgDpd: number;          // average days past due
  delinquentCount: number;
  concentrationPct: number; // % of total portfolio UPB
  riskTier: "low" | "medium" | "high" | "critical";
}

export interface PortfolioGeoSummary {
  states: StatePortfolioSummary[];
  totalUpb: number;
  totalLoanCount: number;
  concentrationAlerts: ConcentrationAlert[];
  generatedAt: Date;
}

export interface ConcentrationAlert {
  state: string;
  concentrationPct: number;
  threshold: number;
  severity: "warning" | "critical";
  message: string;
}

// Default concentration thresholds (% of total UPB)
const CONCENTRATION_WARNING_THRESHOLD = 25;
const CONCENTRATION_CRITICAL_THRESHOLD = 40;

/**
 * Compute risk tier based on avg DPD and delinquency rate
 */
export function computeRiskTier(
  avgDpd: number,
  delinquentRate: number
): StatePortfolioSummary["riskTier"] {
  if (avgDpd >= 90 || delinquentRate >= 0.3) return "critical";
  if (avgDpd >= 30 || delinquentRate >= 0.15) return "high";
  if (avgDpd >= 10 || delinquentRate >= 0.05) return "medium";
  return "low";
}

/**
 * Build concentration alerts from aggregated state data
 */
export function buildConcentrationAlerts(
  states: StatePortfolioSummary[],
  warningThreshold = CONCENTRATION_WARNING_THRESHOLD,
  criticalThreshold = CONCENTRATION_CRITICAL_THRESHOLD
): ConcentrationAlert[] {
  const alerts: ConcentrationAlert[] = [];
  for (const s of states) {
    if (s.concentrationPct >= criticalThreshold) {
      alerts.push({
        state: s.state,
        concentrationPct: s.concentrationPct,
        threshold: criticalThreshold,
        severity: "critical",
        message: `${s.state} represents ${s.concentrationPct.toFixed(1)}% of total portfolio UPB — exceeds critical threshold of ${criticalThreshold}%`,
      });
    } else if (s.concentrationPct >= warningThreshold) {
      alerts.push({
        state: s.state,
        concentrationPct: s.concentrationPct,
        threshold: warningThreshold,
        severity: "warning",
        message: `${s.state} represents ${s.concentrationPct.toFixed(1)}% of total portfolio UPB — exceeds warning threshold of ${warningThreshold}%`,
      });
    }
  }
  return alerts.sort((a, b) => b.concentrationPct - a.concentrationPct);
}

/**
 * Aggregate raw loan rows into per-state summaries
 */
export function aggregateByState(
  loans: Array<{
    propertyState?: string | null;
    currentPrincipal?: string | number | null;
    ltv?: string | number | null;
    interestRate?: string | number | null;
    daysDelinquent?: number | null;
    status?: string | null;
  }>
): StatePortfolioSummary[] {
  const map = new Map<
    string,
    {
      loanCount: number;
      totalUpb: number;
      ltvSum: number;
      ltvCount: number;
      rateSum: number;
      rateCount: number;
      dpdSum: number;
      delinquentCount: number;
    }
  >();

  for (const loan of loans) {
    const state = (loan.propertyState ?? "Unknown").trim().toUpperCase() || "Unknown";
    if (!map.has(state)) {
      map.set(state, {
        loanCount: 0,
        totalUpb: 0,
        ltvSum: 0,
        ltvCount: 0,
        rateSum: 0,
        rateCount: 0,
        dpdSum: 0,
        delinquentCount: 0,
      });
    }
    const entry = map.get(state)!;
    entry.loanCount += 1;

    const upb = parseFloat(String(loan.currentPrincipal ?? 0)) || 0;
    entry.totalUpb += upb;

    const ltv = parseFloat(String(loan.ltv ?? 0));
    if (!isNaN(ltv) && ltv > 0) {
      entry.ltvSum += ltv;
      entry.ltvCount += 1;
    }

    const rate = parseFloat(String(loan.interestRate ?? 0));
    if (!isNaN(rate) && rate > 0) {
      entry.rateSum += rate;
      entry.rateCount += 1;
    }

    const dpd = loan.daysDelinquent ?? 0;
    entry.dpdSum += dpd;
    if (dpd > 0) entry.delinquentCount += 1;
  }

  const totalUpb = Array.from(map.values()).reduce((s, e) => s + e.totalUpb, 0);

  const states: StatePortfolioSummary[] = [];
  for (const [state, entry] of map.entries()) {
    const concentrationPct = totalUpb > 0 ? (entry.totalUpb / totalUpb) * 100 : 0;
    const avgDpd = entry.loanCount > 0 ? entry.dpdSum / entry.loanCount : 0;
    const delinquentRate = entry.loanCount > 0 ? entry.delinquentCount / entry.loanCount : 0;
    states.push({
      state,
      loanCount: entry.loanCount,
      totalUpb: entry.totalUpb,
      avgLtv: entry.ltvCount > 0 ? entry.ltvSum / entry.ltvCount : 0,
      avgInterestRate: entry.rateCount > 0 ? entry.rateSum / entry.rateCount : 0,
      avgDpd,
      delinquentCount: entry.delinquentCount,
      concentrationPct,
      riskTier: computeRiskTier(avgDpd, delinquentRate),
    });
  }

  return states.sort((a, b) => b.totalUpb - a.totalUpb);
}

/**
 * Build the full portfolio geo summary from loan rows
 */
export function buildPortfolioGeoSummary(
  loans: Array<{
    propertyState?: string | null;
    currentPrincipal?: string | number | null;
    ltv?: string | number | null;
    interestRate?: string | number | null;
    daysDelinquent?: number | null;
    status?: string | null;
  }>,
  warningThreshold = CONCENTRATION_WARNING_THRESHOLD,
  criticalThreshold = CONCENTRATION_CRITICAL_THRESHOLD
): PortfolioGeoSummary {
  const states = aggregateByState(loans);
  const totalUpb = states.reduce((s, e) => s + e.totalUpb, 0);
  const totalLoanCount = states.reduce((s, e) => s + e.loanCount, 0);
  const concentrationAlerts = buildConcentrationAlerts(states, warningThreshold, criticalThreshold);

  return {
    states,
    totalUpb,
    totalLoanCount,
    concentrationAlerts,
    generatedAt: new Date(),
  };
}
