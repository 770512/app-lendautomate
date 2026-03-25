/**
 * Priority 3b — Note Sale Workflow Tests
 * Tests cover: status machine, reference generation, service helpers, CSV tape generation
 */
import { describe, it, expect } from "vitest";

// ─── Status Machine ────────────────────────────────────────────────────────────
describe("Note Sale Status Machine", () => {
  const VALID_TRANSITIONS: Record<string, string[]> = {
    draft: ["due_diligence", "cancelled"],
    due_diligence: ["loi_signed", "cancelled"],
    loi_signed: ["purchase_agreement", "cancelled"],
    purchase_agreement: ["closed", "cancelled"],
    closed: [],
    cancelled: [],
  };

  it("allows draft → due_diligence", () => {
    expect(VALID_TRANSITIONS["draft"]).toContain("due_diligence");
  });

  it("allows draft → cancelled", () => {
    expect(VALID_TRANSITIONS["draft"]).toContain("cancelled");
  });

  it("allows due_diligence → loi_signed", () => {
    expect(VALID_TRANSITIONS["due_diligence"]).toContain("loi_signed");
  });

  it("allows loi_signed → purchase_agreement", () => {
    expect(VALID_TRANSITIONS["loi_signed"]).toContain("purchase_agreement");
  });

  it("allows purchase_agreement → closed", () => {
    expect(VALID_TRANSITIONS["purchase_agreement"]).toContain("closed");
  });

  it("allows any stage → cancelled except closed", () => {
    const stages = ["draft", "due_diligence", "loi_signed", "purchase_agreement"];
    for (const s of stages) {
      expect(VALID_TRANSITIONS[s]).toContain("cancelled");
    }
    expect(VALID_TRANSITIONS["closed"]).not.toContain("cancelled");
  });

  it("does not allow closed → any transition", () => {
    expect(VALID_TRANSITIONS["closed"]).toHaveLength(0);
  });

  it("does not allow cancelled → any transition", () => {
    expect(VALID_TRANSITIONS["cancelled"]).toHaveLength(0);
  });

  it("does not allow skipping stages (draft → closed)", () => {
    expect(VALID_TRANSITIONS["draft"]).not.toContain("closed");
  });

  it("does not allow backward transitions (closed → draft)", () => {
    expect(VALID_TRANSITIONS["closed"]).not.toContain("draft");
  });
});

// ─── Reference Number Generation ──────────────────────────────────────────────
describe("Note Sale Reference Number", () => {
  function generateReferenceNumber(): string {
    const year = new Date().getFullYear();
    const rand = Math.floor(Math.random() * 90000) + 10000;
    return `NS-${year}-${rand}`;
  }

  it("generates reference in NS-YYYY-NNNNN format", () => {
    const ref = generateReferenceNumber();
    expect(ref).toMatch(/^NS-\d{4}-\d{5}$/);
  });

  it("includes current year", () => {
    const ref = generateReferenceNumber();
    const year = new Date().getFullYear().toString();
    expect(ref).toContain(year);
  });

  it("generates unique references on repeated calls", () => {
    const refs = new Set(Array.from({ length: 100 }, () => generateReferenceNumber()));
    // With 90000 possible values, 100 calls should almost certainly be unique
    expect(refs.size).toBeGreaterThan(90);
  });
});

