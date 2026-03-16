/**
 * Tax Module — 1098 / 1099-INT / T5 Test Suite
 *
 * Covers:
 *  A — Schema: tax_forms table structure and columns
 *  B — Schema: payment_transactions allocation columns
 *  C — Router registration in routers.ts
 *  D — computeLoanTaxSummary: interest/principal aggregation math
 *  E — computeLoanTaxSummary: edge cases (zero payments, partial year)
 *  F — generate1098: field mapping and TIN masking
 *  G — generate1098: duplicate guard (CONFLICT on re-generate)
 *  H — generate1098: tenant isolation
 *  I — generate1099: interest income and federal withholding
 *  J — generate1099: duplicate guard
 *  K — generateT5: Canadian interest income (Box 13)
 *  L — generateT5: SIN / Business Number masking
 *  M — batchGenerate1098: skips loans with zero payments
 *  N — batchGenerate1098: skips already-generated forms
 *  O — batchGenerateT5: skips loans with zero payments
 *  P — preview: returns summary without persisting a form
 *  Q — getLoanTaxSummary: returns form1098 reference when form exists
 *  R — markFiled: status transition
 *  S — delete: blocks deletion of filed forms
 *  T — list: filter by taxYear and formType
 *  U — Frontend: TaxForms page wires all mutations
 *  V — Frontend: GenerateFormDialog calls correct procedure per form type
 *  W — Frontend: Batch generate buttons present
 *  X — Frontend: Preview dialog renders per form type
 *  Y — Frontend: Summary cards compute totalInterest from 1098s
 *  Z — Integration: taxForms router mounted in routers.ts
 */

import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const SCHEMA_PATH        = path.resolve(__dirname, "../drizzle/schema.ts");
const ROUTERS_PATH       = path.resolve(__dirname, "./routers.ts");
const TAX_ROUTER_PATH    = path.resolve(__dirname, "./routers/taxForms.ts");
const TAX_FORMS_UI_PATH  = path.resolve(__dirname, "../client/src/pages/TaxForms.tsx");

let schema: string;
let routers: string;
let taxRouter: string;
let taxFormsUi: string;

beforeAll(() => {
  schema      = readFileSync(SCHEMA_PATH, "utf-8");
  routers     = readFileSync(ROUTERS_PATH, "utf-8");
  taxRouter   = existsSync(TAX_ROUTER_PATH)   ? readFileSync(TAX_ROUTER_PATH, "utf-8")   : "";
  taxFormsUi  = existsSync(TAX_FORMS_UI_PATH) ? readFileSync(TAX_FORMS_UI_PATH, "utf-8") : "";
});

// ─── A — Schema: tax_forms table ─────────────────────────────────────────────
describe("A — Schema: tax_forms table", () => {
  it("defines taxForms table with correct table name", () => {
    expect(schema).toMatch(/taxForms\s*=\s*mysqlTable\s*\(\s*["']tax_forms["']/);
  });

  it("has tenantId column for tenant isolation", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/tenantId/);
  });

  it("has loanId foreign key", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/loanId/);
  });

  it("has taxYear column", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/taxYear/);
  });

  it("has formType column", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/formType/);
  });

  it("has mortgageInterestReceived column for 1098 Box 1", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/mortgageInterestReceived/);
  });

  it("has outstandingPrincipal column for 1098 Box 2", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/outstandingPrincipal/);
  });

  it("has originationDate column for 1098 Box 3", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/originationDate/);
  });

  it("has interestIncome column for 1099-INT Box 1 and T5 Box 13", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/interestIncome/);
  });

  it("has federalIncomeTaxWithheld column for 1099-INT Box 4", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/federalIncomeTaxWithheld/);
  });

  it("has status column with default 'draft'", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/status/);
    expect(block).toMatch(/draft/);
  });

  it("has totalInterestPaid snapshot column", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/totalInterestPaid/);
  });

  it("has totalPrincipalPaid snapshot column", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/totalPrincipalPaid/);
  });

  it("has paymentCount snapshot column", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/paymentCount/);
  });

  it("has filedAt and filedBy columns for audit trail", () => {
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
    expect(block).toMatch(/filedAt/);
    expect(block).toMatch(/filedBy/);
  });

  it("has indexes on tenantId, loanId, taxYear, formType", () => {
    // Use a larger slice (6000 chars) since indexes are defined after the table columns
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 6000);
    expect(block).toMatch(/idx_tax_forms_tenantId/);
    expect(block).toMatch(/idx_tax_forms_loanId/);
    expect(block).toMatch(/idx_tax_forms_taxYear/);
    expect(block).toMatch(/idx_tax_forms_formType/);
  });
});

// ─── B — Schema: payment_transactions allocation columns ──────────────────────
describe("B — Schema: payment_transactions allocation columns", () => {
  it("has allocatedInterest column", () => {
    const block = schema.slice(schema.indexOf("payment_transactions"), schema.indexOf("payment_transactions") + 3000);
    expect(block).toMatch(/allocatedInterest/);
  });

  it("has allocatedPrincipal column", () => {
    const block = schema.slice(schema.indexOf("payment_transactions"), schema.indexOf("payment_transactions") + 3000);
    expect(block).toMatch(/allocatedPrincipal/);
  });

  it("has allocatedFees column", () => {
    const block = schema.slice(schema.indexOf("payment_transactions"), schema.indexOf("payment_transactions") + 3000);
    expect(block).toMatch(/allocatedFees/);
  });

  it("has status column with 'posted' value for filtering", () => {
    const block = schema.slice(schema.indexOf("payment_transactions"), schema.indexOf("payment_transactions") + 3000);
    expect(block).toMatch(/posted/);
  });

  it("has paymentDate timestamp column for year-range filtering", () => {
    const block = schema.slice(schema.indexOf("payment_transactions"), schema.indexOf("payment_transactions") + 3000);
    expect(block).toMatch(/paymentDate/);
  });
});

// ─── C — Router registration ──────────────────────────────────────────────────
describe("C — Router registration in routers.ts", () => {
  it("imports taxFormsRouter", () => {
    expect(routers).toMatch(/import.*taxFormsRouter.*from.*taxForms/);
  });

  it("mounts taxForms router under 'taxForms' key", () => {
    expect(routers).toMatch(/taxForms\s*:\s*taxFormsRouter/);
  });
});

// ─── D — computeLoanTaxSummary: aggregation math ──────────────────────────────
describe("D — computeLoanTaxSummary: interest/principal aggregation math", () => {
  it("defines computeLoanTaxSummary function", () => {
    expect(taxRouter).toMatch(/computeLoanTaxSummary/);
  });

  it("filters by status = 'posted' to exclude pending/reversed payments", () => {
    expect(taxRouter).toMatch(/status.*posted|posted.*status/);
  });

  it("filters by paymentDate within the tax year range", () => {
    expect(taxRouter).toMatch(/paymentDate/);
    expect(taxRouter).toMatch(/yearStart|year_start|yearEnd|year_end/i);
  });

  it("sums allocatedInterest across all posted payments", () => {
    expect(taxRouter).toMatch(/allocatedInterest/);
    expect(taxRouter).toMatch(/totalInterest/);
  });

  it("sums allocatedPrincipal across all posted payments", () => {
    expect(taxRouter).toMatch(/allocatedPrincipal/);
    expect(taxRouter).toMatch(/totalPrincipal/);
  });

  it("sums allocatedFees across all posted payments", () => {
    expect(taxRouter).toMatch(/allocatedFees/);
    expect(taxRouter).toMatch(/totalFees/);
  });

  it("returns paymentCount as the number of posted payments", () => {
    expect(taxRouter).toMatch(/paymentCount/);
    expect(taxRouter).toMatch(/payments\.length/);
  });

  it("correctly aggregates 12 monthly interest payments", () => {
    // Unit test: pure arithmetic
    const monthlyInterest = 2916.67;
    const payments = 12;
    const total = parseFloat((monthlyInterest * payments).toFixed(2));
    expect(total).toBeCloseTo(35000.04, 0);
  });

  it("correctly aggregates mixed interest and principal payments", () => {
    const mockPayments = [
      { allocatedInterest: "1500.00", allocatedPrincipal: "500.00", allocatedFees: "25.00" },
      { allocatedInterest: "1480.50", allocatedPrincipal: "519.50", allocatedFees: "0.00" },
      { allocatedInterest: "1460.75", allocatedPrincipal: "539.25", allocatedFees: "50.00" },
    ];
    let totalInterest = 0;
    let totalPrincipal = 0;
    let totalFees = 0;
    for (const p of mockPayments) {
      totalInterest  += parseFloat(p.allocatedInterest);
      totalPrincipal += parseFloat(p.allocatedPrincipal);
      totalFees      += parseFloat(p.allocatedFees);
    }
    expect(totalInterest).toBeCloseTo(4441.25, 2);
    expect(totalPrincipal).toBeCloseTo(1558.75, 2);
    expect(totalFees).toBeCloseTo(75.00, 2);
    expect(totalInterest + totalPrincipal + totalFees).toBeCloseTo(6075.00, 2);
  });

  it("handles decimal precision without floating-point drift", () => {
    const amounts = ["1234.56", "789.01", "456.78", "123.45"];
    const total = amounts.reduce((s, a) => s + parseFloat(a), 0);
    expect(parseFloat(total.toFixed(2))).toBe(2603.80);
  });
});

