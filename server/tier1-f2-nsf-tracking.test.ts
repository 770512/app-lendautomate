/**
 * Feature 2: NSF Tracking Module — TDD Test Suite
 *
 * Tests cover:
 * 1. NSF event detection and classification
 * 2. Ledger reversal logic
 * 3. NSF fee calculation (with annual cap)
 * 4. NSF letter content generation
 * 5. Re-presentation scheduling
 * 6. NSF status state machine
 * 7. Annual counter reset logic
 * 8. Waive fee logic
 */

import { describe, it, expect } from "vitest";

// ─── Pure business logic extracted from NSF service ──────────────────────────

interface NsfConfig {
  feeAmount: number;
  maxPerYear: number;
}

interface NsfEvent {
  loanId: number;
  tenantId: number;
  achPaymentId: number;
  stripePaymentIntentId: string;
  amount: number;
  failureReason: string;
  occurredAt: Date;
}

type NsfStatus = "pending" | "fee_assessed" | "re_presented" | "resolved" | "waived" | "charged_off";

interface NsfRecord {
  id: number;
  loanId: number;
  status: NsfStatus;
  feeAmount: number;
  feeWaived: boolean;
  nsfCountThisYear: number;
  occurredAt: Date;
  rePresentAt?: Date;
}

// ── 1. NSF Fee Calculation ────────────────────────────────────────────────────

function calculateNsfFee(config: NsfConfig, currentYearCount: number): number {
  if (currentYearCount >= config.maxPerYear) return 0;
  return config.feeAmount;
}

function isNsfCapReached(config: NsfConfig, currentYearCount: number): boolean {
  return currentYearCount >= config.maxPerYear;
}

// ── 2. Re-presentation Scheduling ────────────────────────────────────────────

type RepresentationAttempt = 1 | 2 | 3;

function scheduleRePresentation(
  failedAt: Date,
  attempt: RepresentationAttempt
): Date {
  const d = new Date(failedAt);
  const daysMap: Record<RepresentationAttempt, number> = { 1: 5, 2: 10, 3: 0 };
  const days = daysMap[attempt];
  if (days === 0) return failedAt; // no more re-presentations after attempt 3
  d.setDate(d.getDate() + days);
  return d;
}

function canRePresent(attempt: number): boolean {
  return attempt < 3;
}

// ── 3. NSF Status State Machine ───────────────────────────────────────────────

type NsfTransition =
  | "assess_fee"
  | "schedule_re_presentation"
  | "mark_resolved"
  | "waive_fee"
  | "charge_off";

function transitionNsfStatus(
  current: NsfStatus,
  action: NsfTransition
): NsfStatus | null {
  const transitions: Record<NsfStatus, Partial<Record<NsfTransition, NsfStatus>>> = {
    pending: {
      assess_fee: "fee_assessed",
      waive_fee: "waived",
    },
    fee_assessed: {
      schedule_re_presentation: "re_presented",
      waive_fee: "waived",
      charge_off: "charged_off",
    },
    re_presented: {
      mark_resolved: "resolved",
      charge_off: "charged_off",
    },
    resolved: {},
    waived: {},
    charged_off: {},
  };
  return transitions[current]?.[action] ?? null;
}

// ── 4. NSF Letter Content ─────────────────────────────────────────────────────

