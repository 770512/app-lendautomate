/**
 * Feature 5: Partial Paydown with Automated Distribution — TDD Test Suite
 *
 * Tests cover:
 * A. Paydown allocation (interest-first vs principal-first)
 * B. Pro-rata distribution calculation
 * C. Waterfall distribution calculation
 * D. Validation rules
 * E. New balance computation
 * F. Distribution status transitions
 */

import { describe, it, expect } from "vitest";
import {
  allocatePaydown,
  calculateProRataDistributions,
  calculateWaterfallDistributions,
  validatePartialPaydown,
  computeNewPrincipalBalance,
  type PaydownAllocationInput,
  type InvestorPosition,
  type WaterfallTier,
} from "./services/partialPaydownService";

// ─── A. Paydown Allocation ────────────────────────────────────────────────────

describe("A. Paydown Allocation", () => {
  it("A1: allocates interest-first when outstanding interest > 0", () => {
    const result = allocatePaydown({
      paydownAmount: 10000,
      outstandingInterest: 2000,
      outstandingFees: 500,
      allocationOrder: "interest_fees_principal",
    });
    expect(result.interestApplied).toBe(2000);
    expect(result.feesApplied).toBe(500);
    expect(result.principalReduction).toBe(7500);
  });

  it("A2: allocates principal-first when order is principal_first", () => {
    const result = allocatePaydown({
      paydownAmount: 10000,
      outstandingInterest: 2000,
      outstandingFees: 500,
      allocationOrder: "principal_first",
    });
    expect(result.principalReduction).toBe(10000);
    expect(result.interestApplied).toBe(0);
    expect(result.feesApplied).toBe(0);
  });

  it("A3: caps interest applied at outstanding interest amount", () => {
    const result = allocatePaydown({
      paydownAmount: 1000,
      outstandingInterest: 5000,
      outstandingFees: 0,
      allocationOrder: "interest_fees_principal",
    });
    expect(result.interestApplied).toBe(1000);
    expect(result.principalReduction).toBe(0);
  });

  it("A4: handles zero outstanding interest correctly", () => {
    const result = allocatePaydown({
      paydownAmount: 5000,
      outstandingInterest: 0,
      outstandingFees: 0,
      allocationOrder: "interest_fees_principal",
    });
    expect(result.interestApplied).toBe(0);
    expect(result.feesApplied).toBe(0);
    expect(result.principalReduction).toBe(5000);
  });

  it("A5: total allocated equals paydown amount", () => {
    const result = allocatePaydown({
      paydownAmount: 12345.67,
      outstandingInterest: 1234.56,
      outstandingFees: 200,
      allocationOrder: "interest_fees_principal",
    });
    const total = result.interestApplied + result.feesApplied + result.principalReduction;
    expect(Math.abs(total - 12345.67)).toBeLessThan(0.01);
  });
});

// ─── B. Pro-Rata Distribution ─────────────────────────────────────────────────

describe("B. Pro-Rata Distribution", () => {
  const investors: InvestorPosition[] = [
    { investorName: "Alice", positionBalance: 600000, participationPct: 60 },
    { investorName: "Bob", positionBalance: 300000, participationPct: 30 },
    { investorName: "Carol", positionBalance: 100000, participationPct: 10 },
  ];

  it("B1: distributes principal reduction pro-rata by participation pct", () => {
    const dists = calculateProRataDistributions({
      principalReduction: 100000,
      interestApplied: 0,
      investors,
    });
    expect(dists[0].principalReturn).toBeCloseTo(60000, 1);
    expect(dists[1].principalReturn).toBeCloseTo(30000, 1);
    expect(dists[2].principalReturn).toBeCloseTo(10000, 1);
  });

  it("B2: total distribution equals principal reduction", () => {
    const dists = calculateProRataDistributions({
      principalReduction: 75000,
      interestApplied: 0,
      investors,
    });
    const total = dists.reduce((s, d) => s + d.distributionAmount, 0);
    expect(Math.abs(total - 75000)).toBeLessThan(0.01);
  });

  it("B3: distributes interest pro-rata as well", () => {
    const dists = calculateProRataDistributions({
      principalReduction: 50000,
      interestApplied: 10000,
      investors,
    });
    expect(dists[0].interestReturn).toBeCloseTo(6000, 1);
    expect(dists[1].interestReturn).toBeCloseTo(3000, 1);
    expect(dists[2].interestReturn).toBeCloseTo(1000, 1);
  });

  it("B4: new position balance = old balance minus principal return", () => {
    const dists = calculateProRataDistributions({
      principalReduction: 100000,
      interestApplied: 0,
      investors,
    });
    expect(dists[0].newPositionBalance).toBeCloseTo(540000, 1);
    expect(dists[1].newPositionBalance).toBeCloseTo(270000, 1);
    expect(dists[2].newPositionBalance).toBeCloseTo(90000, 1);
  });

  it("B5: handles single investor (100% participation)", () => {
    const solo: InvestorPosition[] = [
      { investorName: "Solo", positionBalance: 500000, participationPct: 100 },
    ];
    const dists = calculateProRataDistributions({
      principalReduction: 50000,
      interestApplied: 5000,
      investors: solo,
    });
    expect(dists[0].principalReturn).toBeCloseTo(50000, 1);
    expect(dists[0].interestReturn).toBeCloseTo(5000, 1);
    expect(dists[0].newPositionBalance).toBeCloseTo(450000, 1);
  });
});

