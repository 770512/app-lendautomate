import { describe, it, expect } from "vitest";
import {
  buildLoanTapeRow,
  rowsToCsv,
  applyLoanTapeFilters,
  buildLoanTapeSummary,
} from "./services/loanTapeService";

// ── Fixtures ──────────────────────────────────────────────────────────────────
// Matches the actual `loans` Drizzle table schema fields
function makeLoan(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    id: 1,
    tenantId: 10,
    loanNumber: "LN-001",
    borrowerFirstName: "Alice",
    borrowerLastName: "Smith",
    borrowerEmail: "alice@example.com",
    borrowerPhone: "555-0100",
    propertyAddress: "123 Main St",
    propertyCity: "Toronto",
    propertyProvince: "ON",
    propertyPostalCode: "M1A 1A1",
    propertyType: "Single Family",
    currentPrincipal: "250000",
    originalPrincipal: "260000",
    interestRate: "8.5",
    loanToValue: "65",
    status: "active",
    productType: "bridge",
    paymentType: "interest_only",
    termMonths: 12,
    amortizationMonths: null,
    paymentFrequency: "monthly",
    currency: "CAD",
    jurisdiction: "ON",
    fundedDate: new Date("2024-01-15"),
    firstPaymentDate: new Date("2024-02-01"),
    maturityDate: new Date("2025-01-15"),
    lastPaymentDate: new Date("2024-12-01"),
    lastPaymentAmount: "2200",
    nextPaymentDate: null,
    nextPaymentAmount: null,
    paidOffDate: null,
    accruedInterest: "1800",
    totalInterestPaid: "5000",
    totalPrincipalPaid: "10000",
    totalFeesPaid: "500",
    reserveBalance: "0",
    daysDelinquent: 0,
    prepaymentPenalty: false,
    prepaymentMonths: null,
    constructionBudget: null,
    holdbackBalance: null,
    autoPayEnabled: false,
    ...overrides,
  };
}