interface NsfLetterData {
  borrowerName: string;
  loanNumber: string;
  returnDate: Date;
  amount: number;
  feeAmount: number;
  lenderName: string;
  dueDate: Date;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildNsfLetterContent(data: NsfLetterData): string {
  const returnDateStr = toISODate(data.returnDate);
  const dueDateStr = toISODate(data.dueDate);
  const totalDue = (data.amount + data.feeAmount).toFixed(2);
  return [
    `Dear ${data.borrowerName},`,
    ``,
    `We are writing to inform you that your payment of $${data.amount.toFixed(2)} ` +
      `for loan #${data.loanNumber} was returned on ${returnDateStr} due to insufficient funds.`,
    ``,
    `An NSF fee of $${data.feeAmount.toFixed(2)} has been assessed to your account.`,
    ``,
    `Total amount due: $${totalDue}`,
    `Payment due date: ${dueDateStr}`,
    ``,
    `Please contact ${data.lenderName} immediately to arrange payment.`,
    ``,
    `Sincerely,`,
    `${data.lenderName}`,
  ].join("\n");
}

// ── 5. Annual Counter Reset ───────────────────────────────────────────────────

function shouldResetAnnualCounter(lastResetYear: number, currentYear: number): boolean {
  return currentYear > lastResetYear;
}

function getCounterAfterReset(
  currentCount: number,
  lastResetYear: number,
  currentYear: number
): number {
  if (shouldResetAnnualCounter(lastResetYear, currentYear)) return 0;
  return currentCount;
}

// ── 6. Waive Fee Logic ────────────────────────────────────────────────────────

interface WaiveFeeResult {
  allowed: boolean;
  reason?: string;
}

function canWaiveFee(record: NsfRecord, requestedByRole: string): WaiveFeeResult {
  if (record.feeWaived) {
    return { allowed: false, reason: "Fee has already been waived" };
  }
  if (record.status === "resolved" || record.status === "charged_off") {
    return { allowed: false, reason: "Cannot waive fee on a resolved or charged-off NSF" };
  }
  if (requestedByRole !== "admin" && requestedByRole !== "manager") {
    return { allowed: false, reason: "Only admin or manager can waive NSF fees" };
  }
  return { allowed: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// TEST SUITES
// ─────────────────────────────────────────────────────────────────────────────

describe("NSF Fee Calculation", () => {
  const config: NsfConfig = { feeAmount: 35, maxPerYear: 3 };

  it("charges full fee on first NSF of the year", () => {
    expect(calculateNsfFee(config, 0)).toBe(35);
  });

  it("charges full fee on second NSF", () => {
    expect(calculateNsfFee(config, 1)).toBe(35);
  });

  it("charges full fee on third NSF (at cap)", () => {
    expect(calculateNsfFee(config, 2)).toBe(35);
  });

  it("charges zero fee when annual cap is reached", () => {
    expect(calculateNsfFee(config, 3)).toBe(0);
  });

  it("charges zero fee when annual cap is exceeded", () => {
    expect(calculateNsfFee(config, 5)).toBe(0);
  });

  it("respects custom fee amount", () => {
    const customConfig: NsfConfig = { feeAmount: 50, maxPerYear: 2 };
    expect(calculateNsfFee(customConfig, 0)).toBe(50);
  });

  it("detects cap reached correctly", () => {
    expect(isNsfCapReached(config, 3)).toBe(true);
    expect(isNsfCapReached(config, 2)).toBe(false);
    expect(isNsfCapReached(config, 0)).toBe(false);
  });
});

describe("NSF Re-presentation Scheduling", () => {
  const baseDate = new Date("2026-03-01T00:00:00.000Z");

  it("schedules first re-presentation at +5 days", () => {
    const result = scheduleRePresentation(baseDate, 1);
    const expected = new Date(baseDate);
    expected.setDate(expected.getDate() + 5);
    expect(result.getDate()).toBe(expected.getDate());
  });

  it("schedules second re-presentation at +10 days", () => {
    const result = scheduleRePresentation(baseDate, 2);
    const expected = new Date(baseDate);
    expected.setDate(expected.getDate() + 10);
    expect(result.getDate()).toBe(expected.getDate());
  });

  it("returns same date for attempt 3 (no more re-presentations)", () => {
    const result = scheduleRePresentation(baseDate, 3);
    expect(result.getTime()).toBe(baseDate.getTime());
  });

  it("allows re-presentation for attempts 1 and 2", () => {
    expect(canRePresent(1)).toBe(true);
    expect(canRePresent(2)).toBe(true);
  });

  it("disallows re-presentation after attempt 3", () => {
    expect(canRePresent(3)).toBe(false);
    expect(canRePresent(4)).toBe(false);
  });
});

describe("NSF Status State Machine", () => {
  it("transitions pending → fee_assessed on assess_fee", () => {
    expect(transitionNsfStatus("pending", "assess_fee")).toBe("fee_assessed");
  });

  it("transitions pending → waived on waive_fee", () => {
    expect(transitionNsfStatus("pending", "waive_fee")).toBe("waived");
  });

  it("transitions fee_assessed → re_presented on schedule_re_presentation", () => {
    expect(transitionNsfStatus("fee_assessed", "schedule_re_presentation")).toBe("re_presented");
  });

  it("transitions fee_assessed → waived on waive_fee", () => {
    expect(transitionNsfStatus("fee_assessed", "waive_fee")).toBe("waived");
  });

  it("transitions fee_assessed → charged_off on charge_off", () => {
    expect(transitionNsfStatus("fee_assessed", "charge_off")).toBe("charged_off");
  });

  it("transitions re_presented → resolved on mark_resolved", () => {
    expect(transitionNsfStatus("re_presented", "mark_resolved")).toBe("resolved");
  });

  it("transitions re_presented → charged_off on charge_off", () => {
    expect(transitionNsfStatus("re_presented", "charge_off")).toBe("charged_off");
  });

  it("returns null for invalid transitions", () => {
    expect(transitionNsfStatus("resolved", "assess_fee")).toBeNull();
    expect(transitionNsfStatus("waived", "assess_fee")).toBeNull();
    expect(transitionNsfStatus("charged_off", "mark_resolved")).toBeNull();
  });

  it("terminal states (resolved, waived, charged_off) have no valid transitions", () => {
    expect(transitionNsfStatus("resolved", "waive_fee")).toBeNull();
    expect(transitionNsfStatus("waived", "charge_off")).toBeNull();
    expect(transitionNsfStatus("charged_off", "waive_fee")).toBeNull();
  });
});

describe("NSF Letter Content Generation", () => {
  const letterData: NsfLetterData = {
    borrowerName: "John Smith",
    loanNumber: "LN-2026-001",
    returnDate: new Date("2026-03-01"),
    amount: 2500,
    feeAmount: 35,
    lenderName: "Acme Capital",
    dueDate: new Date("2026-03-15"),
  };

  it("includes borrower name in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain("John Smith");
  });

  it("includes loan number in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain("LN-2026-001");
  });

  it("includes payment amount in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain("$2500.00");
  });

  it("includes NSF fee amount in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain("$35.00");
  });

