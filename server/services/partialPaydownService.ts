/**
 * Feature 5: Partial Paydown with Automated Distribution — Pure Business Logic Service
 *
 * All functions are pure (no DB calls) for easy TDD.
 * DB operations live in the tRPC router (server/routers/partialPaydowns.ts).
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type AllocationOrder = "interest_fees_principal" | "principal_first";

export interface PaydownAllocationInput {
  paydownAmount: number;
  outstandingInterest: number;
  outstandingFees: number;
  allocationOrder: AllocationOrder;
}

export interface PaydownAllocationResult {
  interestApplied: number;
  feesApplied: number;
  principalReduction: number;
}

export interface InvestorPosition {
  investorName: string;
  positionBalance: number;
  participationPct: number; // 0-100
  investorId?: number;
  syndicationParticipantId?: number;
  investorSubscriptionId?: number;
}

export interface DistributionLine {
  investorName: string;
  investorId?: number;
  syndicationParticipantId?: number;
  investorSubscriptionId?: number;
  participationPct: number;
  distributionAmount: number;
  principalReturn: number;
  interestReturn: number;
  newPositionBalance: number;
  status: "pending" | "paid" | "failed";
}

export interface WaterfallTier {
  tierName: string;
  investorName: string;
  maxAmount: number | null; // null = gets all remainder
  positionBalance: number;
  investorId?: number;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

// ─── A. Paydown Allocation ────────────────────────────────────────────────────

/**
 * Splits a paydown amount into interest, fees, and principal components
 * based on the allocation order.
 */
export function allocatePaydown(input: PaydownAllocationInput): PaydownAllocationResult {
  const { paydownAmount, outstandingInterest, outstandingFees, allocationOrder } = input;

  if (allocationOrder === "principal_first") {
    return {
      interestApplied: 0,
      feesApplied: 0,
      principalReduction: paydownAmount,
    };
  }

  // interest_fees_principal: apply interest first, then fees, then principal
  let remaining = paydownAmount;

  const interestApplied = Math.min(remaining, outstandingInterest);
  remaining -= interestApplied;

  const feesApplied = Math.min(remaining, outstandingFees);
  remaining -= feesApplied;

  const principalReduction = remaining;

  return { interestApplied, feesApplied, principalReduction };
}

// ─── B. Pro-Rata Distribution ─────────────────────────────────────────────────

/**
 * Distributes principal reduction and interest pro-rata by participation percentage.
 */
export function calculateProRataDistributions(input: {
  principalReduction: number;
  interestApplied: number;
  investors: InvestorPosition[];
}): DistributionLine[] {
  const { principalReduction, interestApplied, investors } = input;

  return investors.map((inv) => {
    const pct = inv.participationPct / 100;
    const principalReturn = round2(principalReduction * pct);
    const interestReturn = round2(interestApplied * pct);
    const distributionAmount = round2(principalReturn + interestReturn);
    const newPositionBalance = round2(inv.positionBalance - principalReturn);

    return {
      investorName: inv.investorName,
      investorId: inv.investorId,
      syndicationParticipantId: inv.syndicationParticipantId,
      investorSubscriptionId: inv.investorSubscriptionId,
      participationPct: inv.participationPct,
      distributionAmount,
      principalReturn,
      interestReturn,
      newPositionBalance,
      status: "pending" as const,
    };
  });
}

// ─── C. Waterfall Distribution ───────────────────────────────────────────────

/**
 * Distributes principal reduction through a waterfall of tiers.
 * Each tier is filled up to its maxAmount before the next tier receives anything.
 * A tier with maxAmount = null receives all remaining funds.
 */
export function calculateWaterfallDistributions(input: {
  principalReduction: number;
  tiers: WaterfallTier[];
}): DistributionLine[] {
  const { principalReduction, tiers } = input;
  let remaining = principalReduction;

  return tiers.map((tier) => {
    let distributionAmount: number;

    if (remaining <= 0) {
      distributionAmount = 0;
    } else if (tier.maxAmount === null) {
      // Catch-all tier: gets all remaining
      distributionAmount = remaining;
    } else {
      distributionAmount = Math.min(remaining, tier.maxAmount);
    }

    remaining -= distributionAmount;

    const newPositionBalance = round2(tier.positionBalance - distributionAmount);

    return {
      investorName: tier.investorName,
      investorId: tier.investorId,
      syndicationParticipantId: undefined,
      investorSubscriptionId: undefined,
      participationPct: 0, // waterfall doesn't use pct
      distributionAmount: round2(distributionAmount),
      principalReturn: round2(distributionAmount),
      interestReturn: 0,
      newPositionBalance,
      status: "pending" as const,
    };
  });
}

// ─── D. Validation ────────────────────────────────────────────────────────────

/**
 * Validates a partial paydown request.
 */
export function validatePartialPaydown(input: {
  paydownAmount: number;
  currentPrincipalBalance: number;
  paydownDate: Date;
}): ValidationResult {
  const { paydownAmount, currentPrincipalBalance } = input;

  if (paydownAmount <= 0) {
    return { valid: false, reason: "Paydown amount must be greater than zero." };
  }

  if (paydownAmount > currentPrincipalBalance) {
    return {
      valid: false,
      reason: `Paydown amount ($${paydownAmount.toLocaleString()}) cannot exceed current principal balance ($${currentPrincipalBalance.toLocaleString()}).`,
    };
  }

  return { valid: true };
}

// ─── E. New Balance Computation ──────────────────────────────────────────────

/**
 * Computes the new principal balance after a paydown.
 */
export function computeNewPrincipalBalance(
  currentBalance: number,
  principalReduction: number
): number {
  return round2(Math.max(0, currentBalance - principalReduction));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