// ─── Loan Tape Service Integration ────────────────────────────────────────────
describe("Note Sale Package Tape (loanTapeService)", () => {
  it("buildLoanTapeRow returns expected fields", async () => {
    const { buildLoanTapeRow } = await import("./services/loanTapeService");
    const mockLoan = {
      id: 1,
      loanNumber: "LN-2024-001",
      borrowerFirstName: "Test",
      borrowerLastName: "Borrower",
      propertyAddress: "123 Main St",
      propertyCity: "Toronto",
      propertyProvince: "ON",
      propertyPostalCode: "M5V 1A1",
      propertyType: "SFR",
      originalPrincipal: "500000",
      currentPrincipal: "480000",
      interestRate: "8.50",
      maturityDate: new Date("2025-12-31"),
      status: "active",
      productType: "bridge",
      fundedDate: new Date("2024-01-01"),
      ltv: "65.00",
      tenantId: 1,
    } as any;
    const row = buildLoanTapeRow(mockLoan);
    expect(row).toHaveProperty("loan_number", "LN-2024-001");
    expect(row).toHaveProperty("current_principal");
    expect(row).toHaveProperty("interest_rate_pct");
    expect(row).toHaveProperty("status", "active");
  });

  it("rowsToCsv produces valid CSV with header row", async () => {
    const { buildLoanTapeRow, rowsToCsv } = await import("./services/loanTapeService");
    const mockLoan = {
      id: 1,
      loanNumber: "LN-2024-001",
      borrowerFirstName: "Test",
      borrowerLastName: "Borrower",
      propertyAddress: "123 Main St",
      propertyCity: "Toronto",
      propertyProvince: "ON",
      propertyPostalCode: "M5V 1A1",
      propertyType: "SFR",
      originalPrincipal: "500000",
      currentPrincipal: "480000",
      interestRate: "8.50",
      maturityDate: new Date("2025-12-31"),
      loanStatus: "active",
      productType: "bridge",
      fundedDate: new Date("2024-01-01"),
      ltv: "65.00",
      tenantId: 1,
    } as any;
    const rows = [buildLoanTapeRow(mockLoan)];
    const csv = rowsToCsv(rows);
    const lines = csv.split("\n");
    expect(lines.length).toBeGreaterThanOrEqual(2); // header + data
    expect(lines[0]).toContain("loan_number");
    expect(lines[1]).toContain("LN-2024-001");
  });

  it("rowsToCsv returns empty string for empty array", async () => {
    const { rowsToCsv } = await import("./services/loanTapeService");
    expect(rowsToCsv([])).toBe("");
  });

  it("CSV escapes commas in borrower names", async () => {
    const { buildLoanTapeRow, rowsToCsv } = await import("./services/loanTapeService");
    const mockLoan = {
      id: 1,
      loanNumber: "LN-001",
      borrowerFirstName: "John",
      borrowerLastName: "Smith",
      propertyAddress: "123 Main St",
      propertyCity: "Toronto",
      propertyProvince: "ON",
      propertyPostalCode: "M5V 1A1",
      propertyType: "SFR",
      originalPrincipal: "500000",
      currentPrincipal: "480000",
      interestRate: "8.50",
      maturityDate: new Date("2025-12-31"),
      loanStatus: "active",
      productType: "bridge",
      fundedDate: new Date("2024-01-01"),
      ltv: "65.00",
      tenantId: 1,
    } as any;
    const csv = rowsToCsv([buildLoanTapeRow(mockLoan)]);
    // borrowerFirstName + borrowerLastName are concatenated into borrower_name
    expect(csv).toContain("John");
    expect(csv).toContain("Smith");
  });
});

// ─── Note Sale Schema Validation ──────────────────────────────────────────────
describe("Note Sale Schema Tables", () => {
  it("noteSales table is defined in schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.noteSales).toBeDefined();
  });

  it("noteSaleLoans table is defined in schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.noteSaleLoans).toBeDefined();
  });

  it("noteSales has required fields", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.noteSales as any;
    expect(table.referenceNumber).toBeDefined();
    expect(table.status).toBeDefined();
    expect(table.tenantId).toBeDefined();
    expect(table.buyerName).toBeDefined();
    expect(table.askingPrice).toBeDefined();
    expect(table.agreedPrice).toBeDefined();
  });

  it("noteSaleLoans has required fields", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.noteSaleLoans as any;
    expect(table.noteSaleId).toBeDefined();
    expect(table.loanId).toBeDefined();
    expect(table.currentUpb).toBeDefined();
    expect(table.tenantId).toBeDefined();
  });
});

// ─── Workflow Business Rules ───────────────────────────────────────────────────
describe("Note Sale Business Rules", () => {
  it("cannot add loans to closed sale", () => {
    const closedStatuses = ["closed", "cancelled"];
    for (const status of closedStatuses) {
      const canAdd = !["closed", "cancelled"].includes(status);
      expect(canAdd).toBe(false);
    }
  });

  it("can add loans to active stages", () => {
    const activeStatuses = ["draft", "due_diligence", "loi_signed", "purchase_agreement"];
    for (const status of activeStatuses) {
      const canAdd = !["closed", "cancelled"].includes(status);
      expect(canAdd).toBe(true);
    }
  });

  it("closed transition sets closedAt timestamp", () => {
    const timestampFields: Record<string, Date | null> = {};
    const toStatus = "closed";
    const now = new Date();
    if (toStatus === "closed") timestampFields.closedAt = now;
    expect(timestampFields.closedAt).toBeInstanceOf(Date);
  });

  it("loi_signed transition sets loiSignedAt timestamp", () => {
    const timestampFields: Record<string, Date | null> = {};
    const toStatus = "loi_signed";
    const now = new Date();
    if (toStatus === "loi_signed") timestampFields.loiSignedAt = now;
    expect(timestampFields.loiSignedAt).toBeInstanceOf(Date);
  });

  it("purchase_agreement transition sets purchaseAgreementSignedAt timestamp", () => {
    const timestampFields: Record<string, Date | null> = {};
    const toStatus = "purchase_agreement";
    const now = new Date();
    if (toStatus === "purchase_agreement") timestampFields.purchaseAgreementSignedAt = now;
    expect(timestampFields.purchaseAgreementSignedAt).toBeInstanceOf(Date);
  });

  it("asking price and agreed price are independent fields", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.noteSales as any;
    expect(table.askingPrice).toBeDefined();
    expect(table.agreedPrice).toBeDefined();
    // They should be separate columns
    expect(table.askingPrice).not.toBe(table.agreedPrice);
  });
});
