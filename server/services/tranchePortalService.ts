/**
 * Tranche Portal Service
 * Pure business logic for the investor-facing tranche portal view.
 * No DB calls — accepts plain data objects so tests can run without a DB.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TrancheRow {
  id: number;
  loanId: number;
  trancheName: string;
  trancheType: "a_piece" | "b_piece" | "mezzanine" | "equity";
  principalAmount: string;
  interestRate: string;
  priority: number;
  status: string;
}

export interface TrancheInvestorRow {
  id: number;
  trancheId: number;
  investorId: number | null;
  investorName: string;
  investorEmail: string | null;
  commitmentAmount: string;
  fundedAmount: string;
  interestRate: string | null;
  status: string;
}

export interface TranchePaymentRow {
  id: number;
  trancheId: number;
  investorId: number | null;
  paymentDate: Date;
  principalPaid: string;
  interestPaid: string;
  totalPaid: string;
  paymentType: string;
  notes: string | null;
}

export interface InvestorAllocationSummary {
  investorName: string;
  trancheName: string;
  trancheType: string;
  priority: number;
  fundedAmount: number;
  commitmentAmount: number;
  ownershipPct: number;
  effectiveRate: number;
  monthlyInterest: number;
}

export interface MonthlyScheduleEntry {
  label: string;
  interest: number;
  cumulative: number;
}

export interface TranchePositionCard {
  trancheName: string;
  trancheType: string;
  fundedAmount: number;
  effectiveRate: number;
  totalInterestReceived: number;
  paymentCount: number;
  lastPaymentDate: Date | null;
  priority: number;
}

// ── A. Investor allocation summary ───────────────────────────────────────────

export function buildInvestorAllocationSummary(
  investor: TrancheInvestorRow,
  tranche: TrancheRow,
): InvestorAllocationSummary {
  const funded = parseFloat(investor.fundedAmount) || 0;
  const commitment = parseFloat(investor.commitmentAmount) || 0;
  const tranchePrincipal = parseFloat(tranche.principalAmount) || 0;
  const effectiveRate = investor.interestRate != null
    ? parseFloat(investor.interestRate)
    : parseFloat(tranche.interestRate);
  const ownershipPct = tranchePrincipal > 0 ? (funded / tranchePrincipal) * 100 : 0;
  const monthlyInterest = (funded * effectiveRate) / 100 / 12;

  return {
    investorName: investor.investorName,
    trancheName: tranche.trancheName,
    trancheType: tranche.trancheType,
    priority: tranche.priority,
    fundedAmount: funded,
    commitmentAmount: commitment,
    ownershipPct,
    effectiveRate,
    monthlyInterest,
  };
}

// ── B. Monthly interest schedule ─────────────────────────────────────────────

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function buildMonthlyInterestSchedule(params: {
  fundedAmount: number;
  annualRatePct: number;
  startDate: Date;
  months: number;
}): MonthlyScheduleEntry[] {
  const { fundedAmount, annualRatePct, startDate, months } = params;
  const monthlyInterest = (fundedAmount * annualRatePct) / 100 / 12;
  const entries: MonthlyScheduleEntry[] = [];
  let cumulative = 0;
  // Use UTC to avoid timezone-induced off-by-one on month boundaries
  let year = startDate.getUTCFullYear();
  let month = startDate.getUTCMonth(); // 0-indexed

  for (let i = 0; i < months; i++) {
    cumulative += monthlyInterest;
    entries.push({
      label: `${MONTH_NAMES[month]} ${year}`,
      interest: monthlyInterest,
      cumulative,
    });
    // Advance one month
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return entries;
}

// ── C. Payment history filtering ─────────────────────────────────────────────

export function filterPaymentsByInvestor(
  payments: TranchePaymentRow[],
  investorId: number,
  options: { includePoolPayments?: boolean } = {},
): TranchePaymentRow[] {
  const { includePoolPayments = false } = options;
  return payments.filter((p) => {
    if (p.investorId === investorId) return true;
    if (includePoolPayments && p.investorId === null) return true;
    return false;
  });
}

// ── D. Tranche position card ──────────────────────────────────────────────────

export function buildTranchePositionCard(
  investor: TrancheInvestorRow,
  tranche: TrancheRow,
  payments: TranchePaymentRow[],
): TranchePositionCard {
  const investorPayments = filterPaymentsByInvestor(payments, investor.investorId ?? -1);
  const totalInterestReceived = investorPayments.reduce(
    (sum, p) => sum + parseFloat(p.interestPaid),
    0,
  );
  const paymentCount = investorPayments.length;
  const lastPaymentDate = investorPayments.length > 0
    ? investorPayments.reduce((latest, p) =>
        p.paymentDate > latest ? p.paymentDate : latest,
        investorPayments[0].paymentDate,
      )
    : null;

  const effectiveRate = investor.interestRate != null
    ? parseFloat(investor.interestRate)
    : parseFloat(tranche.interestRate);

  return {
    trancheName: tranche.trancheName,
    trancheType: tranche.trancheType,
    fundedAmount: parseFloat(investor.fundedAmount) || 0,
    effectiveRate,
    totalInterestReceived,
    paymentCount,
    lastPaymentDate,
    priority: tranche.priority,
  };
}

// ── E. Blended rate across tranches ──────────────────────────────────────────

export function calculateBlendedRateAcrossTranches(
  positions: Array<{ fundedAmount: number; effectiveRate: number }>,
): number {
  const totalFunded = positions.reduce((s, p) => s + p.fundedAmount, 0);
  if (totalFunded === 0) return 0;
  const weightedSum = positions.reduce(
    (s, p) => s + p.fundedAmount * p.effectiveRate,
    0,
  );
  return weightedSum / totalFunded;
}