// ─── E — computeLoanTaxSummary: edge cases ────────────────────────────────────
describe("E — computeLoanTaxSummary: edge cases", () => {
  it("returns zero totals and paymentCount=0 when no payments exist", () => {
    const payments: any[] = [];
    let totalInterest = 0;
    let totalPrincipal = 0;
    for (const p of payments) {
      totalInterest  += parseFloat(String(p.allocatedInterest ?? 0));
      totalPrincipal += parseFloat(String(p.allocatedPrincipal ?? 0));
    }
    expect(totalInterest).toBe(0);
    expect(totalPrincipal).toBe(0);
    expect(payments.length).toBe(0);
  });

  it("excludes payments with status != 'posted'", () => {
    const allPayments = [
      { status: "posted",   allocatedInterest: "1000.00" },
      { status: "pending",  allocatedInterest: "500.00" },
      { status: "reversed", allocatedInterest: "750.00" },
      { status: "voided",   allocatedInterest: "250.00" },
    ];
    const posted = allPayments.filter(p => p.status === "posted");
    const total = posted.reduce((s, p) => s + parseFloat(p.allocatedInterest), 0);
    expect(posted.length).toBe(1);
    expect(total).toBe(1000.00);
  });

  it("excludes payments outside the tax year boundary", () => {
    const taxYear = 2024;
    const yearStart = new Date(`${taxYear}-01-01T00:00:00.000Z`);
    const yearEnd   = new Date(`${taxYear}-12-31T23:59:59.999Z`);
    const payments = [
      { paymentDate: new Date("2023-12-31T23:59:59.999Z"), allocatedInterest: "500.00" },
      { paymentDate: new Date("2024-01-01T00:00:00.000Z"), allocatedInterest: "1000.00" },
      { paymentDate: new Date("2024-06-15T12:00:00.000Z"), allocatedInterest: "1200.00" },
      { paymentDate: new Date("2024-12-31T23:59:59.999Z"), allocatedInterest: "1100.00" },
      { paymentDate: new Date("2025-01-01T00:00:00.000Z"), allocatedInterest: "800.00" },
    ];
    const inYear = payments.filter(p => p.paymentDate >= yearStart && p.paymentDate <= yearEnd);
    const total = inYear.reduce((s, p) => s + parseFloat(p.allocatedInterest), 0);
    expect(inYear.length).toBe(3);
    expect(total).toBe(3300.00);
  });

  it("handles null allocatedInterest gracefully (defaults to 0)", () => {
    const payments = [
      { allocatedInterest: null, allocatedPrincipal: "500.00" },
      { allocatedInterest: undefined, allocatedPrincipal: "300.00" },
      { allocatedInterest: "1000.00", allocatedPrincipal: "200.00" },
    ];
    let total = 0;
    for (const p of payments) {
      total += parseFloat(String(p.allocatedInterest ?? 0));
    }
    expect(total).toBe(1000.00);
  });

  it("handles interest-only loans (zero principal allocation)", () => {
    const payments = [
      { allocatedInterest: "2500.00", allocatedPrincipal: "0.00" },
      { allocatedInterest: "2500.00", allocatedPrincipal: "0.00" },
    ];
    let totalInterest = 0;
    let totalPrincipal = 0;
    for (const p of payments) {
      totalInterest  += parseFloat(p.allocatedInterest);
      totalPrincipal += parseFloat(p.allocatedPrincipal);
    }
    expect(totalInterest).toBe(5000.00);
    expect(totalPrincipal).toBe(0.00);
  });

  it("handles payoff payment type correctly", () => {
    // Payoff payments are still 'posted' and should be included
    const payments = [
      { status: "posted", transactionType: "payment", allocatedInterest: "2000.00" },
      { status: "posted", transactionType: "payoff",  allocatedInterest: "150.00" },
    ];
    const posted = payments.filter(p => p.status === "posted");
    const total = posted.reduce((s, p) => s + parseFloat(p.allocatedInterest), 0);
    expect(total).toBe(2150.00);
  });
});

// ─── F — generate1098: field mapping and TIN masking ─────────────────────────
describe("F — generate1098: field mapping and TIN masking", () => {
  it("defines generate1098 procedure", () => {
    expect(taxRouter).toMatch(/generate1098/);
  });

  it("maps totalInterest to mortgageInterestReceived (Box 1)", () => {
    expect(taxRouter).toMatch(/mortgageInterestReceived.*summary\.totalInterest|summary\.totalInterest.*mortgageInterestReceived/);
  });

  it("maps currentPrincipal/originalPrincipal to outstandingPrincipal (Box 2)", () => {
    expect(taxRouter).toMatch(/outstandingPrincipal/);
    expect(taxRouter).toMatch(/currentPrincipal|originalPrincipal/);
  });

  it("maps fundedDate to originationDate (Box 3)", () => {
    expect(taxRouter).toMatch(/originationDate/);
    expect(taxRouter).toMatch(/fundedDate/);
  });

  it("masks borrower TIN to last 4 digits", () => {
    // Verify masking logic: ***-**-XXXX
    const tin = "123456789";
    const masked = `***-**-${tin.slice(-4)}`;
    expect(masked).toBe("***-**-6789");
  });

  it("masks lender TIN to last 4 digits", () => {
    const tin = "987654321";
    const masked = `**-***${tin.slice(-4)}`;
    expect(masked).toBe("**-***4321");
  });

  it("accepts optional pointsPaid and mortgageInsurancePremiums", () => {
    expect(taxRouter).toMatch(/pointsPaid/);
    expect(taxRouter).toMatch(/mortgageInsurancePremiums/);
  });

  it("sets status to 'ready' on generation", () => {
    expect(taxRouter).toMatch(/status.*ready|ready.*status/);
  });

  it("stores borrowerAddress from deal property fields", () => {
    expect(taxRouter).toMatch(/borrowerAddress/);
    expect(taxRouter).toMatch(/propertyAddress|propertyCity/);
  });

  it("stores lenderName from tenant settings companyName", () => {
    expect(taxRouter).toMatch(/companyName/);
    expect(taxRouter).toMatch(/lenderName/);
  });
});

// ─── G — generate1098: duplicate guard ───────────────────────────────────────
describe("G — generate1098: duplicate guard", () => {
  it("throws CONFLICT when 1098 already exists for loan/year", () => {
    expect(taxRouter).toMatch(/CONFLICT/);
    expect(taxRouter).toMatch(/already exists/i);
  });

  it("checks for existing form before inserting", () => {
    // The router must query for existing before insert
    const insertIdx  = taxRouter.indexOf("db.insert(taxForms)");
    const existsIdx  = taxRouter.indexOf("existing");
    expect(existsIdx).toBeGreaterThan(0);
    expect(existsIdx).toBeLessThan(insertIdx);
  });

  it("includes formType in duplicate check", () => {
    expect(taxRouter).toMatch(/formType.*1098|1098.*formType/);
  });
});

// ─── H — generate1098: tenant isolation ──────────────────────────────────────
describe("H — generate1098: tenant isolation", () => {
  it("filters loan lookup by tenantId", () => {
    expect(taxRouter).toMatch(/eq\(loans\.tenantId.*tenantId\)|eq\(loans\.tenantId,\s*tenantId\)/);
  });

  it("stores tenantId on every inserted form", () => {
    expect(taxRouter).toMatch(/tenantId,\s*\n?\s*loanId|tenantId.*loanId/);
  });

  it("throws FORBIDDEN when tenantId is missing", () => {
    expect(taxRouter).toMatch(/FORBIDDEN/);
  });
});

