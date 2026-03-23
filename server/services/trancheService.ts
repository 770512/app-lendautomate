/**
 * Feature 7: A/B-Piece (Tranche) Loan Support — Pure Business Logic Service
 *
 * All functions are pure (no DB calls) for easy TDD.
 * DB operations live in the tRPC router (server/routers/tranches.ts).
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TrancheDef {
  label: string;
  priority: number;
  principalAmount: number;
  interestRate: number; // annual %
  paymentType: "interest_only" | "amortizing" | "bullet";
  ltvCap?: number | null;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export interface WaterfallDistribution {
  label: string;
  priority: number;
  amount: number;
  needed: number;
  shortfall: number;
}

export interface WaterfallResult {
  distributions: WaterfallDistribution[];
  totalDistributed: number;
  surplus: number;
  shortfall: number;
}

export interface AllocationValidationResult {
  valid: boolean;
  reason?: string;
  amounts?: number[];
}

export interface LtvCheckResult {
  passes: boolean;
  actualLtv: number;
  ltvCap: number | null;
}

export interface TrancheSummary {
  trancheCount: number;
  totalPrincipal: number;
  blendedRate: number;
  totalMonthlyInterest: number;
}

// ─── A. Tranche Structure Validation ─────────────────────────────────────────

/**
 * Validates the tranche structure for a loan.
 * Rules:
 * - Priority values must be unique.
 * - Principal must be positive.
 * - Interest rate must be non-negative.
 */
export function validateTrancheStructure(tranches: TrancheDef[]): ValidationResult {
  if (tranches.length === 0) {
    return { valid: false, reason: "At least one tranche is required." };
  }

  // Check for duplicate priorities
  const priorities = tranches.map(t => t.priority);
  const uniquePriorities = new Set(priorities);
  if (uniquePriorities.size !== priorities.length) {
    return { valid: false, reason: "Duplicate priority values found. Each tranche must have a unique priority." };
  }

  // Check principal and rate
  for (const t of tranches) {
    if (t.principalAmount <= 0) {
      return { valid: false, reason: `Tranche "${t.label}": principal amount must be positive.` };
    }
    if (t.interestRate < 0) {
      return { valid: false, reason: `Tranche "${t.label}": interest rate must be non-negative.` };
    }
  }

  return { valid: true };
}

// ─── B. Waterfall Payment Distribution ───────────────────────────────────────

/**
 * Distributes a payment across tranches in waterfall order (senior first).
 * Each tranche's "needed" amount is its monthly interest (interest_only) or
 * scheduled payment. Senior tranches are paid first; junior tranches receive
 * whatever remains.
 */
export function distributePaymentWaterfall(
  paymentAmount: number,
  tranches: TrancheDef[]
): WaterfallResult {
  // Sort by priority ascending (1 = senior)
  const sorted = [...tranches].sort((a, b) => a.priority - b.priority);

  let remaining = paymentAmount;
  const distributions: WaterfallDistribution[] = [];

  for (const tranche of sorted) {
    const needed = round2(calculateTrancheInterest({
      principalAmount: tranche.principalAmount,
      interestRate: tranche.interestRate,
      paymentType: tranche.paymentType,
      periodDays: 30,
    }));

    const allocated = Math.min(remaining, needed);
    remaining = round2(remaining - allocated);

    distributions.push({
      label: tranche.label,
      priority: tranche.priority,
      amount: round2(allocated),
      needed,
      shortfall: round2(Math.max(0, needed - allocated)),
    });
  }

  const totalDistributed = round2(distributions.reduce((s, d) => s + d.amount, 0));
  const totalNeeded = round2(distributions.reduce((s, d) => s + d.needed, 0));
  const surplus = round2(Math.max(0, paymentAmount - totalNeeded));
  const shortfall = round2(Math.max(0, totalNeeded - paymentAmount));

  return { distributions, totalDistributed, surplus, shortfall };
}

// ─── C. Interest Calculation per Tranche ─────────────────────────────────────

/**
 * Calculates the interest for a tranche for a given period.
 * Uses actual/365 day count convention.
 */
export function calculateTrancheInterest(input: {
  principalAmount: number;
  interestRate: number; // annual %
  paymentType: "interest_only" | "amortizing" | "bullet";
  periodDays: number;
}): number {
  const { principalAmount, interestRate, periodDays } = input;

  if (interestRate === 0) return 0;

  // Daily rate = annual% / 365
  const dailyRate = interestRate / 100 / 365;
  return round2(principalAmount * dailyRate * periodDays);
}

// ─── D. Investor Allocation Validation ───────────────────────────────────────

/**
 * Validates that investor allocations sum to 100% and no allocation is zero.
 * Returns calculated dollar amounts if valid.
 */
export function validateInvestorAllocations(
  allocations: Array<{ investorName: string; allocationPct: number }>,
  tranchePrincipal: number
): AllocationValidationResult {
  if (allocations.length === 0) {
    return { valid: false, reason: "At least one investor allocation is required." };
  }

  // Check for zero allocations
  const hasZero = allocations.some(a => a.allocationPct <= 0);
  if (hasZero) {
    return { valid: false, reason: "Each investor allocation must be greater than zero (0)." };
  }

  // Check sum = 100%
  const total = round2(allocations.reduce((s, a) => s + a.allocationPct, 0));
  if (Math.abs(total - 100) > 0.01) {
    return {
      valid: false,
      reason: `Investor allocations must sum to 100% (currently ${total}%).`,
    };
  }

  const amounts = allocations.map(a => round2((a.allocationPct / 100) * tranchePrincipal));
  return { valid: true, amounts };
}

// ─── E. LTV Cap Enforcement ───────────────────────────────────────────────────

/**
 * Checks whether a tranche's principal amount is within the LTV cap.
 */
export function checkLtvCap(input: {
  principalAmount: number;
  propertyValue: number;
  ltvCap: number | null;
}): LtvCheckResult {
  const { principalAmount, propertyValue, ltvCap } = input;

  const actualLtv = propertyValue > 0
    ? round2((principalAmount / propertyValue) * 100)
    : 0;

  if (ltvCap === null || ltvCap === undefined) {
    return { passes: true, actualLtv, ltvCap: null };
  }

  return {
    passes: actualLtv <= ltvCap,
    actualLtv,
    ltvCap,
  };
}

// ─── F. Tranche Summary ───────────────────────────────────────────────────────

/**
 * Summarizes a set of tranches: total principal, blended rate, monthly interest.
 */
export function summarizeTranches(tranches: TrancheDef[]): TrancheSummary {
  const totalPrincipal = round2(tranches.reduce((s, t) => s + t.principalAmount, 0));

  const blendedRate = totalPrincipal > 0
    ? round2(
        tranches.reduce((s, t) => s + t.principalAmount * t.interestRate, 0) / totalPrincipal
      )
    : 0;

  const totalMonthlyInterest = round2(
    tranches.reduce((s, t) => s + calculateTrancheInterest({
      principalAmount: t.principalAmount,
      interestRate: t.interestRate,
      paymentType: t.paymentType,
      periodDays: 30,
    }), 0)
  );

  return {
    trancheCount: tranches.length,
    totalPrincipal,
    blendedRate,
    totalMonthlyInterest,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
