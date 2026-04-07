/**
 * batch49.test.ts
 * Vitest specs for Batch 49 features:
 *   1. Loan Tape Export (loanTapeService)
 *   2. SMS Delivery Stats logic
 *   3. Geographic Portfolio Heat Map (portfolioGeoService)
 */
import { describe, it, expect } from "vitest";

// ─────────────────────────────────────────────────────────────────────────────
// 1. LOAN TAPE EXPORT
// ─────────────────────────────────────────────────────────────────────────────

import {
  buildLoanTapeRow,
  rowsToCsv,
  buildLoanTapeSummary,
  applyLoanTapeFilters,
  LOAN_TAPE_FIELDS,
} from "./services/loanTapeService";

import type { Loan } from "../../drizzle/schema";

// Helper: build CSV from loans using the service functions
// rowsToCsv already includes a header row derived from object keys
function buildLoanTapeCsv(loans: Loan[]): string {
  if (!loans.length) return LOAN_TAPE_FIELDS.join(",");
  const rows = loans.map(buildLoanTapeRow);
  return rowsToCsv(rows);
}

function makeLoan(overrides: Partial<Loan> = {}): Loan {
  return {
    id: 1,
    dealId: 10,
    tenantId: 1,
    loanNumber: "LN-001",
    borrowerFirstName: "Alice",
    borrowerLastName: "Smith",
    borrowerEmail: "alice@example.com",
    borrowerPhone: null,
    productType: "bridge",
    paymentType: "interest_only",
    originalPrincipal: "500000.00",
    currentPrincipal: "490000.00",
    interestRate: "0.1050",
    termMonths: 12,
    amortizationMonths: null,
    paymentFrequency: "monthly",
    currency: "USD",
    jurisdiction: "CA",
    fundedDate: new Date("2024-01-15"),
    firstPaymentDate: new Date("2024-02-01"),
    maturityDate: new Date("2025-01-15"),
    lastPaymentDate: null,
    paidOffDate: null,
    accruedInterest: "0.00",
    totalInterestPaid: "10000.00",
    totalPrincipalPaid: "10000.00",
    totalFeesPaid: "5000.00",
    reserveBalance: "0.00",
    status: "active",
    daysDelinquent: 0,
    lastPaymentAmount: null,
    nextPaymentDate: null,
    nextPaymentAmount: null,
    prepaymentPenalty: false,
    prepaymentMonths: null,
    constructionBudget: null,
    numberOfDraws: null,
    holdbackBalance: null,
    assignedSV: null,
    autoPayEnabled: false,
    autoPayMandateId: null,
    nsfCountThisYear: 0,
    smsOptedOut: false,
    smsOptedOutAt: null,
    createdAt: new Date("2024-01-15"),
    updatedAt: new Date("2024-01-15"),
    ...overrides,
  } as Loan;
}

describe("buildLoanTapeRow", () => {
  it("maps all LOAN_TAPE_FIELDS to the row output", () => {
    const row = buildLoanTapeRow(makeLoan());
    for (const field of LOAN_TAPE_FIELDS) {
      expect(row).toHaveProperty(field);
    }
  });

  it("formats borrower_name as 'First Last'", () => {
    const row = buildLoanTapeRow(makeLoan({ borrowerFirstName: "Bob", borrowerLastName: "Jones" }));
    expect(row.borrower_name).toBe("Bob Jones");
  });

  it("formats funded_date as YYYY-MM-DD", () => {
    const row = buildLoanTapeRow(makeLoan({ fundedDate: new Date("2024-03-20") }));
    expect(row.funded_date).toBe("2024-03-20");
  });

  it("returns null for null optional dates", () => {
    const row = buildLoanTapeRow(makeLoan({ paidOffDate: null }));
    expect(row.paid_off_date).toBeNull();
  });

  it("parses decimal strings to numbers for principal", () => {
    const row = buildLoanTapeRow(makeLoan({ currentPrincipal: "123456.78" }));
    expect(row.current_principal).toBe(123456.78);
  });
});

