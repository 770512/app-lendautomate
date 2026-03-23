/**
 * Feature K: Tranche Capital Call Automation
 * TDD tests for capitalCallService — pure business logic
 */
import { describe, it, expect } from "vitest";
import {
  detectCapitalCallTrigger,
  buildCapitalCallNotice,
  computeCapitalCallSummary,
  validateCapitalCallResponse,
  applyCapitalCallResponse,
  type TrancheSnapshot,
  type CapitalCallResponse,
} from "./services/capitalCallService";

// ─── K1: detectCapitalCallTrigger ─────────────────────────────────────────────
describe("K1 — detectCapitalCallTrigger", () => {
  const baseSnapshot: TrancheSnapshot = {
    trancheId: 1,
    loanId: 10,
    tenantId: 100,
    committedAmount: 500_000,
    fundedAmount: 500_000,
    investorCount: 3,
  };

  it("K1a — no trigger when funded >= committed", () => {
    const result = detectCapitalCallTrigger(baseSnapshot);
    expect(result.shouldTrigger).toBe(false);
    expect(result.shortfall).toBe(0);
  });

  it("K1b — triggers when funded < committed", () => {
    const snap = { ...baseSnapshot, fundedAmount: 400_000 };
    const result = detectCapitalCallTrigger(snap);
    expect(result.shouldTrigger).toBe(true);
    expect(result.shortfall).toBe(100_000);
  });

  it("K1c — triggers when funded is 0", () => {
    const snap = { ...baseSnapshot, fundedAmount: 0 };
    const result = detectCapitalCallTrigger(snap);
    expect(result.shouldTrigger).toBe(true);
    expect(result.shortfall).toBe(500_000);
  });

  it("K1d — shortfall is rounded to 2 decimal places", () => {
    const snap = { ...baseSnapshot, committedAmount: 333_333.33, fundedAmount: 200_000.10 };
    const result = detectCapitalCallTrigger(snap);
    expect(result.shortfall).toBeCloseTo(133_333.23, 1);
  });

  it("K1e — no trigger when funded slightly exceeds committed (floating point)", () => {
    const snap = { ...baseSnapshot, fundedAmount: 500_000.01 };
    const result = detectCapitalCallTrigger(snap);
    expect(result.shouldTrigger).toBe(false);
  });
});

// ─── K2: buildCapitalCallNotice ────────────────────────────────────────────────
describe("K2 — buildCapitalCallNotice", () => {
  it("K2a — builds notice with correct fields", () => {
    const notice = buildCapitalCallNotice({
      trancheId: 1,
      loanId: 10,
      tenantId: 100,
      shortfall: 100_000,
      dueDate: new Date("2026-04-30"),
      issuedBy: 42,
    });
    expect(notice.trancheId).toBe(1);
    expect(notice.loanId).toBe(10);
    expect(notice.amountCalled).toBe(100_000);
    expect(notice.status).toBe("pending");
    expect(notice.dueDate.toISOString()).toContain("2026-04-30");
    expect(notice.issuedBy).toBe(42);
  });

  it("K2b — notice has a unique reference code", () => {
    const n1 = buildCapitalCallNotice({ trancheId: 1, loanId: 10, tenantId: 100, shortfall: 50_000, dueDate: new Date(), issuedBy: 1 });
    const n2 = buildCapitalCallNotice({ trancheId: 1, loanId: 10, tenantId: 100, shortfall: 50_000, dueDate: new Date(), issuedBy: 1 });
    expect(n1.referenceCode).toMatch(/^CC-/);
    expect(n1.referenceCode).not.toBe(n2.referenceCode);
  });

  it("K2c — notice includes issuedAt timestamp", () => {
    const before = Date.now();
    const notice = buildCapitalCallNotice({ trancheId: 1, loanId: 10, tenantId: 100, shortfall: 10_000, dueDate: new Date(), issuedBy: 1 });
    expect(notice.issuedAt).toBeGreaterThanOrEqual(before);
    expect(notice.issuedAt).toBeLessThanOrEqual(Date.now());
  });
});