// ─── C. Waterfall Distribution ───────────────────────────────────────────────

describe("C. Waterfall Distribution", () => {
  const tiers: WaterfallTier[] = [
    { tierName: "Senior", investorName: "Senior Fund", maxAmount: 50000, positionBalance: 200000 },
    { tierName: "Mezzanine", investorName: "Mezz Investor", maxAmount: 30000, positionBalance: 100000 },
    { tierName: "Junior", investorName: "Junior LP", maxAmount: null, positionBalance: 50000 },
  ];

  it("C1: fills senior tier first", () => {
    const dists = calculateWaterfallDistributions({ principalReduction: 80000, tiers });
    expect(dists[0].distributionAmount).toBe(50000);
  });

  it("C2: fills mezzanine after senior is exhausted", () => {
    const dists = calculateWaterfallDistributions({ principalReduction: 80000, tiers });
    expect(dists[1].distributionAmount).toBe(30000);
  });

  it("C3: junior gets remainder", () => {
    const dists = calculateWaterfallDistributions({ principalReduction: 80000, tiers });
    expect(dists[2].distributionAmount).toBe(0);
  });

  it("C4: total waterfall equals principal reduction", () => {
    const dists = calculateWaterfallDistributions({ principalReduction: 40000, tiers });
    const total = dists.reduce((s, d) => s + d.distributionAmount, 0);
    expect(Math.abs(total - 40000)).toBeLessThan(0.01);
  });

  it("C5: junior tier with null maxAmount gets all remaining", () => {
    const dists = calculateWaterfallDistributions({ principalReduction: 100000, tiers });
    // Senior: 50000, Mezz: 30000, Junior: 20000
    expect(dists[2].distributionAmount).toBe(20000);
  });
});

// ─── D. Validation Rules ─────────────────────────────────────────────────────

describe("D. Validation Rules", () => {
  it("D1: rejects paydown amount <= 0", () => {
    const result = validatePartialPaydown({ paydownAmount: 0, currentPrincipalBalance: 100000, paydownDate: new Date() });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/greater than zero/i);
  });

  it("D2: rejects paydown exceeding principal balance", () => {
    const result = validatePartialPaydown({ paydownAmount: 150000, currentPrincipalBalance: 100000, paydownDate: new Date() });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/exceed/i);
  });

  it("D3: accepts paydown equal to principal balance (full payoff)", () => {
    const result = validatePartialPaydown({ paydownAmount: 100000, currentPrincipalBalance: 100000, paydownDate: new Date() });
    expect(result.valid).toBe(true);
  });

  it("D4: accepts valid partial paydown", () => {
    const result = validatePartialPaydown({ paydownAmount: 25000, currentPrincipalBalance: 100000, paydownDate: new Date() });
    expect(result.valid).toBe(true);
  });

  it("D5: rejects negative paydown amount", () => {
    const result = validatePartialPaydown({ paydownAmount: -5000, currentPrincipalBalance: 100000, paydownDate: new Date() });
    expect(result.valid).toBe(false);
  });
});

// ─── E. New Balance Computation ──────────────────────────────────────────────

describe("E. New Balance Computation", () => {
  it("E1: subtracts principal reduction from current balance", () => {
    expect(computeNewPrincipalBalance(100000, 25000)).toBeCloseTo(75000, 2);
  });

  it("E2: returns zero when full payoff", () => {
    expect(computeNewPrincipalBalance(100000, 100000)).toBe(0);
  });

  it("E3: handles decimal precision correctly", () => {
    expect(computeNewPrincipalBalance(123456.78, 12345.67)).toBeCloseTo(111111.11, 2);
  });
});

// ─── F. Distribution Status ───────────────────────────────────────────────────

describe("F. Distribution Status Transitions", () => {
  it("F1: initial status is pending", () => {
    const dists = calculateProRataDistributions({
      principalReduction: 10000,
      interestApplied: 0,
      investors: [{ investorName: "Test", positionBalance: 100000, participationPct: 100 }],
    });
    expect(dists[0].status).toBe("pending");
  });
});