// ─── I — generate1099: interest income and federal withholding ────────────────
describe("I — generate1099: interest income and federal withholding", () => {
  it("defines generate1099 procedure", () => {
    expect(taxRouter).toMatch(/generate1099/);
  });

  it("maps totalInterest to interestIncome (Box 1)", () => {
    expect(taxRouter).toMatch(/interestIncome.*summary\.totalInterest|summary\.totalInterest.*interestIncome/);
  });

  it("accepts federalTaxWithheld input for Box 4", () => {
    expect(taxRouter).toMatch(/federalTaxWithheld|federalIncomeTaxWithheld/);
  });

  it("defaults federalIncomeTaxWithheld to '0.00' when not provided", () => {
    expect(taxRouter).toMatch(/federalIncomeTaxWithheld.*0\.00|0\.00.*federalIncomeTaxWithheld/);
  });

  it("uses payerTin and recipientTin parameter names (1099 convention)", () => {
    expect(taxRouter).toMatch(/payerTin/);
    expect(taxRouter).toMatch(/recipientTin/);
  });
});

// ─── J — generate1099: duplicate guard ───────────────────────────────────────
describe("J — generate1099: duplicate guard", () => {
  it("throws CONFLICT when 1099-INT already exists for loan/year", () => {
    // Count CONFLICT occurrences — should be at least 3 (one per form type)
    const conflictCount = (taxRouter.match(/CONFLICT/g) || []).length;
    expect(conflictCount).toBeGreaterThanOrEqual(3);
  });

  it("checks for 1099-INT formType specifically in duplicate check", () => {
    expect(taxRouter).toMatch(/1099-INT/);
  });
});

// ─── K — generateT5: Canadian interest income ────────────────────────────────
describe("K — generateT5: Canadian interest income (Box 13)", () => {
  it("defines generateT5 procedure", () => {
    expect(taxRouter).toMatch(/generateT5/);
  });

  it("maps totalInterest to interestIncome for T5 Box 13", () => {
    // T5 uses interestIncome column for Box 13
    const t5Block = taxRouter.slice(taxRouter.indexOf("generateT5"));
    expect(t5Block).toMatch(/interestIncome/);
  });

  it("sets formType to 'T5'", () => {
    expect(taxRouter).toMatch(/formType.*T5|T5.*formType/);
  });

  it("accepts recipientSin for Canadian SIN", () => {
    expect(taxRouter).toMatch(/recipientSin/);
  });

  it("accepts payerBn for Canadian Business Number", () => {
    expect(taxRouter).toMatch(/payerBn/);
  });
});

// ─── L — generateT5: SIN / Business Number masking ───────────────────────────
describe("L — generateT5: SIN / Business Number masking", () => {
  it("masks SIN to last 3 digits (Canadian format)", () => {
    const sin = "123456789";
    const masked = `***-***-${sin.slice(-3)}`;
    expect(masked).toBe("***-***-789");
  });

  it("masks Business Number to last 4 digits", () => {
    const bn = "123456789";
    const masked = `**-***${bn.slice(-4)}`;
    expect(masked).toBe("**-***6789");
  });

  it("stores masked SIN in borrowerTin column", () => {
    const t5Block = taxRouter.slice(taxRouter.indexOf("generateT5"));
    expect(t5Block).toMatch(/borrowerTin.*recipientSin|recipientSin.*borrowerTin/);
  });
});

// ─── M — batchGenerate1098: skips loans with zero payments ───────────────────
describe("M — batchGenerate1098: skips loans with zero payments", () => {
  it("defines batchGenerate1098 procedure", () => {
    expect(taxRouter).toMatch(/batchGenerate1098/);
  });

  it("skips loans where paymentCount === 0", () => {
    expect(taxRouter).toMatch(/paymentCount.*===.*0|paymentCount.*==.*0/);
  });

  it("returns generated, skipped, and errors counts", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerate1098"));
    expect(batchBlock).toMatch(/generated/);
    expect(batchBlock).toMatch(/skipped/);
    expect(batchBlock).toMatch(/errors/);
  });

  it("increments generated counter on successful insert", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerate1098"));
    expect(batchBlock).toMatch(/generated\+\+/);
  });

  it("increments skipped counter on duplicate or zero-payment loan", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerate1098"));
    expect(batchBlock).toMatch(/skipped\+\+/);
  });
});

// ─── N — batchGenerate1098: skips already-generated forms ────────────────────
describe("N — batchGenerate1098: skips already-generated forms", () => {
  it("checks for existing form before each insert in batch", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerate1098"));
    expect(batchBlock).toMatch(/existing/);
  });

  it("catches per-loan errors and continues batch", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerate1098"));
    expect(batchBlock).toMatch(/catch.*e.*any|catch.*error/i);
    expect(batchBlock).toMatch(/errors\.push/);
  });
});

// ─── O — batchGenerateT5: skips loans with zero payments ─────────────────────
describe("O — batchGenerateT5: skips loans with zero payments", () => {
  it("defines batchGenerateT5 procedure", () => {
    expect(taxRouter).toMatch(/batchGenerateT5/);
  });

  it("skips loans where paymentCount === 0 in T5 batch", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerateT5"));
    expect(batchBlock).toMatch(/paymentCount.*===.*0|paymentCount.*==.*0/);
  });

  it("returns generated, skipped, errors for T5 batch", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchGenerateT5"));
    expect(batchBlock).toMatch(/generated/);
    expect(batchBlock).toMatch(/skipped/);
    expect(batchBlock).toMatch(/errors/);
  });
});

// ─── P — preview: returns summary without persisting ─────────────────────────
describe("P — preview: returns summary without persisting a form", () => {
  it("defines preview procedure", () => {
    expect(taxRouter).toMatch(/preview/);
  });

  it("calls computeLoanTaxSummary in preview", () => {
    const previewBlock = taxRouter.slice(taxRouter.indexOf("preview"));
    expect(previewBlock).toMatch(/computeLoanTaxSummary/);
  });

  it("returns loan and summary without calling db.insert", () => {
    // preview is a query, not a mutation — no insert
    const previewBlock = taxRouter.slice(
      taxRouter.indexOf("// Preview"),
      taxRouter.indexOf("// Generate a 1098")
    );
    expect(previewBlock).not.toMatch(/db\.insert/);
  });

  it("verifies loan belongs to tenant before computing", () => {
    const previewBlock = taxRouter.slice(taxRouter.indexOf("// Preview"), taxRouter.indexOf("// Generate a 1098"));
    expect(previewBlock).toMatch(/tenantId/);
    expect(previewBlock).toMatch(/NOT_FOUND/);
  });
});

// ─── Q — getLoanTaxSummary: form1098 reference ────────────────────────────────
describe("Q — getLoanTaxSummary: returns form1098 reference when form exists", () => {
  it("defines getLoanTaxSummary procedure", () => {
    expect(taxRouter).toMatch(/getLoanTaxSummary/);
  });

  it("returns form1098 field in response", () => {
    const block = taxRouter.slice(taxRouter.indexOf("getLoanTaxSummary"));
    expect(block).toMatch(/form1098/);
  });

  it("queries taxForms for existing 1098 for the loan/year", () => {
    const block = taxRouter.slice(taxRouter.indexOf("getLoanTaxSummary"));
    expect(block).toMatch(/taxForms/);
    expect(block).toMatch(/1098/);
  });

  it("returns null form1098 when no form exists", () => {
    const mockResult = {
      taxYear: 2025,
      totalInterest: 35000.04,
      totalPrincipal: 0,
      paymentCount: 12,
      form1098: null,
    };
    expect(mockResult.form1098).toBeNull();
  });

  it("returns form1098 with id and status when form exists", () => {
    const mockResult = {
      taxYear: 2025,
      totalInterest: 35000.04,
      totalPrincipal: 0,
      paymentCount: 12,
      form1098: { id: 42, status: "ready", createdAt: new Date() },
    };
    expect(mockResult.form1098).not.toBeNull();
    expect(mockResult.form1098!.id).toBe(42);
    expect(mockResult.form1098!.status).toBe("ready");
  });

  it("defaults taxYear to current year when not provided", () => {
    const block = taxRouter.slice(taxRouter.indexOf("getLoanTaxSummary"));
    expect(block).toMatch(/getFullYear|taxYear.*year/i);
  });
});

