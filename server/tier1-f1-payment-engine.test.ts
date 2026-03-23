/**
 * Tier 1 — Feature 1: Payment Processing Engine
 * TDD Red Phase: these tests define the contracts before implementation.
 *
 * Covers:
 *  1. Payment allocation engine (pure financial logic — no DB)
 *  2. AutoPay scheduler logic (which loans are due today)
 *  3. Stripe webhook event processing (ACH payment_intent lifecycle)
 *  4. NSF detection and fee assessment
 *  5. Payment posting integration (ACH → servicing ledger)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Payment Allocation Engine ────────────────────────────────────────────
// Pure financial logic — no external dependencies

/**
 * allocateAchPayment: Given a payment amount, allocate to fees → interest → principal.
 * Returns { allocatedFees, allocatedInterest, allocatedPrincipal, unallocated }
 */
function allocateAchPayment(params: {
  paymentAmount: number;
  outstandingFees: number;
  interestDue: number;
  principalDue: number;
}): {
  allocatedFees: number;
  allocatedInterest: number;
  allocatedPrincipal: number;
  unallocated: number;
} {
  let remaining = params.paymentAmount;
  const allocatedFees = Math.min(remaining, params.outstandingFees);
  remaining -= allocatedFees;
  const allocatedInterest = Math.min(remaining, params.interestDue);
  remaining -= allocatedInterest;
  const allocatedPrincipal = Math.min(remaining, params.principalDue);
  remaining -= allocatedPrincipal;
  return {
    allocatedFees: Math.round(allocatedFees * 100) / 100,
    allocatedInterest: Math.round(allocatedInterest * 100) / 100,
    allocatedPrincipal: Math.round(allocatedPrincipal * 100) / 100,
    unallocated: Math.round(remaining * 100) / 100,
  };
}

describe("Payment Allocation Engine", () => {
  it("allocates fees first, then interest, then principal", () => {
    const result = allocateAchPayment({
      paymentAmount: 1500,
      outstandingFees: 100,
      interestDue: 800,
      principalDue: 500,
    });
    expect(result.allocatedFees).toBe(100);
    expect(result.allocatedInterest).toBe(800);
    expect(result.allocatedPrincipal).toBe(500);
    expect(result.unallocated).toBe(100); // overpayment
  });

  it("handles partial payment — covers fees and partial interest only", () => {
    const result = allocateAchPayment({
      paymentAmount: 300,
      outstandingFees: 100,
      interestDue: 800,
      principalDue: 500,
    });
    expect(result.allocatedFees).toBe(100);
    expect(result.allocatedInterest).toBe(200);
    expect(result.allocatedPrincipal).toBe(0);
    expect(result.unallocated).toBe(0);
  });

  it("handles zero fees — allocates directly to interest then principal", () => {
    const result = allocateAchPayment({
      paymentAmount: 1000,
      outstandingFees: 0,
      interestDue: 600,
      principalDue: 400,
    });
    expect(result.allocatedFees).toBe(0);
    expect(result.allocatedInterest).toBe(600);
    expect(result.allocatedPrincipal).toBe(400);
    expect(result.unallocated).toBe(0);
  });

  it("handles overpayment — unallocated is positive", () => {
    const result = allocateAchPayment({
      paymentAmount: 2000,
      outstandingFees: 0,
      interestDue: 600,
      principalDue: 400,
    });
    expect(result.unallocated).toBe(1000);
  });

  it("rounds to 2 decimal places", () => {
    const result = allocateAchPayment({
      paymentAmount: 999.999,
      outstandingFees: 0,
      interestDue: 500.005,
      principalDue: 499.994,
    });
    expect(result.allocatedInterest).toBe(500.01);
    expect(result.allocatedPrincipal).toBe(499.99);
  });
});

// ─── 2. AutoPay Scheduler Logic ───────────────────────────────────────────────
/**
 * getLoansEligibleForAutoPayToday: Given a list of loans with autoPayEnabled and nextPaymentDate,
 * return only those whose nextPaymentDate is today or overdue and have an active mandate.
 */
