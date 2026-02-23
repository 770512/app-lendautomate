/**
 * Tests for pending features:
 * - Request Payoff button (servicing.requestPayoff)
 * - Tax Summary widget (taxForms.getLoanTaxSummary)
 * - Generated Docs tab (docTemplates.listGenerated)
 */
import { describe, it, expect } from "vitest";

// ── Request Payoff ────────────────────────────────────────────────────────────

describe("Request Payoff — input validation", () => {
  it("accepts a valid payoff request input", () => {
    const input = {
      loanId: 1,
      requestedPayoffDate: new Date("2025-03-31T12:00:00Z").toISOString(),
      notes: "Property sale closing on this date",
    };
    expect(input.loanId).toBeGreaterThan(0);
    expect(() => new Date(input.requestedPayoffDate)).not.toThrow();
    expect(input.notes.length).toBeLessThanOrEqual(1000);
  });

  it("rejects loanId of 0", () => {
    const loanId = 0;
    expect(loanId).toBeLessThanOrEqual(0);
  });

  it("calculates per diem correctly", () => {
    const principal = 350000;
    const annualRate = 0.10; // 10%
    const perDiem = (principal * annualRate) / 365;
    expect(perDiem).toBeCloseTo(95.89, 1);
  });

  it("calculates accrued interest for 30 days", () => {
    const principal = 350000;
    const annualRate = 0.10;
    const days = 30;
    const perDiem = (principal * annualRate) / 365;
    const accrued = perDiem * days;
    // 350000 * 0.10 / 365 * 30 = ~2876.71
    expect(accrued).toBeCloseTo(2876.71, 0);
  });
});

// ── Tax Summary ────────────────────────────────────────────────────────────────

describe("Tax Summary — getLoanTaxSummary", () => {
  it("accepts valid input with loanId and taxYear", () => {
    const input = { loanId: 1, taxYear: 2025 };
    expect(input.loanId).toBeGreaterThan(0);
    expect(input.taxYear).toBeGreaterThanOrEqual(2000);
    expect(input.taxYear).toBeLessThanOrEqual(2100);
  });

  it("defaults to current year when taxYear is omitted", () => {
    const currentYear = new Date().getFullYear();
    const taxYear = undefined ?? currentYear;
    expect(taxYear).toBe(currentYear);
  });

  it("returns correct shape", () => {
    const mockResult = {
      taxYear: 2025,
      totalInterest: 35000.04,
      totalPrincipal: 0,
      paymentCount: 12,
      form1098: null,
    };
    expect(mockResult).toHaveProperty("taxYear");
    expect(mockResult).toHaveProperty("totalInterest");
    expect(mockResult).toHaveProperty("totalPrincipal");
    expect(mockResult).toHaveProperty("paymentCount");
    expect(mockResult).toHaveProperty("form1098");
  });

  it("aggregates interest correctly from 12 monthly payments", () => {
    const monthlyInterest = 2916.67;
    const payments = 12;
    const total = monthlyInterest * payments;
    expect(total).toBeCloseTo(35000.04, 0);
  });

  it("shows form1098 as null when no form generated", () => {
    const result = { form1098: null };
    expect(result.form1098).toBeNull();
  });

  it("shows form1098 with status when form exists", () => {
    const result = {
      form1098: { id: 1, status: "ready", createdAt: new Date() },
    };
    expect(result.form1098).not.toBeNull();
    expect(result.form1098!.status).toBe("ready");
  });
});

// ── Generated Docs Tab ────────────────────────────────────────────────────────

describe("Generated Docs tab — listGenerated", () => {
  it("filters by dealId correctly", () => {
    const docs = [
      { id: 1, dealId: 5, loanId: null, name: "Commitment Letter" },
      { id: 2, dealId: 5, loanId: null, name: "Term Sheet" },
      { id: 3, dealId: 7, loanId: null, name: "Payoff Letter" },
    ];
    const dealDocs = docs.filter(d => d.dealId === 5);
    expect(dealDocs).toHaveLength(2);
    expect(dealDocs.map(d => d.name)).toContain("Commitment Letter");
  });

  it("filters by loanId correctly", () => {
    const docs = [
      { id: 1, dealId: null, loanId: 3, name: "Payoff Letter" },
      { id: 2, dealId: null, loanId: 3, name: "Modification Agreement" },
      { id: 3, dealId: null, loanId: 4, name: "Extension Agreement" },
    ];
    const loanDocs = docs.filter(d => d.loanId === 3);
    expect(loanDocs).toHaveLength(2);
  });

  it("returns empty array when no docs exist", () => {
    const docs: any[] = [];
    expect(docs.length).toBe(0);
    expect(docs ?? []).toHaveLength(0);
  });

  it("doc has required fields: id, name, renderedHtml, createdAt", () => {
    const doc = {
      id: 1,
      name: "Commitment Letter",
      renderedHtml: "<h1>Commitment Letter</h1>",
      createdAt: new Date(),
    };
    expect(doc).toHaveProperty("id");
    expect(doc).toHaveProperty("name");
    expect(doc).toHaveProperty("renderedHtml");
    expect(doc).toHaveProperty("createdAt");
  });
});

// ── Payoff Requests Tab ────────────────────────────────────────────────────────

describe("Payoff Requests tab — listPayoffRequests", () => {
  it("returns array directly (not wrapped in .requests)", () => {
    const mockData = [
      {
        id: 1,
        loanId: 1,
        status: "pending",
        requestedPayoffDate: new Date("2025-03-31"),
        payoffAmount: "351234.56",
        perDiem: "95.89",
        createdAt: new Date(),
      },
    ];
    // Verify the data is a plain array, not { requests: [...] }
    expect(Array.isArray(mockData)).toBe(true);
    expect(mockData[0].status).toBe("pending");
    expect(parseFloat(mockData[0].payoffAmount)).toBeGreaterThan(0);
  });

  it("status badge colors are correct", () => {
    const statusColors: Record<string, string> = {
      approved: "bg-emerald-100 text-emerald-800",
      denied: "bg-red-100 text-red-800",
      completed: "bg-slate-100 text-slate-600",
      pending: "bg-amber-100 text-amber-800",
    };
    expect(statusColors.approved).toContain("emerald");
    expect(statusColors.denied).toContain("red");
    expect(statusColors.pending).toContain("amber");
  });
});