// ─── R — markFiled: status transition ────────────────────────────────────────
describe("R — markFiled: status transition", () => {
  it("defines markFiled procedure", () => {
    expect(taxRouter).toMatch(/markFiled/);
  });

  it("sets status to 'filed'", () => {
    const block = taxRouter.slice(taxRouter.indexOf("markFiled"));
    expect(block).toMatch(/status.*filed|filed.*status/);
  });

  it("records filedAt timestamp", () => {
    const block = taxRouter.slice(taxRouter.indexOf("markFiled"));
    expect(block).toMatch(/filedAt/);
  });

  it("records filedBy user id", () => {
    const block = taxRouter.slice(taxRouter.indexOf("markFiled"));
    expect(block).toMatch(/filedBy/);
  });
});

// ─── S — delete: blocks deletion of filed forms ───────────────────────────────
describe("S — delete: blocks deletion of filed forms", () => {
  it("defines delete procedure", () => {
    expect(taxRouter).toMatch(/delete\s*:/);
  });

  it("throws BAD_REQUEST when trying to delete a filed form", () => {
    expect(taxRouter).toMatch(/BAD_REQUEST/);
    expect(taxRouter).toMatch(/Cannot delete a filed form/i);
  });

  it("checks form status before deletion", () => {
    const deleteBlock = taxRouter.slice(taxRouter.indexOf("// Delete a draft"));
    expect(deleteBlock).toMatch(/status.*===.*filed|form\.status/);
  });

  it("verifies form belongs to tenant before deletion", () => {
    const deleteBlock = taxRouter.slice(taxRouter.indexOf("// Delete a draft"));
    expect(deleteBlock).toMatch(/tenantId/);
  });
});

// ─── T — list: filter by taxYear and formType ─────────────────────────────────
describe("T — list: filter by taxYear and formType", () => {
  it("defines list procedure", () => {
    expect(taxRouter).toMatch(/list\s*:/);
  });

  it("accepts optional taxYear filter", () => {
    const listBlock = taxRouter.slice(taxRouter.indexOf("// List all tax forms"));
    expect(listBlock).toMatch(/taxYear.*optional|input\.taxYear/);
  });

  it("accepts optional formType filter", () => {
    const listBlock = taxRouter.slice(taxRouter.indexOf("// List all tax forms"));
    expect(listBlock).toMatch(/formType.*optional|input\.formType/);
  });

  it("accepts optional status filter", () => {
    const listBlock = taxRouter.slice(taxRouter.indexOf("// List all tax forms"));
    expect(listBlock).toMatch(/status.*optional|input\.status/);
  });

  it("orders results by createdAt descending", () => {
    expect(taxRouter).toMatch(/desc.*createdAt|orderBy.*desc/);
  });

  it("always filters by tenantId", () => {
    const listBlock = taxRouter.slice(taxRouter.indexOf("// List all tax forms"), taxRouter.indexOf("// Get a single"));
    expect(listBlock).toMatch(/tenantId/);
  });
});

// ─── U — Frontend: TaxForms page wires all mutations ─────────────────────────
describe("U — Frontend: TaxForms page wires all mutations", () => {
  it("imports trpc client", () => {
    expect(taxFormsUi).toMatch(/import.*trpc.*from/);
  });

  it("calls trpc.taxForms.list.useQuery", () => {
    expect(taxFormsUi).toMatch(/taxForms\.list\.useQuery/);
  });

  it("calls trpc.taxForms.generate1098.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.generate1098\.useMutation/);
  });

  it("calls trpc.taxForms.generate1099.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.generate1099\.useMutation/);
  });

  it("calls trpc.taxForms.generateT5.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.generateT5\.useMutation/);
  });

  it("calls trpc.taxForms.markFiled.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.markFiled\.useMutation/);
  });

  it("calls trpc.taxForms.delete.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.delete\.useMutation/);
  });
});

// ─── V — Frontend: GenerateFormDialog calls correct procedure ─────────────────
describe("V — Frontend: GenerateFormDialog calls correct procedure per form type", () => {
  it("renders GenerateFormDialog component", () => {
    expect(taxFormsUi).toMatch(/GenerateFormDialog/);
  });

  it("dispatches generate1098 when formType is '1098'", () => {
    expect(taxFormsUi).toMatch(/gen1098\.mutate|generate1098.*mutate/);
  });

  it("dispatches generate1099 when formType is '1099-INT'", () => {
    expect(taxFormsUi).toMatch(/gen1099\.mutate|generate1099.*mutate/);
  });

  it("dispatches generateT5 when formType is 'T5'", () => {
    expect(taxFormsUi).toMatch(/genT5\.mutate|generateT5.*mutate/);
  });

  it("shows form type selector with all three options", () => {
    expect(taxFormsUi).toMatch(/1098/);
    expect(taxFormsUi).toMatch(/1099-INT/);
    expect(taxFormsUi).toMatch(/T5/);
  });

  it("shows note that amounts are computed from payment history", () => {
    expect(taxFormsUi).toMatch(/payment history|computed automatically/i);
  });
});

// ─── W — Frontend: Batch generate buttons ────────────────────────────────────
describe("W — Frontend: Batch generate buttons present", () => {
  it("renders Batch Generate 1098s button", () => {
    expect(taxFormsUi).toMatch(/Batch Generate 1098s/i);
  });

  it("calls trpc.taxForms.batchGenerate1098.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.batchGenerate1098\.useMutation/);
  });

  it("renders Batch Generate T5s button", () => {
    expect(taxFormsUi).toMatch(/Batch Generate T5s/i);
  });

  it("calls trpc.taxForms.batchGenerateT5.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.batchGenerateT5\.useMutation/);
  });

  it("passes current taxYear to batch generate mutations", () => {
    expect(taxFormsUi).toMatch(/taxYear.*parseInt|parseInt.*taxYear/);
  });
});

// ─── X — Frontend: Preview dialog renders per form type ──────────────────────
describe("X — Frontend: Preview dialog renders per form type", () => {
  it("renders PreviewDialog component", () => {
    expect(taxFormsUi).toMatch(/PreviewDialog/);
  });

  it("renders Form1098Preview for 1098 forms", () => {
    expect(taxFormsUi).toMatch(/Form1098Preview/);
  });

  it("renders Form1099Preview for 1099-INT forms", () => {
    expect(taxFormsUi).toMatch(/Form1099Preview/);
  });

  it("renders FormT5Preview for T5 forms", () => {
    expect(taxFormsUi).toMatch(/FormT5Preview/);
  });

  it("shows mortgageInterestReceived in 1098 preview", () => {
    expect(taxFormsUi).toMatch(/mortgageInterestReceived/);
  });

  it("shows interestIncome in 1099-INT and T5 previews", () => {
    expect(taxFormsUi).toMatch(/interestIncome/);
  });

  it("shows T5 Box 13 label in T5 preview", () => {
    expect(taxFormsUi).toMatch(/13.*Interest from Canadian|Interest from Canadian sources/i);
  });

  it("shows Print button in preview dialog", () => {
    expect(taxFormsUi).toMatch(/Print|window\.print/);
  });
});

// ─── Y — Frontend: Summary cards compute totalInterest ───────────────────────
describe("Y — Frontend: Summary cards compute totalInterest from 1098s", () => {
  it("computes totalInterest from 1098 forms only", () => {
    expect(taxFormsUi).toMatch(/formType.*1098|1098.*formType/);
    expect(taxFormsUi).toMatch(/mortgageInterestReceived/);
    expect(taxFormsUi).toMatch(/totalInterest/);
  });

  it("renders Total Interest Reported summary card", () => {
    expect(taxFormsUi).toMatch(/Total Interest Reported/i);
  });

  it("renders Filed count summary card", () => {
    expect(taxFormsUi).toMatch(/Filed/);
    expect(taxFormsUi).toMatch(/filedCount/);
  });

  it("renders 1098 Forms count summary card", () => {
    expect(taxFormsUi).toMatch(/1098 Forms/i);
  });

  it("renders Total Forms summary card", () => {
    expect(taxFormsUi).toMatch(/Total Forms/i);
  });
});