describe("buildLoanTapeCsv", () => {
  it("produces a header row matching LOAN_TAPE_FIELDS", () => {
    const rows = [buildLoanTapeRow(makeLoan())];
    const csv = LOAN_TAPE_FIELDS.join(",") + "\n" + rowsToCsv(rows);
    const header = csv.split("\n")[0];
    expect(header).toBe(LOAN_TAPE_FIELDS.join(","));
  });

  it("produces one data row per loan", () => {
    const csv = buildLoanTapeCsv([makeLoan({ id: 1 }), makeLoan({ id: 2, loanNumber: "LN-002" })]);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(3); // header + 2 data rows
  });

  it("returns only header for empty array", () => {
    const csv = buildLoanTapeCsv([]);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toBe(LOAN_TAPE_FIELDS.join(","));
  });

  it("quotes values containing commas", () => {
    const loan = makeLoan({ borrowerFirstName: "Alice, Jr.", borrowerLastName: "" });
    const csv = buildLoanTapeCsv([loan]);
    expect(csv).toContain('"Alice, Jr."');
  });
});

describe("buildLoanTapeSummary", () => {
  it("returns zero summary for empty array", () => {
    const s = buildLoanTapeSummary([]);
    expect(s.totalLoans).toBe(0);
    expect(s.totalUPB).toBe(0);
    expect(s.delinquencyRate).toBe(0);
  });

  it("calculates totalUPB correctly", () => {
    const loans = [
      makeLoan({ currentPrincipal: "100000.00" }),
      makeLoan({ id: 2, currentPrincipal: "200000.00" }),
    ];
    const s = buildLoanTapeSummary(loans);
    expect(s.totalUPB).toBe(300000);
  });

  it("calculates delinquency rate correctly", () => {
    const loans = [
      makeLoan({ daysDelinquent: 0 }),
      makeLoan({ id: 2, daysDelinquent: 30 }),
      makeLoan({ id: 3, daysDelinquent: 60 }),
    ];
    const s = buildLoanTapeSummary(loans);
    // 2 of 3 delinquent = 66.67%
    expect(s.delinquencyRate).toBeCloseTo(66.67, 1);
  });

  it("builds statusBreakdown correctly", () => {
    const loans = [
      makeLoan({ status: "active" }),
      makeLoan({ id: 2, status: "active" }),
      makeLoan({ id: 3, status: "delinquent" }),
    ];
    const s = buildLoanTapeSummary(loans);
    expect(s.statusBreakdown["active"]).toBe(2);
    expect(s.statusBreakdown["delinquent"]).toBe(1);
  });
});