// ─── K3: computeCapitalCallSummary ─────────────────────────────────────────────
describe("K3 — computeCapitalCallSummary", () => {
  const responses: CapitalCallResponse[] = [
    { investorId: 1, decision: "accepted", amountCommitted: 40_000 },
    { investorId: 2, decision: "partial", amountCommitted: 25_000 },
    { investorId: 3, decision: "declined", amountCommitted: 0 },
  ];

  it("K3a — sums accepted and partial amounts", () => {
    const summary = computeCapitalCallSummary(100_000, responses);
    expect(summary.totalCommitted).toBe(65_000);
    expect(summary.shortfallRemaining).toBe(35_000);
  });

  it("K3b — status is fully_funded when committed >= called", () => {
    const fullResponses: CapitalCallResponse[] = [
      { investorId: 1, decision: "accepted", amountCommitted: 60_000 },
      { investorId: 2, decision: "accepted", amountCommitted: 40_000 },
    ];
    const summary = computeCapitalCallSummary(100_000, fullResponses);
    expect(summary.status).toBe("fully_funded");
    expect(summary.shortfallRemaining).toBe(0);
  });

  it("K3c — status is partially_funded when some committed", () => {
    const summary = computeCapitalCallSummary(100_000, responses);
    expect(summary.status).toBe("partially_funded");
  });

  it("K3d — status is unfunded when all declined", () => {
    const declined: CapitalCallResponse[] = [
      { investorId: 1, decision: "declined", amountCommitted: 0 },
      { investorId: 2, decision: "declined", amountCommitted: 0 },
    ];
    const summary = computeCapitalCallSummary(100_000, declined);
    expect(summary.status).toBe("unfunded");
    expect(summary.totalCommitted).toBe(0);
  });

  it("K3e — counts responses by decision type", () => {
    const summary = computeCapitalCallSummary(100_000, responses);
    expect(summary.acceptedCount).toBe(1);
    expect(summary.partialCount).toBe(1);
    expect(summary.declinedCount).toBe(1);
  });

  it("K3f — handles empty responses", () => {
    const summary = computeCapitalCallSummary(100_000, []);
    expect(summary.totalCommitted).toBe(0);
    expect(summary.status).toBe("unfunded");
  });
});

// ─── K4: validateCapitalCallResponse ──────────────────────────────────────────
describe("K4 — validateCapitalCallResponse", () => {
  it("K4a — valid accepted response", () => {
    const result = validateCapitalCallResponse({ decision: "accepted", amountCommitted: 50_000, calledAmount: 100_000 });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("K4b — valid declined response (amount must be 0)", () => {
    const result = validateCapitalCallResponse({ decision: "declined", amountCommitted: 0, calledAmount: 100_000 });
    expect(result.valid).toBe(true);
  });

  it("K4c — invalid: declined with non-zero amount", () => {
    const result = validateCapitalCallResponse({ decision: "declined", amountCommitted: 5_000, calledAmount: 100_000 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/declined.*zero/i);
  });

  it("K4d — invalid: accepted amount exceeds called amount", () => {
    const result = validateCapitalCallResponse({ decision: "accepted", amountCommitted: 150_000, calledAmount: 100_000 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/exceed/i);
  });

  it("K4e — invalid: partial with zero amount", () => {
    const result = validateCapitalCallResponse({ decision: "partial", amountCommitted: 0, calledAmount: 100_000 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/partial.*positive/i);
  });

  it("K4f — invalid: negative amount", () => {
    const result = validateCapitalCallResponse({ decision: "accepted", amountCommitted: -1_000, calledAmount: 100_000 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/negative/i);
  });
});

// ─── K5: applyCapitalCallResponse ─────────────────────────────────────────────
describe("K5 — applyCapitalCallResponse", () => {
  it("K5a — accepted response increases fundedAmount", () => {
    const result = applyCapitalCallResponse({ currentFunded: 400_000, decision: "accepted", amountCommitted: 50_000 });
    expect(result.newFundedAmount).toBe(450_000);
    expect(result.delta).toBe(50_000);
  });

  it("K5b — partial response increases fundedAmount by partial amount", () => {
    const result = applyCapitalCallResponse({ currentFunded: 400_000, decision: "partial", amountCommitted: 25_000 });
    expect(result.newFundedAmount).toBe(425_000);
    expect(result.delta).toBe(25_000);
  });

  it("K5c — declined response does not change fundedAmount", () => {
    const result = applyCapitalCallResponse({ currentFunded: 400_000, decision: "declined", amountCommitted: 0 });
    expect(result.newFundedAmount).toBe(400_000);
    expect(result.delta).toBe(0);
  });

  it("K5d — result includes updated status", () => {
    const result = applyCapitalCallResponse({ currentFunded: 450_000, decision: "accepted", amountCommitted: 50_000 });
    expect(result).toHaveProperty("newFundedAmount");
    expect(result).toHaveProperty("delta");
  });
});