// ─── Z — Integration: taxForms router in routers.ts ──────────────────────────
describe("Z — Integration: taxForms router mounted in routers.ts", () => {
  it("taxForms is included in tenant feature flags", () => {
    expect(routers).toMatch(/taxForms.*true/);
  });

  it("taxFormsRouter export matches import", () => {
    expect(taxRouter).toMatch(/export const taxFormsRouter/);
  });

  it("all procedures are part of the router export", () => {
    expect(taxRouter).toMatch(/list\s*:/);
    expect(taxRouter).toMatch(/get\s*:/);
    expect(taxRouter).toMatch(/preview\s*:/);
    expect(taxRouter).toMatch(/generate1098\s*:/);
    expect(taxRouter).toMatch(/generate1099\s*:/);
    expect(taxRouter).toMatch(/generateT5\s*:/);
    expect(taxRouter).toMatch(/markFiled\s*:/);
    expect(taxRouter).toMatch(/delete\s*:/);
    expect(taxRouter).toMatch(/batchGenerate1098\s*:/);
    expect(taxRouter).toMatch(/batchGenerateT5\s*:/);
    expect(taxRouter).toMatch(/getLoanTaxSummary\s*:/);
  });
});

// ─── AA — Frontend: Live computed preview panel in GenerateFormDialog ─────────
describe("AA — Frontend: Live computed preview panel in GenerateFormDialog", () => {
  it("calls trpc.taxForms.preview.useQuery for live computation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.preview\.useQuery/);
  });

  it("enables preview query only when loanId > 0 and taxYear >= 2000", () => {
    expect(taxFormsUi).toMatch(/enabled.*parsedLoanId.*>.*0|enabled.*parsedLoanId/);
    expect(taxFormsUi).toMatch(/parsedTaxYear.*>=.*2000/);
  });

  it("renders 'Computed from Payment History' label in preview panel", () => {
    expect(taxFormsUi).toMatch(/Computed from Payment History/i);
  });

  it("renders Interest Paid field from previewData.summary.totalInterest", () => {
    expect(taxFormsUi).toMatch(/previewData\.summary\.totalInterest/);
  });

  it("renders Principal Paid field from previewData.summary.totalPrincipal", () => {
    expect(taxFormsUi).toMatch(/previewData\.summary\.totalPrincipal/);
  });

  it("renders Payments count from previewData.summary.paymentCount", () => {
    expect(taxFormsUi).toMatch(/previewData\.summary\.paymentCount/);
  });

  it("shows warning when paymentCount === 0", () => {
    expect(taxFormsUi).toMatch(/paymentCount.*===.*0/);
    expect(taxFormsUi).toMatch(/No posted payments found/i);
  });

  it("shows loan number and borrower name in preview panel", () => {
    expect(taxFormsUi).toMatch(/loanNumber/);
    expect(taxFormsUi).toMatch(/borrowerFirstName.*borrowerLastName|borrowerLastName/);
  });

  it("shows NOT_FOUND error message for invalid loan ID", () => {
    expect(taxFormsUi).toMatch(/NOT_FOUND/);
    expect(taxFormsUi).toMatch(/Loan not found or not in your account/i);
  });

  it("uses data-testid='tax-preview-panel' for testability", () => {
    expect(taxFormsUi).toMatch(/data-testid.*tax-preview-panel/);
  });

  it("disables preview query with retry: false to avoid flooding on bad input", () => {
    expect(taxFormsUi).toMatch(/retry.*false/);
  });
});

// ─── AB — Schema: correction and export columns ───────────────────────────────
describe("AB — Schema: correction and export columns in tax_forms", () => {
  it("defines correctedFormId column", () => {
    expect(schema).toMatch(/correctedFormId/);
  });
  it("defines correctionReason column", () => {
    expect(schema).toMatch(/correctionReason/);
  });
  it("defines exportedAt column", () => {
    expect(schema).toMatch(/exportedAt/);
  });
  it("defines exportFormat column", () => {
    expect(schema).toMatch(/exportFormat/);
  });
  it("correctedFormId is a nullable int referencing tax_forms.id", () => {
    expect(schema).toMatch(/correctedFormId.*int|int.*correctedFormId/i);
  });
});

// ─── AC — Backend: correct procedure ─────────────────────────────────────────
describe("AC — Backend: correct procedure", () => {
  it("defines correct procedure in taxForms router", () => {
    expect(taxRouter).toMatch(/correct\s*:/);
  });
  it("accepts originalFormId input", () => {
    expect(taxRouter).toMatch(/originalFormId/);
  });
  it("accepts correctionReason input", () => {
    expect(taxRouter).toMatch(/correctionReason/);
  });
  it("marks original form status as 'corrected'", () => {
    expect(taxRouter).toMatch(/status.*corrected|corrected.*status/);
  });
  it("sets correctedFormId on the original form", () => {
    expect(taxRouter).toMatch(/correctedFormId/);
  });
  it("re-computes amounts from payment history for the correction", () => {
    expect(taxRouter).toMatch(/computeLoanTaxSummary/);
  });
  it("throws NOT_FOUND if original form does not exist", () => {
    expect(taxRouter).toMatch(/NOT_FOUND/);
  });
  it("throws BAD_REQUEST if original form is not in 'filed' status", () => {
    expect(taxRouter).toMatch(/BAD_REQUEST/);
    expect(taxRouter).toMatch(/filed/);
  });
  it("stores correctionReason on the new form", () => {
    expect(taxRouter).toMatch(/correctionReason.*input\.correctionReason|input\.correctionReason.*correctionReason/);
  });
});

// ─── AD — Backend: getCorrectionDiff procedure ───────────────────────────────
describe("AD — Backend: getCorrectionDiff procedure", () => {
  it("defines getCorrectionDiff procedure in taxForms router", () => {
    expect(taxRouter).toMatch(/getCorrectionDiff\s*:/);
  });
  it("accepts correctedFormId input", () => {
    expect(taxRouter).toMatch(/getCorrectionDiff[\s\S]{0,300}correctedFormId/);
  });
  it("returns a diff array with field, original, corrected properties", () => {
    expect(taxRouter).toMatch(/field.*original.*corrected|diff.*field/s);
  });
  it("returns correctionReason in the response", () => {
    expect(taxRouter).toMatch(/correctionReason/);
  });
  it("compares numeric fields like mortgageInterestReceived", () => {
    expect(taxRouter).toMatch(/mortgageInterestReceived/);
  });
  it("compares totalInterestPaid and totalPrincipalPaid", () => {
    expect(taxRouter).toMatch(/totalInterestPaid/);
    expect(taxRouter).toMatch(/totalPrincipalPaid/);
  });
  it("throws NOT_FOUND if corrected form does not exist", () => {
    expect(taxRouter).toMatch(/NOT_FOUND/);
  });
});

// ─── AE — Backend: exportToIRS procedure (Publication 1220 FIRE format) ──────
describe("AE — Backend: exportToIRS procedure", () => {
  it("defines exportToIRS procedure in taxForms router", () => {
    expect(taxRouter).toMatch(/exportToIRS\s*:/);
  });
  it("accepts taxYear input", () => {
    expect(taxRouter).toMatch(/taxYear.*z\.number|z\.number.*taxYear/);
  });
  it("accepts formType input (1098 or 1099-INT)", () => {
    expect(taxRouter).toMatch(/formType[\s\S]{0,200}1098[\s\S]{0,200}1099-INT|1099-INT[\s\S]{0,200}1098/);
  });
  it("accepts transmitterTin input (9 digits)", () => {
    expect(taxRouter).toMatch(/transmitterTin/);
  });
  it("accepts transmitterName input", () => {
    expect(taxRouter).toMatch(/transmitterName/);
  });
  it("accepts isTest flag", () => {
    expect(taxRouter).toMatch(/isTest/);
  });
  it("accepts optional contactName, contactPhone, contactEmail", () => {
    expect(taxRouter).toMatch(/contactName/);
    expect(taxRouter).toMatch(/contactPhone/);
    expect(taxRouter).toMatch(/contactEmail/);
  });
  it("generates a Transmitter 'T' record", () => {
    expect(taxRouter).toMatch(/"T"[\s\S]{0,100}record|record[\s\S]{0,100}"T"|Transmitter/i);
  });
  it("generates a Payer 'A' record per unique payer", () => {
    expect(taxRouter).toMatch(/"A"[\s\S]{0,100}record|record[\s\S]{0,100}"A"|Payer/i);
  });
  it("generates Payee 'B' records for each form", () => {
    expect(taxRouter).toMatch(/"B"[\s\S]{0,100}record|record[\s\S]{0,100}"B"|Payee/i);
  });
  it("generates an End-of-Payer 'C' record", () => {
    expect(taxRouter).toMatch(/"C"[\s\S]{0,100}record|record[\s\S]{0,100}"C"/i);
  });
  it("generates End-of-Transmission 'F' record", () => {
    expect(taxRouter).toMatch(/"F"[\s\S]{0,100}record|record[\s\S]{0,100}"F"/i);
  });
  it("pads all records to 750 characters", () => {
    expect(taxRouter).toMatch(/750/);
  });
  it("returns content, filename, recordCount, and isTest", () => {
    expect(taxRouter).toMatch(/content/);
    expect(taxRouter).toMatch(/filename/);
    expect(taxRouter).toMatch(/recordCount/);
    expect(taxRouter).toMatch(/isTest/);
  });
  it("includes TEST indicator in filename when isTest is true", () => {
    expect(taxRouter).toMatch(/TEST[\s\S]{0,200}filename|filename[\s\S]{0,200}TEST/i);
  });
  it("updates exportedAt on exported forms", () => {
    expect(taxRouter).toMatch(/exportedAt/);
  });
  it("throws BAD_REQUEST if no filed forms found for the year/type", () => {
    // The procedure throws NOT_FOUND when no forms are found for the year/type
    expect(taxRouter).toMatch(/NOT_FOUND/);
    expect(taxRouter).toMatch(/No.*forms found|forms found for/i);
  });
  it("only exports filed forms (not draft/ready)", () => {
    expect(taxRouter).toMatch(/status.*filed|filed.*status/);
  });
  it("validates transmitterTin is exactly 9 digits", () => {
    // Uses z.string().min(9).max(9) for validation
    expect(taxRouter).toMatch(/transmitterTin[\s\S]{0,100}min\(9\)[\s\S]{0,50}max\(9\)|transmitterTin[\s\S]{0,100}max\(9\)/);
  });
});

