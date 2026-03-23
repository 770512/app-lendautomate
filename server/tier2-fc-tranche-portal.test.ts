/**
 * Feature C: Tranche Investor Portal View
 * TDD tests for the tranche portal service — pure business logic, no DB required.
 *
 * Covers:
 *   A. Investor allocation summary (principal share, interest earned, blended rate)
 *   B. Monthly interest schedule generation
 *   C. Payment history filtering by investor
 *   D. Tranche position card data shape
 *   E. Blended rate calculation across multiple tranches
 */

import { describe, it, expect } from "vitest";

// ── Types ─────────────────────────────────────────────────────────────────────

interface TrancheRow {
  id: number;
  loanId: number;
  trancheName: string;
  trancheType: "a_piece" | "b_piece" | "mezzanine" | "equity";
  principalAmount: string;
  interestRate: string;
  priority: number;
  status: string;
}

interface TrancheInvestorRow {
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

interface TranchePaymentRow {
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

// ── Service under test ────────────────────────────────────────────────────────

import {
  buildInvestorAllocationSummary,
  buildMonthlyInterestSchedule,
  filterPaymentsByInvestor,
  buildTranchePositionCard,
  calculateBlendedRateAcrossTranches,
} from "./services/tranchePortalService";

// ── A. Investor allocation summary ────────────────────────────────────────────

describe("Feature C: Tranche Portal — Investor allocation summary", () => {
  const tranche: TrancheRow = {
    id: 1,
    loanId: 10,
    trancheName: "A-Piece",
    trancheType: "a_piece",
    principalAmount: "500000.00",
    interestRate: "8.00",
    priority: 1,
    status: "active",
  };

  const investor: TrancheInvestorRow = {
    id: 1,
    trancheId: 1,
    investorId: 42,
    investorName: "Alice Capital",
    investorEmail: "alice@example.com",
    commitmentAmount: "200000.00",
    fundedAmount: "200000.00",
    interestRate: null,
    status: "active",
  };

  it("A1: summary includes investorName", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    expect(summary.investorName).toBe("Alice Capital");
  });

  it("A2: summary includes trancheName", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    expect(summary.trancheName).toBe("A-Piece");
  });

  it("A3: summary includes trancheType", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    expect(summary.trancheType).toBe("a_piece");
  });

  it("A4: summary computes ownershipPct = fundedAmount / tranche.principalAmount * 100", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    // 200000 / 500000 * 100 = 40.00
    expect(summary.ownershipPct).toBeCloseTo(40.0, 2);
  });

  it("A5: summary uses investor-level interestRate when provided", () => {
    const investorWithRate = { ...investor, interestRate: "9.00" };
    const summary = buildInvestorAllocationSummary(investorWithRate, tranche);
    expect(summary.effectiveRate).toBeCloseTo(9.0, 2);
  });

  it("A6: summary falls back to tranche interestRate when investor rate is null", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    expect(summary.effectiveRate).toBeCloseTo(8.0, 2);
  });

  it("A7: summary computes monthlyInterest = fundedAmount * effectiveRate / 100 / 12", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    // 200000 * 0.08 / 12 = 1333.33
    expect(summary.monthlyInterest).toBeCloseTo(1333.33, 1);
  });

  it("A8: summary includes priority from tranche", () => {
    const summary = buildInvestorAllocationSummary(investor, tranche);
    expect(summary.priority).toBe(1);
  });
});

// ── B. Monthly interest schedule ─────────────────────────────────────────────

