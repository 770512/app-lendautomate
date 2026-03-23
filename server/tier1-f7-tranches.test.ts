/**
 * Feature 7: A/B-Piece (Tranche) Loan Support — TDD Test Suite
 *
 * Tests cover:
 * A. Tranche structure validation
 * B. Waterfall payment distribution (senior first)
 * C. Interest calculation per tranche
 * D. Allocation percentage validation
 * E. LTV cap enforcement
 * F. Tranche summary (blended rate, total exposure)
 */

import { describe, it, expect } from "vitest";
import {
  validateTrancheStructure,
  distributePaymentWaterfall,
  calculateTrancheInterest,
  validateInvestorAllocations,
  checkLtvCap,
  summarizeTranches,
  type TrancheDef,
  type WaterfallResult,
} from "./services/trancheService";

// ─── A. Tranche Structure Validation ─────────────────────────────────────────

describe("A. Tranche Structure Validation", () => {
  it("A1: accepts valid A/B tranche structure", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 700000, interestRate: 8.0, paymentType: "interest_only" },
      { label: "B", priority: 2, principalAmount: 200000, interestRate: 12.0, paymentType: "interest_only" },
    ];
    const result = validateTrancheStructure(tranches);
    expect(result.valid).toBe(true);
  });

  it("A2: rejects duplicate priority values", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 700000, interestRate: 8.0, paymentType: "interest_only" },
      { label: "B", priority: 1, principalAmount: 200000, interestRate: 12.0, paymentType: "interest_only" },
    ];
    const result = validateTrancheStructure(tranches);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/duplicate.*priority/i);
  });

  it("A3: rejects zero or negative principal", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 0, interestRate: 8.0, paymentType: "interest_only" },
    ];
    const result = validateTrancheStructure(tranches);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/principal/i);
  });

  it("A4: rejects negative interest rate", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 500000, interestRate: -1.0, paymentType: "interest_only" },
    ];
    const result = validateTrancheStructure(tranches);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/interest rate/i);
  });

  it("A5: accepts A/B/C three-tranche structure", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 600000, interestRate: 7.5, paymentType: "interest_only" },
      { label: "B", priority: 2, principalAmount: 200000, interestRate: 11.0, paymentType: "interest_only" },
      { label: "C", priority: 3, principalAmount: 100000, interestRate: 15.0, paymentType: "interest_only" },
    ];
    const result = validateTrancheStructure(tranches);
    expect(result.valid).toBe(true);
  });
});

// ─── B. Waterfall Payment Distribution ───────────────────────────────────────

describe("B. Waterfall Payment Distribution", () => {
  const tranches: TrancheDef[] = [
    { label: "A", priority: 1, principalAmount: 700000, interestRate: 8.0, paymentType: "interest_only" },
    { label: "B", priority: 2, principalAmount: 200000, interestRate: 12.0, paymentType: "interest_only" },
  ];

  it("B1: A-piece gets paid first (senior priority)", () => {
    // Monthly interest (actual/365 * 30): A = 700000 * 8% / 365 * 30 = 4602.74, B = 200000 * 12% / 365 * 30 = 1972.60
    // Total needed = 6575.34; payment = 6575.34 (exact)
    const result = distributePaymentWaterfall(6575.34, tranches);
    expect(result.distributions[0].label).toBe("A");
    expect(result.distributions[0].amount).toBeCloseTo(4602.74, 1);
    expect(result.distributions[1].label).toBe("B");
    expect(result.distributions[1].amount).toBeCloseTo(1972.60, 1);
  });

  it("B2: partial payment covers A-piece first, B-piece gets remainder", () => {
    // Payment = 5000, A needs 4602.74, B gets 397.26
    const result = distributePaymentWaterfall(5000, tranches);
    expect(result.distributions[0].amount).toBeCloseTo(4602.74, 1);
    expect(result.distributions[1].amount).toBeCloseTo(397.26, 1);
    expect(result.shortfall).toBeGreaterThan(0);
  });

  it("B3: payment insufficient for A-piece — B-piece gets nothing", () => {
    // Payment = 3000, A needs 4666.67 — B gets 0
    const result = distributePaymentWaterfall(3000, tranches);
    expect(result.distributions[0].amount).toBeCloseTo(3000, 1);
    expect(result.distributions[1].amount).toBe(0);
    expect(result.shortfall).toBeGreaterThan(0);
  });

  it("B4: overpayment returns surplus", () => {
    const result = distributePaymentWaterfall(10000, tranches);
    expect(result.surplus).toBeGreaterThan(0);
    expect(result.shortfall).toBe(0);
  });

  it("B5: distributions sum equals payment amount (no surplus/shortfall case)", () => {
    const totalNeeded = 4602.74 + 1972.60;
    const result = distributePaymentWaterfall(totalNeeded, tranches);
    const totalDistributed = result.distributions.reduce((s, d) => s + d.amount, 0);
    expect(totalDistributed).toBeCloseTo(totalNeeded, 1);
  });
});

// ─── C. Interest Calculation per Tranche ─────────────────────────────────────