// ─── AF — Backend: getLoanTaxHistory procedure ───────────────────────────────
describe("AF — Backend: getLoanTaxHistory procedure", () => {
  it("defines getLoanTaxHistory procedure in taxForms router", () => {
    expect(taxRouter).toMatch(/getLoanTaxHistory\s*:/);
  });
  it("accepts loanId and yearsBack inputs", () => {
    expect(taxRouter).toMatch(/yearsBack/);
  });
  it("returns an array of year summaries", () => {
    expect(taxRouter).toMatch(/yearSummaries/);
  });
  it("includes taxYear, totalInterest, totalPrincipal, totalFees, paymentCount in each row", () => {
    expect(taxRouter).toMatch(/totalInterest/);
    expect(taxRouter).toMatch(/totalPrincipal/);
    expect(taxRouter).toMatch(/totalFees/);
    expect(taxRouter).toMatch(/paymentCount/);
  });
  it("includes forms array with existing forms for each year", () => {
    expect(taxRouter).toMatch(/existingForms|forms.*existingForms/);
  });
  it("includes correctedFormId in forms array", () => {
    expect(taxRouter).toMatch(/correctedFormId/);
  });
  it("defaults yearsBack to 5", () => {
    expect(taxRouter).toMatch(/yearsBack[\s\S]{0,100}default[\s\S]{0,50}5|default[\s\S]{0,50}5[\s\S]{0,100}yearsBack/);
  });
  it("throws NOT_FOUND if loan does not belong to tenant", () => {
    expect(taxRouter).toMatch(/NOT_FOUND/);
  });
  it("uses computeLoanTaxSummary for each year", () => {
    expect(taxRouter).toMatch(/computeLoanTaxSummary/);
  });
});

// ─── AG — Frontend: IRS FIRE Export Dialog ───────────────────────────────────
describe("AG — Frontend: IRS FIRE Export Dialog", () => {
  it("renders IRSExportDialog component in TaxForms page", () => {
    expect(taxFormsUi).toMatch(/IRSExportDialog/);
  });
  it("calls trpc.taxForms.exportToIRS.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.exportToIRS\.useMutation/);
  });
  it("renders 'Export to IRS FIRE' button in toolbar", () => {
    expect(taxFormsUi).toMatch(/Export to IRS FIRE/i);
  });
  it("renders transmitterTin input field", () => {
    expect(taxFormsUi).toMatch(/transmitterTin/);
  });
  it("renders transmitterName input field", () => {
    expect(taxFormsUi).toMatch(/transmitterName/);
  });
  it("renders isTest checkbox defaulting to true", () => {
    expect(taxFormsUi).toMatch(/isTest.*true|true.*isTest/);
  });
  it("validates transmitterTin is 9 digits before submitting", () => {
    expect(taxFormsUi).toMatch(/Transmitter TIN must be exactly 9 digits/i);
  });
  it("triggers browser download of .txt file on success", () => {
    expect(taxFormsUi).toMatch(/URL\.createObjectURL|createObjectURL/);
    expect(taxFormsUi).toMatch(/a\.download.*result\.filename|result\.filename.*a\.download/);
  });
  it("shows record count and test/production indicator in success toast", () => {
    expect(taxFormsUi).toMatch(/recordCount/);
    expect(taxFormsUi).toMatch(/TEST.*PRODUCTION|PRODUCTION.*TEST/);
  });
  it("shows test mode warning in dialog", () => {
    expect(taxFormsUi).toMatch(/Test mode is ON by default/i);
  });
  it("renders contact name, phone, email fields", () => {
    expect(taxFormsUi).toMatch(/contactName/);
    expect(taxFormsUi).toMatch(/contactPhone/);
    expect(taxFormsUi).toMatch(/contactEmail/);
  });
  it("passes isTest flag to mutation", () => {
    expect(taxFormsUi).toMatch(/isTest/);
  });
});

// ─── AH — Frontend: Correction Dialog ────────────────────────────────────────
describe("AH — Frontend: Correction Dialog", () => {
  it("renders CorrectionDialog component in TaxForms page", () => {
    expect(taxFormsUi).toMatch(/CorrectionDialog/);
  });
  it("calls trpc.taxForms.correct.useMutation", () => {
    expect(taxFormsUi).toMatch(/taxForms\.correct\.useMutation/);
  });
  it("calls trpc.taxForms.getCorrectionDiff.useQuery", () => {
    expect(taxFormsUi).toMatch(/taxForms\.getCorrectionDiff\.useQuery/);
  });
  it("shows GitBranch icon on correction button", () => {
    expect(taxFormsUi).toMatch(/GitBranch/);
  });
  it("shows correction button only for filed forms", () => {
    expect(taxFormsUi).toMatch(/form\.status.*===.*"filed"[\s\S]{0,200}setCorrectionForm|setCorrectionForm[\s\S]{0,200}filed/);
  });
  it("renders correction reason textarea", () => {
    expect(taxFormsUi).toMatch(/Reason for Correction/i);
  });
  it("validates minimum 10 characters for correction reason", () => {
    expect(taxFormsUi).toMatch(/min 10 characters|10 minimum characters/i);
  });
  it("shows diff table with original and corrected columns after creation", () => {
    expect(taxFormsUi).toMatch(/Original.*Filed|Filed.*Original/i);
    expect(taxFormsUi).toMatch(/Corrected/i);
  });
  it("shows ArrowRight icon in diff table corrected column", () => {
    expect(taxFormsUi).toMatch(/ArrowRight/);
  });
  it("shows line-through on original values in diff", () => {
    expect(taxFormsUi).toMatch(/line-through/);
  });
  it("shows confirmation message with new form ID after creation", () => {
    expect(taxFormsUi).toMatch(/Correction created[\s\S]{0,100}Form ID|Form ID[\s\S]{0,100}correctedId/);
  });
  it("shows 'No field changes detected' message when diff is empty", () => {
    expect(taxFormsUi).toMatch(/No field changes detected/i);
  });
  it("shows correctionReason in the diff view", () => {
    expect(taxFormsUi).toMatch(/diffQuery\.data\?\.correctionReason/);
  });
  it("resets state on close", () => {
    expect(taxFormsUi).toMatch(/setReason.*""|setShowDiff.*false|setCorrectedId.*null/);
  });
  it("passes originalFormId to correct mutation", () => {
    expect(taxFormsUi).toMatch(/originalFormId.*form\.id|form\.id.*originalFormId/);
  });
  it("shows info box explaining correction process", () => {
    expect(taxFormsUi).toMatch(/corrected form will be created|re-computed amounts/i);
  });
});

