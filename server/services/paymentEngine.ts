/**
 * Payment Engine — Core Financial Logic
 *
 * Pure functions with no side effects. All DB writes happen in the calling
 * tRPC procedure or cron so this module stays unit-testable without mocks.
 *
 * Allocation order: fees → interest → principal (standard private-lending waterfall)
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AllocationInput {
  paymentAmount: number;
  outstandingFees: number;
  interestDue: number;
  principalDue: number;
}

export interface AllocationResult {
  allocatedFees: number;
  allocatedInterest: number;
  allocatedPrincipal: number;
  unallocated: number;
}

export interface NsfFeeResult {
  feeAmount: number;
  capped: boolean;
}

export interface WebhookClassification {
  newStatus: "succeeded" | "failed" | "processing" | "refunded" | "cancelled" | null;
  isNsf: boolean;
  failureReason: string | null;
}

// ─── Payment Allocation ───────────────────────────────────────────────────────

/**
 * Allocate a payment amount across fees → interest → principal.
 * All arithmetic is rounded to 2 decimal places to avoid floating-point drift.
 */
export function allocateAchPayment(input: AllocationInput): AllocationResult {
  let remaining = input.paymentAmount;

  const allocatedFees = round2(Math.min(remaining, input.outstandingFees));
  remaining = round2(remaining - allocatedFees);

  const allocatedInterest = round2(Math.min(remaining, input.interestDue));
  remaining = round2(remaining - allocatedInterest);

  const allocatedPrincipal = round2(Math.min(remaining, input.principalDue));
  remaining = round2(remaining - allocatedPrincipal);

  return {
    allocatedFees,
    allocatedInterest,
    allocatedPrincipal,
    unallocated: remaining,
  };
}

// ─── Stripe Webhook Classification ───────────────────────────────────────────

const NSF_FAILURE_CODES = new Set([
  "insufficient_funds",
  "account_closed",
  "no_account",
  "account_frozen",
]);

/**
 * Map a Stripe event type + failure code to an internal ACH payment status.
 * Returns null newStatus for events we intentionally ignore.
 */
export function classifyStripeWebhookEvent(
  eventType: string,
  failureCode?: string
): WebhookClassification {
  switch (eventType) {
    case "payment_intent.succeeded":
      return { newStatus: "succeeded", isNsf: false, failureReason: null };

    case "payment_intent.payment_failed":
      return {
        newStatus: "failed",
        isNsf: NSF_FAILURE_CODES.has(failureCode ?? ""),
        failureReason: failureCode ?? "payment_failed",
      };

    case "payment_intent.processing":
      return { newStatus: "processing", isNsf: false, failureReason: null };

    case "charge.refunded":
      return { newStatus: "refunded", isNsf: false, failureReason: null };

    case "payment_intent.canceled":
      return { newStatus: "cancelled", isNsf: false, failureReason: null };

    default:
      return { newStatus: null, isNsf: false, failureReason: null };
  }
}

// ─── NSF Fee Assessment ───────────────────────────────────────────────────────

/**
 * Calculate the NSF fee to assess, respecting the annual cap.
 */
export function calculateNsfFee(params: {
  configuredFeeAmount: number;
  nsfCountThisYear: number;
  maxNsfFeesPerYear: number;
}): NsfFeeResult {
  if (params.nsfCountThisYear >= params.maxNsfFeesPerYear) {
    return { feeAmount: 0, capped: true };
  }
  return { feeAmount: params.configuredFeeAmount, capped: false };
}

// ─── AutoPay Eligibility ──────────────────────────────────────────────────────

/**
 * Determine if an ACH mandate can be used to initiate a payment right now.
 */
export function isMandateEligibleForPayment(mandate: {
  status: string;
  stripeCustomerId: string | null;
  stripePaymentMethodId: string | null;
}): boolean {
  return (
    (mandate.status === "active" || mandate.status === "verified") &&
    mandate.stripeCustomerId !== null &&
    mandate.stripePaymentMethodId !== null
  );
}

/**
 * Filter a list of loans to those eligible for AutoPay today.
 */
export function getLoansEligibleForAutoPayToday(
  loans: Array<{
    id: number;
    autoPayEnabled: boolean;
    nextPaymentDate: Date | null;
    status: string;
  }>,
  today: Date
): number[] {
  return loans
    .filter(
      (l) =>
        l.autoPayEnabled &&
        l.status === "active" &&
        l.nextPaymentDate !== null &&
        l.nextPaymentDate <= today
    )
    .map((l) => l.id);
}

// ─── Retry Scheduling ─────────────────────────────────────────────────────────

const RETRY_OFFSETS_DAYS = [3, 7, 14];

/**
 * Calculate the date for the Nth retry attempt (1-based).
 * Strategy: +3d → +7d → +14d (then stays at +14d for any further retries).
 */
export function calculateRetryDate(originalDate: Date, retryNumber: number): Date {
  const offset = RETRY_OFFSETS_DAYS[retryNumber - 1] ?? 14;
  const result = new Date(originalDate);
  result.setDate(result.getDate() + offset);
  return result;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