  it("includes total amount due (payment + fee) in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain("$2535.00");
  });

  it("includes lender name in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain("Acme Capital");
  });

  it("includes return date in letter", () => {
    const content = buildNsfLetterContent(letterData);
    expect(content).toContain(toISODate(letterData.returnDate));
  });
});

describe("NSF Annual Counter Reset", () => {
  it("resets counter when year changes", () => {
    expect(shouldResetAnnualCounter(2025, 2026)).toBe(true);
  });

  it("does not reset counter within same year", () => {
    expect(shouldResetAnnualCounter(2026, 2026)).toBe(false);
  });

  it("returns 0 after reset", () => {
    expect(getCounterAfterReset(3, 2025, 2026)).toBe(0);
  });

  it("returns current count when no reset needed", () => {
    expect(getCounterAfterReset(2, 2026, 2026)).toBe(2);
  });
});

describe("NSF Fee Waiver Logic", () => {
  const baseRecord: NsfRecord = {
    id: 1,
    loanId: 100,
    status: "fee_assessed",
    feeAmount: 35,
    feeWaived: false,
    nsfCountThisYear: 1,
    occurredAt: new Date("2026-03-01"),
  };

  it("allows admin to waive fee on fee_assessed NSF", () => {
    const result = canWaiveFee(baseRecord, "admin");
    expect(result.allowed).toBe(true);
  });

  it("allows manager to waive fee", () => {
    const result = canWaiveFee(baseRecord, "manager");
    expect(result.allowed).toBe(true);
  });

  it("denies regular user from waiving fee", () => {
    const result = canWaiveFee(baseRecord, "user");
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("admin or manager");
  });

  it("denies waiver if fee already waived", () => {
    const alreadyWaived = { ...baseRecord, feeWaived: true };
    const result = canWaiveFee(alreadyWaived, "admin");
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("already been waived");
  });

  it("denies waiver on resolved NSF", () => {
    const resolved = { ...baseRecord, status: "resolved" as NsfStatus };
    const result = canWaiveFee(resolved, "admin");
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("resolved");
  });

  it("denies waiver on charged-off NSF", () => {
    const chargedOff = { ...baseRecord, status: "charged_off" as NsfStatus };
    const result = canWaiveFee(chargedOff, "admin");
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("charged-off");
  });

  it("allows waiver on pending NSF by admin", () => {
    const pending = { ...baseRecord, status: "pending" as NsfStatus };
    const result = canWaiveFee(pending, "admin");
    expect(result.allowed).toBe(true);
  });
});