// ── buildLoanTapeRow ──────────────────────────────────────────────────────────
describe("buildLoanTapeRow", () => {
  it("maps all standard MISMO-aligned fields", () => {
    const row = buildLoanTapeRow(makeLoan() as never);
    expect(row.loan_number).toBe("LN-001");
    expect(row.borrower_name).toBe("Alice Smith");
    expect(row.current_principal).toBeCloseTo(250000);
    expect(row.interest_rate_pct).toBeCloseTo(8.5);
    expect(row.status).toBe("active");
    expect(row.product_type).toBe("bridge");
  });

  it("handles null/undefined optional fields gracefully", () => {
    const row = buildLoanTapeRow(makeLoan({
      borrowerEmail: null,
      lastPaymentDate: null,
      lastPaymentAmount: null,
      daysDelinquent: null,
    }) as never);
    expect(row.borrower_email).toBeNull();
    expect(row.last_payment_date).toBeNull();
    expect(row.days_delinquent).toBeNull();
  });

  it("formats funded_date and maturity_date as ISO YYYY-MM-DD strings", () => {
    const row = buildLoanTapeRow(makeLoan() as never);
    expect(row.funded_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row.maturity_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("returns null for null Date fields", () => {
    const row = buildLoanTapeRow(makeLoan({ paidOffDate: null }) as never);
    expect(row.paid_off_date).toBeNull();
  });
});

// ── rowsToCsv ─────────────────────────────────────────────────────────────────
describe("rowsToCsv", () => {
  it("produces a valid CSV with header row", () => {
    const rows = [buildLoanTapeRow(makeLoan() as never)];
    const csv = rowsToCsv(rows);
    const lines = csv.split("\n");
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines[0]).toContain("loan_number");
    expect(lines[0]).toContain("borrower_name");
    expect(lines[1]).toContain("LN-001");
  });

  it("escapes commas and quotes in field values", () => {
    const rows = [buildLoanTapeRow(makeLoan({ borrowerFirstName: 'O"Brien', borrowerLastName: "Smith, Jr." }) as never)];
    const csv = rowsToCsv(rows);
    // The borrower_name field should be quoted because it contains a comma
    expect(csv).toContain('"O""Brien Smith, Jr."');
  });

  it("returns empty string for empty rows array", () => {
    expect(rowsToCsv([])).toBe("");
  });

  it("includes all LOAN_TAPE_FIELDS in the header", () => {
    const rows = [buildLoanTapeRow(makeLoan() as never)];
    const csv = rowsToCsv(rows);
    const header = csv.split("\n")[0];
    expect(header).toContain("loan_id");
    expect(header).toContain("current_principal");
    expect(header).toContain("auto_pay_enabled");
  });
});

// ── applyLoanTapeFilters ──────────────────────────────────────────────────────
describe("applyLoanTapeFilters", () => {
  const loans = [
    makeLoan({ id: 1, status: "active", currentPrincipal: "100000", fundedDate: new Date("2023-06-01"), maturityDate: new Date("2024-06-01") }),
    makeLoan({ id: 2, status: "delinquent", currentPrincipal: "300000", fundedDate: new Date("2024-01-01"), maturityDate: new Date("2025-01-01") }),
    makeLoan({ id: 3, status: "paid_off", currentPrincipal: "50000", fundedDate: new Date("2022-01-01"), maturityDate: new Date("2023-01-01") }),
  ] as never[];

  it("filters by status array", () => {
    const result = applyLoanTapeFilters(loans, { statuses: ["active"] });
    expect(result).toHaveLength(1);
    expect((result[0] as Record<string, unknown>).id).toBe(1);
  });

  it("filters by minPrincipal", () => {
    const result = applyLoanTapeFilters(loans, { minPrincipal: 200000 });
    expect(result).toHaveLength(1);
    expect((result[0] as Record<string, unknown>).id).toBe(2);
  });

  it("filters by maxPrincipal", () => {
    const result = applyLoanTapeFilters(loans, { maxPrincipal: 150000 });
    expect(result).toHaveLength(2);
  });

  it("filters by fundedAfter", () => {
    const result = applyLoanTapeFilters(loans, { fundedAfter: "2023-12-31" });
    expect(result).toHaveLength(1);
    expect((result[0] as Record<string, unknown>).id).toBe(2);
  });

  it("filters by maturingBefore", () => {
    const result = applyLoanTapeFilters(loans, { maturingBefore: "2024-12-31" });
    expect(result).toHaveLength(2);
  });

  it("applies multiple filters simultaneously", () => {
    const result = applyLoanTapeFilters(loans, { statuses: ["active", "delinquent"], minPrincipal: 200000 });
    expect(result).toHaveLength(1);
    expect((result[0] as Record<string, unknown>).status).toBe("delinquent");
  });

  it("returns all loans when no filters are applied", () => {
    const result = applyLoanTapeFilters(loans, {});
    expect(result).toHaveLength(3);
  });
});

// ── buildLoanTapeSummary ──────────────────────────────────────────────────────
describe("buildLoanTapeSummary", () => {
  const loans = [
    makeLoan({ currentPrincipal: "200000", interestRate: "8.0", daysDelinquent: 0 }),
    makeLoan({ currentPrincipal: "400000", interestRate: "9.0", daysDelinquent: 5 }),
  ] as never[];

  it("computes totalLoans correctly", () => {
    const s = buildLoanTapeSummary(loans);
    expect(s.totalLoans).toBe(2);
  });

  it("computes totalUPB as sum of currentPrincipal", () => {
    const s = buildLoanTapeSummary(loans);
    expect(s.totalUPB).toBeCloseTo(600000);
  });

  it("computes avgInterestRate as simple average", () => {
    const s = buildLoanTapeSummary(loans);
    expect(s.avgInterestRate).toBeCloseTo(8.5, 1);
  });

  it("computes delinquencyRate as percentage of loans with daysDelinquent > 0", () => {
    const s = buildLoanTapeSummary(loans);
    expect(s.delinquencyRate).toBeCloseTo(50, 0);
  });

  it("returns zero values for empty array", () => {
    const s = buildLoanTapeSummary([]);
    expect(s.totalLoans).toBe(0);
    expect(s.totalUPB).toBe(0);
    expect(s.avgInterestRate).toBe(0);
    expect(s.delinquencyRate).toBe(0);
  });

  it("builds statusBreakdown correctly", () => {
    const s = buildLoanTapeSummary(loans);
    expect(s.statusBreakdown["active"]).toBe(2);
  });
});