describe("C. Tranche Interest Calculation", () => {
  it("C1: monthly interest-only for A-piece at 8%", () => {
    const interest = calculateTrancheInterest({
      principalAmount: 700000,
      interestRate: 8.0,
      paymentType: "interest_only",
      periodDays: 30,
    });
    // 700000 * 8% / 365 * 30 = 4602.74
    expect(interest).toBeCloseTo(4602.74, 1);
  });

  it("C2: monthly interest-only for B-piece at 12%", () => {
    const interest = calculateTrancheInterest({
      principalAmount: 200000,
      interestRate: 12.0,
      paymentType: "interest_only",
      periodDays: 30,
    });
    // 200000 * 12% / 365 * 30 = 1972.60
    expect(interest).toBeCloseTo(1972.60, 1);
  });

  it("C3: daily accrual for 31-day month", () => {
    const interest = calculateTrancheInterest({
      principalAmount: 600000,
      interestRate: 9.0,
      paymentType: "interest_only",
      periodDays: 31,
    });
    // 600000 * 9% / 365 * 31 = 4586.30
    expect(interest).toBeCloseTo(4586.30, 0);
  });

  it("C4: zero interest for zero rate", () => {
    const interest = calculateTrancheInterest({
      principalAmount: 500000,
      interestRate: 0,
      paymentType: "interest_only",
      periodDays: 30,
    });
    expect(interest).toBe(0);
  });
});

// ─── D. Investor Allocation Validation ───────────────────────────────────────

describe("D. Investor Allocation Validation", () => {
  it("D1: valid allocations sum to 100%", () => {
    const allocations = [
      { investorName: "Investor A", allocationPct: 60 },
      { investorName: "Investor B", allocationPct: 40 },
    ];
    const result = validateInvestorAllocations(allocations, 1000000);
    expect(result.valid).toBe(true);
  });

  it("D2: rejects allocations that don't sum to 100%", () => {
    const allocations = [
      { investorName: "Investor A", allocationPct: 60 },
      { investorName: "Investor B", allocationPct: 30 },
    ];
    const result = validateInvestorAllocations(allocations, 1000000);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/100%/i);
  });

  it("D3: rejects zero allocation", () => {
    const allocations = [
      { investorName: "Investor A", allocationPct: 100 },
      { investorName: "Investor B", allocationPct: 0 },
    ];
    const result = validateInvestorAllocations(allocations, 1000000);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/zero/i);
  });

  it("D4: calculates allocation amounts from percentages", () => {
    const allocations = [
      { investorName: "Investor A", allocationPct: 70 },
      { investorName: "Investor B", allocationPct: 30 },
    ];
    const result = validateInvestorAllocations(allocations, 1000000);
    expect(result.valid).toBe(true);
    expect(result.amounts?.[0]).toBeCloseTo(700000, 0);
    expect(result.amounts?.[1]).toBeCloseTo(300000, 0);
  });
});

// ─── E. LTV Cap Enforcement ───────────────────────────────────────────────────

describe("E. LTV Cap Enforcement", () => {
  it("E1: A-piece within 65% LTV cap passes", () => {
    const result = checkLtvCap({
      principalAmount: 650000,
      propertyValue: 1000000,
      ltvCap: 65,
    });
    expect(result.passes).toBe(true);
    expect(result.actualLtv).toBeCloseTo(65, 1);
  });

  it("E2: A-piece exceeding 65% LTV cap fails", () => {
    const result = checkLtvCap({
      principalAmount: 700000,
      propertyValue: 1000000,
      ltvCap: 65,
    });
    expect(result.passes).toBe(false);
    expect(result.actualLtv).toBeCloseTo(70, 1);
  });

  it("E3: combined A+B within 80% LTV passes", () => {
    const result = checkLtvCap({
      principalAmount: 800000,
      propertyValue: 1000000,
      ltvCap: 80,
    });
    expect(result.passes).toBe(true);
  });

  it("E4: no LTV cap always passes", () => {
    const result = checkLtvCap({
      principalAmount: 900000,
      propertyValue: 1000000,
      ltvCap: null,
    });
    expect(result.passes).toBe(true);
  });
});

// ─── F. Tranche Summary ───────────────────────────────────────────────────────

describe("F. Tranche Summary", () => {
  it("F1: calculates total principal across all tranches", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 700000, interestRate: 8.0, paymentType: "interest_only" },
      { label: "B", priority: 2, principalAmount: 200000, interestRate: 12.0, paymentType: "interest_only" },
    ];
    const summary = summarizeTranches(tranches);
    expect(summary.totalPrincipal).toBe(900000);
  });

  it("F2: calculates blended interest rate (weighted average)", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 700000, interestRate: 8.0, paymentType: "interest_only" },
      { label: "B", priority: 2, principalAmount: 300000, interestRate: 12.0, paymentType: "interest_only" },
    ];
    const summary = summarizeTranches(tranches);
    // (700000 * 8 + 300000 * 12) / 1000000 = (5600000 + 3600000) / 1000000 = 9.2%
    expect(summary.blendedRate).toBeCloseTo(9.2, 1);
  });

  it("F3: calculates total monthly interest", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 700000, interestRate: 8.0, paymentType: "interest_only" },
      { label: "B", priority: 2, principalAmount: 200000, interestRate: 12.0, paymentType: "interest_only" },
    ];
    const summary = summarizeTranches(tranches);
    // A: 4602.74, B: 1972.60 = 6575.34 (actual/365 * 30)
    expect(summary.totalMonthlyInterest).toBeCloseTo(6575.34, 1);
  });

  it("F4: tranche count matches input", () => {
    const tranches: TrancheDef[] = [
      { label: "A", priority: 1, principalAmount: 600000, interestRate: 7.5, paymentType: "interest_only" },
      { label: "B", priority: 2, principalAmount: 200000, interestRate: 11.0, paymentType: "interest_only" },
      { label: "C", priority: 3, principalAmount: 100000, interestRate: 15.0, paymentType: "interest_only" },
    ];
    const summary = summarizeTranches(tranches);
    expect(summary.trancheCount).toBe(3);
  });
});