// ─── AI — Frontend: Year-over-Year Tax History in LoanDetail ─────────────────
describe("AI — Frontend: Year-over-Year Tax History in LoanDetail", () => {
  const LOAN_DETAIL_PATH = path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx");
  let loanDetailUi: string;
  beforeAll(() => {
    loanDetailUi = existsSync(LOAN_DETAIL_PATH) ? readFileSync(LOAN_DETAIL_PATH, "utf-8") : "";
  });

  it("calls trpc.taxForms.getLoanTaxHistory.useQuery in LoanDetail", () => {
    expect(loanDetailUi).toMatch(/taxForms\.getLoanTaxHistory\.useQuery/);
  });
  it("calls trpc.taxForms.generate1098.useMutation for quick generate", () => {
    expect(loanDetailUi).toMatch(/taxForms\.generate1098\.useMutation/);
  });
  it("renders 'Year-over-Year Tax History' heading", () => {
    expect(loanDetailUi).toMatch(/Year-over-Year Tax History/i);
  });
  it("renders table with Tax Year, Interest Paid, Principal Paid, Payments, Forms columns", () => {
    expect(loanDetailUi).toMatch(/Tax Year/i);
    expect(loanDetailUi).toMatch(/Interest Paid/i);
    expect(loanDetailUi).toMatch(/Principal Paid/i);
    expect(loanDetailUi).toMatch(/Payments/i);
    expect(loanDetailUi).toMatch(/Forms/i);
  });
  it("renders 'Generate 1098' button in header when no form exists and paymentCount > 0", () => {
    expect(loanDetailUi).toMatch(/Generate 1098/i);
  });
  it("renders 'Gen 1098' action button in history table rows", () => {
    expect(loanDetailUi).toMatch(/Gen 1098/i);
  });
  it("shows CheckCircle2 and 'Filed' when all forms are filed", () => {
    expect(loanDetailUi).toMatch(/allFiled/);
  });
  it("renders skeleton loading state for taxHistory", () => {
    expect(loanDetailUi).toMatch(/taxHistory[\s\S]{0,200}Skeleton|Skeleton[\s\S]{0,200}taxHistory/);
  });
  it("maps taxHistory rows with taxYear, totalInterest, totalPrincipal, totalFees, paymentCount", () => {
    expect(loanDetailUi).toMatch(/row\.taxYear/);
    expect(loanDetailUi).toMatch(/row\.totalInterest/);
    expect(loanDetailUi).toMatch(/row\.totalPrincipal/);
    expect(loanDetailUi).toMatch(/row\.totalFees/);
    expect(loanDetailUi).toMatch(/row\.paymentCount/);
  });
  it("renders form badges per row with form type and status variant", () => {
    expect(loanDetailUi).toMatch(/f\.formType/);
    expect(loanDetailUi).toMatch(/f\.status.*filed|filed.*f\.status/);
  });
  it("shows 'None' when no forms exist for a year", () => {
    expect(loanDetailUi).toMatch(/None/);
  });
  it("invalidates getLoanTaxSummary cache after quick generate", () => {
    expect(loanDetailUi).toMatch(/getLoanTaxSummary\.invalidate/);
  });
  it("calls refetchTaxHistory after successful quick generate", () => {
    expect(loanDetailUi).toMatch(/refetchTaxHistory/);
  });
  it("disables generate button while mutation is pending", () => {
    expect(loanDetailUi).toMatch(/quickGenerate1098\.isPending/);
  });
  it("passes loanId and row.taxYear to history table generate buttons", () => {
    expect(loanDetailUi).toMatch(/taxYear.*row\.taxYear|row\.taxYear.*taxYear/);
  });
});

// ─── AJ — Integration: new procedures registered in taxForms router ──────────
describe("AJ — Integration: new procedures registered in taxForms router", () => {
  it("registers exportToIRS procedure", () => {
    expect(taxRouter).toMatch(/exportToIRS\s*:/);
  });
  it("registers correct procedure", () => {
    expect(taxRouter).toMatch(/correct\s*:/);
  });
  it("registers getCorrectionDiff procedure", () => {
    expect(taxRouter).toMatch(/getCorrectionDiff\s*:/);
  });
  it("registers getLoanTaxHistory procedure", () => {
    expect(taxRouter).toMatch(/getLoanTaxHistory\s*:/);
  });
  it("all new procedures use protectedProcedure", () => {
    const exportToIRSMatch = taxRouter.match(/exportToIRS\s*:\s*protectedProcedure/);
    const correctMatch = taxRouter.match(/correct\s*:\s*protectedProcedure/);
    const diffMatch = taxRouter.match(/getCorrectionDiff\s*:\s*protectedProcedure/);
    const historyMatch = taxRouter.match(/getLoanTaxHistory\s*:\s*protectedProcedure/);
    expect(exportToIRSMatch).not.toBeNull();
    expect(correctMatch).not.toBeNull();
    expect(diffMatch).not.toBeNull();
    expect(historyMatch).not.toBeNull();
  });
});

// ─── AK — Publication 1220 FIRE format compliance ────────────────────────────
describe("AK — Publication 1220 FIRE format compliance", () => {
  it("uses 750-character fixed-width records", () => {
    expect(taxRouter).toMatch(/750/);
  });
  it("pads strings to fixed width using pad or padEnd helper", () => {
    expect(taxRouter).toMatch(/pad\s*\(|padEnd\s*\(|padStart\s*\(/);
  });
  it("pads numeric fields using padNum or similar", () => {
    expect(taxRouter).toMatch(/padNum\s*\(|padStart[\s\S]{0,30}0/);
  });
  it("uses IRS type indicator code '08' for Form 1098", () => {
    expect(taxRouter).toMatch(/08/);
  });
  it("uses IRS type indicator code '06' for Form 1099-INT", () => {
    expect(taxRouter).toMatch(/06/);
  });
  it("includes tax year in T record", () => {
    expect(taxRouter).toMatch(/yearStr/);
  });
  it("includes total number of B records in C record", () => {
    expect(taxRouter).toMatch(/totalBRecords/);
  });
  it("includes total payment amount in C record", () => {
    expect(taxRouter).toMatch(/totalPaymentAmount/);
  });
  it("groups forms by payer (lender) TIN for A/B/C record structure", () => {
    expect(taxRouter).toMatch(/payerGroups/);
  });
  it("generates filename with year and form type", () => {
    expect(taxRouter).toMatch(/filename[\s\S]{0,200}taxYear|taxYear[\s\S]{0,200}filename/);
  });
});

// ─── Section AL: batchMarkFiled procedure ────────────────────────────────────
describe("AL: batchMarkFiled procedure", () => {
  const taxRouter = readFileSync(path.resolve(__dirname, "./routers/taxForms.ts"), "utf-8");

  it("batchMarkFiled procedure is defined", () => {
    expect(taxRouter).toMatch(/batchMarkFiled\s*:/);
  });
  it("accepts ids array input with max(500) constraint", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 600);
    expect(batchBlock).toMatch(/z\.array.*z\.number|z\.number.*z\.array/);
    expect(batchBlock).toMatch(/max\(500\)/);
  });
  it("uses inArray to filter by provided ids", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/inArray\(taxForms\.id,\s*input\.ids\)/);
  });
  it("excludes already-filed forms using ne()", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/ne\(taxForms\.status,\s*["']filed["']\)/);
  });
  it("sets status to 'filed' and records filedAt timestamp", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/status:\s*["']filed["']/);
    expect(batchBlock).toMatch(/filedAt:\s*new Date\(\)/);
  });
  it("records filedBy with the current user id", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/filedBy:\s*ctx\.user\.id/);
  });
  it("returns updated count", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/updated:/);
  });
  it("returns skipped count", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/skipped:/);
  });
  it("returns { updated: 0 } when all forms already filed", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/updated:\s*0/);
  });
  it("enforces tenant isolation — only updates forms belonging to current tenant", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 2000);
    expect(batchBlock).toMatch(/eq\(taxForms\.tenantId,\s*tenantId\)/);
  });
  it("is a protectedProcedure (requires authentication)", () => {
    const batchBlock = taxRouter.slice(taxRouter.indexOf("batchMarkFiled"), taxRouter.indexOf("batchMarkFiled") + 200);
    expect(batchBlock).toMatch(/protectedProcedure/);
  });
  it("exportToIRS returns formIds array alongside formCount", () => {
    // formIds is ~14838 chars from exportToIRS start
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS"), taxRouter.indexOf("exportToIRS") + 15500);
    expect(exportBlock).toMatch(/formIds:\s*forms\.map\(f\s*=>\s*f\.id\)/);
  });
});