describe("Feature C: Tranche Portal — Monthly interest schedule", () => {
  it("B1: generates correct number of months", () => {
    const schedule = buildMonthlyInterestSchedule({
      fundedAmount: 100000,
      annualRatePct: 12.0,
      startDate: new Date("2025-01-01"),
      months: 6,
    });
    expect(schedule).toHaveLength(6);
  });

  it("B2: first entry has correct month label", () => {
    const schedule = buildMonthlyInterestSchedule({
      fundedAmount: 100000,
      annualRatePct: 12.0,
      startDate: new Date("2025-01-01"),
      months: 3,
    });
    expect(schedule[0].label).toBe("Jan 2025");
  });

  it("B3: second entry increments month", () => {
    const schedule = buildMonthlyInterestSchedule({
      fundedAmount: 100000,
      annualRatePct: 12.0,
      startDate: new Date("2025-01-01"),
      months: 3,
    });
    expect(schedule[1].label).toBe("Feb 2025");
  });

  it("B4: monthly interest = fundedAmount * rate / 12", () => {
    const schedule = buildMonthlyInterestSchedule({
      fundedAmount: 120000,
      annualRatePct: 12.0,
      startDate: new Date("2025-01-01"),
      months: 1,
    });
    // 120000 * 0.12 / 12 = 1200
    expect(schedule[0].interest).toBeCloseTo(1200.0, 2);
  });

  it("B5: cumulative interest accumulates correctly over 3 months", () => {
    const schedule = buildMonthlyInterestSchedule({
      fundedAmount: 120000,
      annualRatePct: 12.0,
      startDate: new Date("2025-01-01"),
      months: 3,
    });
    // Each month: 1200. Cumulative after 3 = 3600
    expect(schedule[2].cumulative).toBeCloseTo(3600.0, 2);
  });

  it("B6: handles year boundary correctly (Dec → Jan)", () => {
    const schedule = buildMonthlyInterestSchedule({
      fundedAmount: 100000,
      annualRatePct: 6.0,
      startDate: new Date("2024-12-01"),
      months: 2,
    });
    expect(schedule[0].label).toBe("Dec 2024");
    expect(schedule[1].label).toBe("Jan 2025");
  });
});

// ── C. Payment history filtering ──────────────────────────────────────────────

describe("Feature C: Tranche Portal — Payment history filtering", () => {
  const payments: TranchePaymentRow[] = [
    { id: 1, trancheId: 1, investorId: 42, paymentDate: new Date("2025-01-15"), principalPaid: "0.00", interestPaid: "1333.33", totalPaid: "1333.33", paymentType: "interest", notes: null },
    { id: 2, trancheId: 1, investorId: 99, paymentDate: new Date("2025-01-15"), principalPaid: "0.00", interestPaid: "800.00", totalPaid: "800.00", paymentType: "interest", notes: null },
    { id: 3, trancheId: 2, investorId: 42, paymentDate: new Date("2025-02-15"), principalPaid: "5000.00", interestPaid: "500.00", totalPaid: "5500.00", paymentType: "principal_and_interest", notes: null },
    { id: 4, trancheId: 1, investorId: null, paymentDate: new Date("2025-03-01"), principalPaid: "0.00", interestPaid: "2000.00", totalPaid: "2000.00", paymentType: "interest", notes: "Pool payment" },
  ];

  it("C1: filters payments by investorId", () => {
    const result = filterPaymentsByInvestor(payments, 42);
    expect(result).toHaveLength(2);
  });

  it("C2: includes unassigned (null investorId) payments", () => {
    const result = filterPaymentsByInvestor(payments, 42, { includePoolPayments: true });
    expect(result).toHaveLength(3);
  });

  it("C3: excludes unassigned payments when includePoolPayments=false", () => {
    const result = filterPaymentsByInvestor(payments, 42, { includePoolPayments: false });
    expect(result).toHaveLength(2);
  });

  it("C4: returns empty array for unknown investorId", () => {
    const result = filterPaymentsByInvestor(payments, 999);
    expect(result).toHaveLength(0);
  });

  it("C5: totalInterestReceived sums interestPaid across filtered payments", () => {
    const result = filterPaymentsByInvestor(payments, 42);
    const total = result.reduce((s, p) => s + parseFloat(p.interestPaid), 0);
    expect(total).toBeCloseTo(1833.33, 1);
  });
});

// ── D. Tranche position card ──────────────────────────────────────────────────