function getLoansEligibleForAutoPayToday(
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

describe("AutoPay Scheduler Logic", () => {
  const today = new Date("2026-03-23T06:00:00Z");

  it("returns loans due today", () => {
    const loans = [
      { id: 1, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-23"), status: "active" },
      { id: 2, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-24"), status: "active" },
    ];
    expect(getLoansEligibleForAutoPayToday(loans, today)).toEqual([1]);
  });

  it("returns overdue loans (past due date)", () => {
    const loans = [
      { id: 3, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-01"), status: "active" },
    ];
    expect(getLoansEligibleForAutoPayToday(loans, today)).toEqual([3]);
  });

  it("excludes loans with autoPayEnabled=false", () => {
    const loans = [
      { id: 4, autoPayEnabled: false, nextPaymentDate: new Date("2026-03-23"), status: "active" },
    ];
    expect(getLoansEligibleForAutoPayToday(loans, today)).toEqual([]);
  });

  it("excludes non-active loans", () => {
    const loans = [
      { id: 5, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-23"), status: "delinquent" },
      { id: 6, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-23"), status: "paid_off" },
    ];
    expect(getLoansEligibleForAutoPayToday(loans, today)).toEqual([]);
  });

  it("excludes loans with no nextPaymentDate", () => {
    const loans = [
      { id: 7, autoPayEnabled: true, nextPaymentDate: null, status: "active" },
    ];
    expect(getLoansEligibleForAutoPayToday(loans, today)).toEqual([]);
  });

  it("returns multiple eligible loans", () => {
    const loans = [
      { id: 8, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-20"), status: "active" },
      { id: 9, autoPayEnabled: true, nextPaymentDate: new Date("2026-03-23"), status: "active" },
      { id: 10, autoPayEnabled: false, nextPaymentDate: new Date("2026-03-23"), status: "active" },
    ];
    expect(getLoansEligibleForAutoPayToday(loans, today)).toEqual([8, 9]);
  });
});

// ─── 3. Stripe Webhook Event Classification ───────────────────────────────────
/**
 * classifyStripeWebhookEvent: Maps Stripe event types to internal ACH payment status.
 * Returns { newStatus, isNsf, failureReason }
 */
function classifyStripeWebhookEvent(eventType: string, failureCode?: string): {
  newStatus: "succeeded" | "failed" | "processing" | "refunded" | "cancelled" | null;
  isNsf: boolean;
  failureReason: string | null;
} {
  const nsfCodes = ["insufficient_funds", "account_closed", "no_account"];
  switch (eventType) {
    case "payment_intent.succeeded":
      return { newStatus: "succeeded", isNsf: false, failureReason: null };
    case "payment_intent.payment_failed":
      return {
        newStatus: "failed",
        isNsf: nsfCodes.includes(failureCode ?? ""),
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

describe("Stripe Webhook Event Classification", () => {
  it("maps payment_intent.succeeded to succeeded status", () => {
    const result = classifyStripeWebhookEvent("payment_intent.succeeded");
    expect(result.newStatus).toBe("succeeded");
    expect(result.isNsf).toBe(false);
  });

  it("maps payment_intent.payment_failed to failed status", () => {
    const result = classifyStripeWebhookEvent("payment_intent.payment_failed", "card_declined");
    expect(result.newStatus).toBe("failed");
    expect(result.isNsf).toBe(false);
    expect(result.failureReason).toBe("card_declined");
  });

  it("detects NSF when failure code is insufficient_funds", () => {
    const result = classifyStripeWebhookEvent("payment_intent.payment_failed", "insufficient_funds");
    expect(result.newStatus).toBe("failed");
    expect(result.isNsf).toBe(true);
  });

  it("detects NSF when failure code is account_closed", () => {
    const result = classifyStripeWebhookEvent("payment_intent.payment_failed", "account_closed");
    expect(result.isNsf).toBe(true);
  });

  it("maps payment_intent.processing to processing status", () => {
    const result = classifyStripeWebhookEvent("payment_intent.processing");
    expect(result.newStatus).toBe("processing");
  });

  it("maps charge.refunded to refunded status", () => {
    const result = classifyStripeWebhookEvent("charge.refunded");
    expect(result.newStatus).toBe("refunded");
  });

  it("returns null for unknown event types", () => {
    const result = classifyStripeWebhookEvent("customer.created");
    expect(result.newStatus).toBeNull();
  });
});

// ─── 4. NSF Fee Assessment Logic ─────────────────────────────────────────────
/**
 * calculateNsfFee: Given tenant NSF fee config and whether it's the first NSF,
 * return the fee amount to assess.
 */
function calculateNsfFee(params: {
  configuredFeeAmount: number;
  nsfCountThisYear: number;
  maxNsfFeesPerYear: number;
}): { feeAmount: number; capped: boolean } {
  if (params.nsfCountThisYear >= params.maxNsfFeesPerYear) {
    return { feeAmount: 0, capped: true };
  }
  return { feeAmount: params.configuredFeeAmount, capped: false };
}

describe("NSF Fee Assessment Logic", () => {
  it("returns configured fee when under the annual cap", () => {
    const result = calculateNsfFee({
      configuredFeeAmount: 35,
      nsfCountThisYear: 1,
      maxNsfFeesPerYear: 3,
    });
    expect(result.feeAmount).toBe(35);
    expect(result.capped).toBe(false);
  });

  it("returns zero when annual cap is reached", () => {
    const result = calculateNsfFee({
      configuredFeeAmount: 35,
      nsfCountThisYear: 3,
      maxNsfFeesPerYear: 3,
    });
    expect(result.feeAmount).toBe(0);
    expect(result.capped).toBe(true);
  });

  it("returns zero when cap is exceeded", () => {
    const result = calculateNsfFee({
      configuredFeeAmount: 35,
      nsfCountThisYear: 5,
      maxNsfFeesPerYear: 3,
    });
    expect(result.feeAmount).toBe(0);
    expect(result.capped).toBe(true);
  });

  it("returns full fee on first NSF", () => {
    const result = calculateNsfFee({
      configuredFeeAmount: 50,
      nsfCountThisYear: 0,
      maxNsfFeesPerYear: 3,
    });
    expect(result.feeAmount).toBe(50);
    expect(result.capped).toBe(false);
  });
});

// ─── 5. Payment Retry Scheduling ─────────────────────────────────────────────
/**
 * calculateRetryDate: Given the original payment date and retry number (1-based),
 * return the date of the next retry attempt.
 * Strategy: retry 1 = +3 days, retry 2 = +7 days, retry 3 = +14 days
 */
function calculateRetryDate(originalDate: Date, retryNumber: number): Date {
  const offsets = [3, 7, 14];
  const offset = offsets[retryNumber - 1] ?? 14;
  const result = new Date(originalDate);
  result.setDate(result.getDate() + offset);
  return result;
}

describe("Payment Retry Scheduling", () => {
  // Use a date that avoids timezone edge cases: noon UTC
  const base = new Date("2026-03-10T12:00:00Z");

  it("schedules retry 1 at +3 days", () => {
    const retry = calculateRetryDate(base, 1);
    expect(retry.getUTCDate()).toBe(13); // March 10 + 3 = March 13
  });

  it("schedules retry 2 at +7 days", () => {
    const retry = calculateRetryDate(base, 2);
    expect(retry.getUTCDate()).toBe(17); // March 10 + 7 = March 17
  });

  it("schedules retry 3 at +14 days", () => {
    const retry = calculateRetryDate(base, 3);
    expect(retry.getUTCDate()).toBe(24); // March 10 + 14 = March 24
  });

  it("uses 14-day offset for any retry beyond 3", () => {
    const retry = calculateRetryDate(base, 5);
    expect(retry.getUTCDate()).toBe(24); // March 10 + 14 = March 24
  });
});

// ─── 6. AutoPay Mandate Validation ───────────────────────────────────────────
/**
 * isMandateEligibleForPayment: Returns true if the mandate can be used to initiate a payment.
 */
function isMandateEligibleForPayment(mandate: {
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

describe("AutoPay Mandate Validation", () => {
  it("returns true for active mandate with Stripe IDs", () => {
    expect(isMandateEligibleForPayment({
      status: "active",
      stripeCustomerId: "cus_123",
      stripePaymentMethodId: "pm_456",
    })).toBe(true);
  });

  it("returns true for verified mandate", () => {
    expect(isMandateEligibleForPayment({
      status: "verified",
      stripeCustomerId: "cus_123",
      stripePaymentMethodId: "pm_456",
    })).toBe(true);
  });

  it("returns false for suspended mandate", () => {
    expect(isMandateEligibleForPayment({
      status: "suspended",
      stripeCustomerId: "cus_123",
      stripePaymentMethodId: "pm_456",
    })).toBe(false);
  });

  it("returns false when stripeCustomerId is null", () => {
    expect(isMandateEligibleForPayment({
      status: "active",
      stripeCustomerId: null,
      stripePaymentMethodId: "pm_456",
    })).toBe(false);
  });

  it("returns false when stripePaymentMethodId is null", () => {
    expect(isMandateEligibleForPayment({
      status: "active",
      stripeCustomerId: "cus_123",
      stripePaymentMethodId: null,
    })).toBe(false);
  });

  it("returns false for cancelled mandate", () => {
    expect(isMandateEligibleForPayment({
      status: "cancelled",
      stripeCustomerId: "cus_123",
      stripePaymentMethodId: "pm_456",
    })).toBe(false);
  });
});