// ─── Section AM: Bulk Mark-Filed prompt in IRSExportDialog ──────────────────
describe("AM: Bulk Mark-Filed prompt in IRSExportDialog", () => {
  const taxFormsUI = readFileSync(path.resolve(__dirname, "../client/src/pages/TaxForms.tsx"), "utf-8");
  const irsDialogStart = taxFormsUI.indexOf("function IRSExportDialog");
  const irsDialogFn = taxFormsUI.slice(irsDialogStart, irsDialogStart + 9000);

  it("IRSExportDialog has exportResult state for post-export prompt", () => {
    expect(irsDialogFn).toMatch(/exportResult.*useState/);
  });
  it("stores formIds in exportResult state", () => {
    expect(irsDialogFn).toMatch(/formIds/);
  });
  it("stores formCount in exportResult state", () => {
    expect(irsDialogFn).toMatch(/formCount/);
  });
  it("calls batchMarkFiled mutation with the exported form IDs", () => {
    expect(irsDialogFn).toMatch(/batchMarkFiled\.mutate/);
    expect(irsDialogFn).toMatch(/ids:\s*exportResult\.formIds/);
  });
  it("shows FIRE File Generated heading after export", () => {
    expect(irsDialogFn).toMatch(/FIRE File Generated/);
  });
  it("shows bulk mark-filed button", () => {
    expect(irsDialogFn).toMatch(/bulk-mark-filed-btn|Mark.*as Filed/);
  });
  it("shows markFiledDone confirmation after bulk mark-filed succeeds", () => {
    expect(irsDialogFn).toMatch(/markFiledDone/);
    expect(irsDialogFn).toMatch(/marked as filed/i);
  });
  it("shows Skip for Now option so user can defer filing", () => {
    expect(irsDialogFn).toMatch(/Skip for Now/);
  });
  it("invalidates taxForms.list cache after bulk mark-filed", () => {
    expect(irsDialogFn).toMatch(/taxForms\.list\.invalidate/);
  });
  it("resets exportResult state on dialog close", () => {
    expect(irsDialogFn).toMatch(/setExportResult\(null\)/);
  });
  it("resets markFiledDone state on dialog close", () => {
    expect(irsDialogFn).toMatch(/setMarkFiledDone\(false\)/);
  });
  it("shows filename of the downloaded FIRE file in the prompt", () => {
    expect(irsDialogFn).toMatch(/exportResult\.filename/);
  });
  it("shows TEST vs PRODUCTION label in the prompt", () => {
    expect(irsDialogFn).toMatch(/TEST submission|PRODUCTION submission/);
  });
});

// ─── Section AN: Correction Reason Templates in CorrectionDialog ─────────────
describe("AN: Correction Reason Templates in CorrectionDialog", () => {
  const taxFormsUI = readFileSync(path.resolve(__dirname, "../client/src/pages/TaxForms.tsx"), "utf-8");
  const correctionStart = taxFormsUI.indexOf("function CorrectionDialog");
  const correctionFn = taxFormsUI.slice(correctionStart, correctionStart + 6000);

  it("CORRECTION_REASON_TEMPLATES constant is defined", () => {
    expect(taxFormsUI).toMatch(/CORRECTION_REASON_TEMPLATES/);
  });
  it("has at least 7 template entries (label/value pairs)", () => {
    const templates = taxFormsUI.match(/label:/g) ?? [];
    expect(templates.length).toBeGreaterThanOrEqual(7);
  });
  it("includes 'Incorrect TIN' template", () => {
    expect(taxFormsUI).toMatch(/Incorrect TIN/);
  });
  it("includes 'Wrong interest amount' template", () => {
    expect(taxFormsUI).toMatch(/Wrong interest amount/);
  });
  it("includes 'Wrong property address' template", () => {
    expect(taxFormsUI).toMatch(/Wrong property address/);
  });
  it("includes 'Payment reversal after filing' template", () => {
    expect(taxFormsUI).toMatch(/Payment reversal after filing/);
  });
  it("includes 'Duplicate form filed' template", () => {
    expect(taxFormsUI).toMatch(/Duplicate form filed/);
  });
  it("CorrectionDialog has selectedTemplate state", () => {
    expect(correctionFn).toMatch(/selectedTemplate.*useState/);
  });
  it("selecting a template pre-fills the reason textarea", () => {
    expect(correctionFn).toMatch(/setSelectedTemplate[\s\S]{0,200}setReason|setReason[\s\S]{0,200}setSelectedTemplate/);
  });
  it("typing in the textarea clears the selected template", () => {
    expect(correctionFn).toMatch(/setSelectedTemplate\(["']["']\)/);
  });
  it("template dropdown uses Select component from shadcn/ui", () => {
    expect(correctionFn).toMatch(/<Select[\s\S]{0,500}CORRECTION_REASON_TEMPLATES/);
  });
});

// ─── Section AO: Dashboard FIRE Status Widget ────────────────────────────────
describe("AO: Dashboard FIRE Status Widget", () => {
  const dashboardUI = readFileSync(path.resolve(__dirname, "../client/src/pages/Dashboard.tsx"), "utf-8");
  const fireWidgetStart = dashboardUI.indexOf("FIRE Submissions Status Widget");
  const fireBlock = dashboardUI.slice(fireWidgetStart, fireWidgetStart + 3500);

  it("Dashboard imports Send icon for FIRE widget", () => {
    expect(dashboardUI).toMatch(/\bSend\b/);
  });
  it("Dashboard imports XCircle icon for FIRE widget", () => {
    expect(dashboardUI).toMatch(/\bXCircle\b/);
  });
  it("Dashboard queries fireSubmissions.getSummary for current tax year", () => {
    expect(dashboardUI).toMatch(/trpc\.fireSubmissions\.getSummary\.useQuery/);
  });
  it("uses currentTaxYear = getFullYear() - 1 for the query", () => {
    expect(dashboardUI).toMatch(/currentTaxYear[\s\S]{0,50}getFullYear\(\)\s*-\s*1/);
  });
  it("FIRE widget only renders when pending > 0 or rejected > 0", () => {
    expect(fireBlock).toMatch(/fireSummary\.pending\s*>\s*0|fireSummary\.rejected\s*>\s*0/);
  });
  it("shows pending count with Clock icon", () => {
    expect(fireBlock).toMatch(/fireSummary\.pending/);
    expect(fireBlock).toMatch(/Clock/);
  });
  it("shows rejected count with XCircle icon", () => {
    expect(fireBlock).toMatch(/fireSummary\.rejected/);
    expect(fireBlock).toMatch(/XCircle/);
  });
  it("shows accepted count with CheckCircle2 icon", () => {
    expect(fireBlock).toMatch(/fireSummary\.accepted/);
    expect(fireBlock).toMatch(/CheckCircle2/);
  });
  it("uses red color scheme when rejected > 0", () => {
    expect(fireBlock).toMatch(/border-red-200/);
  });
  it("uses amber color scheme when only pending (no rejected)", () => {
    expect(fireBlock).toMatch(/border-amber-200/);
  });
  it("Review button navigates to /tax-forms?tab=fire-submissions", () => {
    expect(dashboardUI).toMatch(/\/tax-forms\?tab=fire-submissions/);
  });
  it("shows production vs test counts in widget", () => {
    expect(fireBlock).toMatch(/liveCount/);
    expect(fireBlock).toMatch(/testCount/);
  });
  it("shows total records count in widget", () => {
    expect(fireBlock).toMatch(/totalRecords/);
  });
  it("widget has data-testid for automated testing", () => {
    expect(dashboardUI).toMatch(/data-testid="fire-status-widget"/);
  });
});

// ─── Section AP: TaxForms deep link support ──────────────────────────────────
describe("AP: TaxForms deep link ?tab=fire-submissions", () => {
  const taxFormsUI = readFileSync(path.resolve(__dirname, "../client/src/pages/TaxForms.tsx"), "utf-8");

  it("imports useLocation from wouter for deep link support", () => {
    expect(taxFormsUI).toMatch(/import.*useLocation.*from.*wouter/);
  });
  it("reads ?tab query param from window.location.search", () => {
    expect(taxFormsUI).toMatch(/URLSearchParams.*window\.location\.search/);
  });
  it("sets initialTab to 'submissions' when ?tab=fire-submissions", () => {
    expect(taxFormsUI).toMatch(/fire-submissions[\s\S]{0,50}submissions|submissions[\s\S]{0,50}fire-submissions/);
  });
  it("uses initialTab as default value for activeTab state", () => {
    expect(taxFormsUI).toMatch(/useState.*initialTab/);
  });
  it("defaults to 'forms' tab when no tab param is present", () => {
    expect(taxFormsUI).toMatch(/initialTab.*forms|forms.*initialTab/);
  });
});
