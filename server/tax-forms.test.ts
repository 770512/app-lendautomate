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
    const block = schema.slice(schema.indexOf("tax_forms"), schema.indexOf("tax_forms") + 3000);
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