describe("Feature C: Tranche Portal — Position card", () => {
  const tranche: TrancheRow = {
    id: 1,
    loanId: 10,
    trancheName: "B-Piece",
    trancheType: "b_piece",
    principalAmount: "300000.00",
    interestRate: "10.00",
    priority: 2,
    status: "active",
  };

  const investor: TrancheInvestorRow = {
    id: 5,
    trancheId: 1,
    investorId: 77,
    investorName: "Bob Investments",
    investorEmail: null,
    commitmentAmount: "150000.00",
    fundedAmount: "150000.00",
    interestRate: null,
    status: "active",
  };

  const payments: TranchePaymentRow[] = [
    { id: 10, trancheId: 1, investorId: 77, paymentDate: new Date("2025-01-15"), principalPaid: "0.00", interestPaid: "1250.00", totalPaid: "1250.00", paymentType: "interest", notes: null },
    { id: 11, trancheId: 1, investorId: 77, paymentDate: new Date("2025-02-15"), principalPaid: "0.00", interestPaid: "1250.00", totalPaid: "1250.00", paymentType: "interest", notes: null },
  ];

  it("D1: card includes trancheName", () => {
    const card = buildTranchePositionCard(investor, tranche, payments);
    expect(card.trancheName).toBe("B-Piece");
  });

  it("D2: card includes fundedAmount", () => {
    const card = buildTranchePositionCard(investor, tranche, payments);
    expect(card.fundedAmount).toBeCloseTo(150000, 0);
  });

  it("D3: card includes totalInterestReceived", () => {
    const card = buildTranchePositionCard(investor, tranche, payments);
    expect(card.totalInterestReceived).toBeCloseTo(2500.0, 1);
  });

  it("D4: card includes paymentCount", () => {
    const card = buildTranchePositionCard(investor, tranche, payments);
    expect(card.paymentCount).toBe(2);
  });

  it("D5: card includes lastPaymentDate", () => {
    const card = buildTranchePositionCard(investor, tranche, payments);
    expect(card.lastPaymentDate).toEqual(new Date("2025-02-15"));
  });

  it("D6: card includes effectiveRate", () => {
    const card = buildTranchePositionCard(investor, tranche, payments);
    expect(card.effectiveRate).toBeCloseTo(10.0, 2);
  });
});

// ── E. Blended rate across tranches ──────────────────────────────────────────

describe("Feature C: Tranche Portal — Blended rate", () => {
  it("E1: blended rate of single tranche equals that tranche rate", () => {
    const positions = [{ fundedAmount: 100000, effectiveRate: 8.0 }];
    expect(calculateBlendedRateAcrossTranches(positions)).toBeCloseTo(8.0, 4);
  });

  it("E2: blended rate of two equal tranches is their average", () => {
    const positions = [
      { fundedAmount: 100000, effectiveRate: 8.0 },
      { fundedAmount: 100000, effectiveRate: 12.0 },
    ];
    expect(calculateBlendedRateAcrossTranches(positions)).toBeCloseTo(10.0, 4);
  });

  it("E3: blended rate weights by fundedAmount", () => {
    const positions = [
      { fundedAmount: 300000, effectiveRate: 8.0 },
      { fundedAmount: 100000, effectiveRate: 12.0 },
    ];
    // (300000*8 + 100000*12) / 400000 = (2400000 + 1200000) / 400000 = 9.0
    expect(calculateBlendedRateAcrossTranches(positions)).toBeCloseTo(9.0, 4);
  });

  it("E4: returns 0 for empty positions array", () => {
    expect(calculateBlendedRateAcrossTranches([])).toBe(0);
  });

  it("E5: handles zero-funded position without NaN", () => {
    const positions = [
      { fundedAmount: 0, effectiveRate: 8.0 },
      { fundedAmount: 100000, effectiveRate: 10.0 },
    ];
    expect(calculateBlendedRateAcrossTranches(positions)).toBeCloseTo(10.0, 4);
  });
});