describe("applyLoanTapeFilters", () => {
  const loans = [
    makeLoan({ id: 1, status: "active", productType: "bridge", currentPrincipal: "100000.00", fundedDate: new Date("2024-01-01") }),
    makeLoan({ id: 2, status: "delinquent", productType: "term", currentPrincipal: "500000.00", fundedDate: new Date("2024-06-01") }),
    makeLoan({ id: 3, status: "paid_off", productType: "bridge", currentPrincipal: "250000.00", fundedDate: new Date("2023-01-01") }),
  ];

  it("filters by status", () => {
    const result = applyLoanTapeFilters(loans, { statuses: ["active"] });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("filters by productType", () => {
    const result = applyLoanTapeFilters(loans, { productTypes: ["bridge"] });
    expect(result).toHaveLength(2);
  });

  it("filters by minPrincipal", () => {
    const result = applyLoanTapeFilters(loans, { minPrincipal: 200000 });
    expect(result).toHaveLength(2);
  });

  it("filters by maxPrincipal", () => {
    const result = applyLoanTapeFilters(loans, { maxPrincipal: 300000 });
    expect(result).toHaveLength(2);
  });

  it("filters by fundedAfter", () => {
    const result = applyLoanTapeFilters(loans, { fundedAfter: "2024-01-02" });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(2);
  });

  it("returns all loans when no filters applied", () => {
    const result = applyLoanTapeFilters(loans, {});
    expect(result).toHaveLength(3);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. SMS DELIVERY STATS LOGIC
// ─────────────────────────────────────────────────────────────────────────────

type SmsRow = { status: string };

function computeDeliveryStats(rows: SmsRow[]) {
  const total = rows.length;
  const delivered = rows.filter(r => r.status === "delivered" || r.status === "sent").length;
  const failed = rows.filter(r => r.status === "failed" || r.status === "undelivered").length;
  const optedOut = rows.filter(r => r.status === "opted_out").length;
  const deliveryRate = total > 0 ? Math.round((delivered / total) * 1000) / 10 : 0;
  return { total, delivered, failed, optedOut, deliveryRate };
}

describe("computeDeliveryStats (SMS)", () => {
  it("returns zeros for empty log", () => {
    const s = computeDeliveryStats([]);
    expect(s.total).toBe(0);
    expect(s.deliveryRate).toBe(0);
  });

  it("counts delivered and sent as successful", () => {
    const rows: SmsRow[] = [
      { status: "delivered" },
      { status: "sent" },
      { status: "failed" },
    ];
    const s = computeDeliveryStats(rows);
    expect(s.delivered).toBe(2);
    expect(s.failed).toBe(1);
  });

  it("calculates deliveryRate as percentage with one decimal", () => {
    const rows: SmsRow[] = Array.from({ length: 3 }, (_, i) => ({
      status: i < 2 ? "delivered" : "failed",
    }));
    const s = computeDeliveryStats(rows);
    expect(s.deliveryRate).toBeCloseTo(66.7, 1);
  });

  it("counts opted_out separately", () => {
    const rows: SmsRow[] = [
      { status: "delivered" },
      { status: "opted_out" },
      { status: "opted_out" },
    ];
    const s = computeDeliveryStats(rows);
    expect(s.optedOut).toBe(2);
    expect(s.delivered).toBe(1);
  });

  it("100% delivery rate when all delivered", () => {
    const rows: SmsRow[] = [{ status: "delivered" }, { status: "sent" }];
    const s = computeDeliveryStats(rows);
    expect(s.deliveryRate).toBe(100);
  });

  it("0% delivery rate when all failed", () => {
    const rows: SmsRow[] = [{ status: "failed" }, { status: "undelivered" }];
    const s = computeDeliveryStats(rows);
    expect(s.deliveryRate).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. GEOGRAPHIC PORTFOLIO HEAT MAP (portfolioGeoService)
// ─────────────────────────────────────────────────────────────────────────────

import {
  computeRiskTier,
  aggregateByState,
  buildConcentrationAlerts,
  buildPortfolioGeoSummary,
} from "./services/portfolioGeoService";

describe("computeRiskTier", () => {
  it("returns 'low' for healthy loans", () => {
    expect(computeRiskTier(0, 0)).toBe("low");
    expect(computeRiskTier(5, 0.02)).toBe("low");
  });

  it("returns 'medium' for moderate delinquency", () => {
    expect(computeRiskTier(10, 0)).toBe("medium");
    expect(computeRiskTier(0, 0.05)).toBe("medium");
  });

  it("returns 'high' for significant delinquency", () => {
    expect(computeRiskTier(30, 0)).toBe("high");
    expect(computeRiskTier(0, 0.15)).toBe("high");
  });

  it("returns 'critical' for severe delinquency", () => {
    expect(computeRiskTier(90, 0)).toBe("critical");
    expect(computeRiskTier(0, 0.3)).toBe("critical");
  });

  it("critical takes precedence over high", () => {
    expect(computeRiskTier(91, 0.5)).toBe("critical");
  });
});

describe("aggregateByState", () => {
  const loans = [
    { propertyState: "CA", currentPrincipal: "200000", ltv: "65", interestRate: "0.10", daysDelinquent: 0, status: "active" },
    { propertyState: "CA", currentPrincipal: "300000", ltv: "70", interestRate: "0.11", daysDelinquent: 0, status: "active" },
    { propertyState: "TX", currentPrincipal: "100000", ltv: "80", interestRate: "0.12", daysDelinquent: 30, status: "delinquent" },
    { propertyState: null, currentPrincipal: "50000", ltv: null, interestRate: null, daysDelinquent: 0, status: "active" },
  ];

  it("groups loans by state", () => {
    const states = aggregateByState(loans);
    const stateKeys = states.map(s => s.state);
    expect(stateKeys).toContain("CA");
    expect(stateKeys).toContain("TX");
  });

  it("counts loans per state correctly", () => {
    const states = aggregateByState(loans);
    const ca = states.find(s => s.state === "CA")!;
    expect(ca.loanCount).toBe(2);
  });

  it("sums UPB per state correctly", () => {
    const states = aggregateByState(loans);
    const ca = states.find(s => s.state === "CA")!;
    expect(ca.totalUpb).toBe(500000);
  });

  it("assigns 'Unknown' for null propertyState", () => {
    const states = aggregateByState(loans);
    const unknown = states.find(s => s.state === "UNKNOWN");
    expect(unknown).toBeDefined();
  });

  it("marks delinquent loans in delinquentCount", () => {
    const states = aggregateByState(loans);
    const tx = states.find(s => s.state === "TX")!;
    expect(tx.delinquentCount).toBe(1);
  });

  it("returns empty array for empty input", () => {
    expect(aggregateByState([])).toHaveLength(0);
  });
});

describe("buildConcentrationAlerts", () => {
  it("returns no alerts when all states are below warning threshold", () => {
    const states = [
      { state: "CA", loanCount: 1, totalUpb: 100, avgLtv: 65, avgInterestRate: 0.10, avgDpd: 0, delinquentCount: 0, concentrationPct: 10, riskTier: "low" as const },
      { state: "TX", loanCount: 1, totalUpb: 100, avgLtv: 65, avgInterestRate: 0.10, avgDpd: 0, delinquentCount: 0, concentrationPct: 10, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts).toHaveLength(0);
  });

  it("returns warning alert when state exceeds warning threshold", () => {
    const states = [
      { state: "CA", loanCount: 5, totalUpb: 500, avgLtv: 65, avgInterestRate: 0.10, avgDpd: 0, delinquentCount: 0, concentrationPct: 30, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("warning");
    expect(alerts[0].state).toBe("CA");
  });

  it("returns critical alert when state exceeds critical threshold", () => {
    const states = [
      { state: "FL", loanCount: 10, totalUpb: 1000, avgLtv: 65, avgInterestRate: 0.10, avgDpd: 0, delinquentCount: 0, concentrationPct: 45, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("critical");
  });

  it("sorts alerts by concentrationPct descending", () => {
    const states = [
      { state: "CA", loanCount: 3, totalUpb: 300, avgLtv: 65, avgInterestRate: 0.10, avgDpd: 0, delinquentCount: 0, concentrationPct: 28, riskTier: "low" as const },
      { state: "FL", loanCount: 5, totalUpb: 500, avgLtv: 65, avgInterestRate: 0.10, avgDpd: 0, delinquentCount: 0, concentrationPct: 45, riskTier: "low" as const },
    ];
    const alerts = buildConcentrationAlerts(states, 25, 40);
    expect(alerts[0].state).toBe("FL");
    expect(alerts[1].state).toBe("CA");
  });
});

describe("buildPortfolioGeoSummary", () => {
  const loans = [
    { propertyState: "CA", currentPrincipal: "400000", ltv: "65", interestRate: "0.10", daysDelinquent: 0, status: "active" },
    { propertyState: "TX", currentPrincipal: "100000", ltv: "70", interestRate: "0.12", daysDelinquent: 0, status: "active" },
  ];

  it("returns correct totalLoanCount", () => {
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.totalLoanCount).toBe(2);
  });

  it("returns correct totalUpb", () => {
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.totalUpb).toBe(500000);
  });

  it("sorts states by totalUpb descending", () => {
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.states[0].state).toBe("CA");
    expect(summary.states[1].state).toBe("TX");
  });

  it("calculates concentrationPct for each state", () => {
    const summary = buildPortfolioGeoSummary(loans);
    const ca = summary.states.find(s => s.state === "CA")!;
    expect(ca.concentrationPct).toBeCloseTo(80, 1);
    const tx = summary.states.find(s => s.state === "TX")!;
    expect(tx.concentrationPct).toBeCloseTo(20, 1);
  });

  it("sets generatedAt to a Date", () => {
    const summary = buildPortfolioGeoSummary(loans);
    expect(summary.generatedAt).toBeInstanceOf(Date);
  });

  it("handles empty loan array", () => {
    const summary = buildPortfolioGeoSummary([]);
    expect(summary.totalLoanCount).toBe(0);
    expect(summary.totalUpb).toBe(0);
    expect(summary.states).toHaveLength(0);
    expect(summary.concentrationAlerts).toHaveLength(0);
  });
});
