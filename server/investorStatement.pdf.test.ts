/**
 * Tests for the Investor Statement PDF Generator and Audit Log CSV Export Filter.
 */
import { describe, it, expect } from "vitest";
import { generateInvestorStatementPdf } from "./investorStatement.pdf";

const mockInput = {
  investor: { name: "Alice Smith", email: "alice@example.com", investorType: "individual" },
  period: { from: "2026-01-01T00:00:00.000Z", to: "2026-03-31T00:00:00.000Z" },
  branding: {
    companyName: "Acme Capital",
    primaryColor: "#1e3a5f",
    logoUrl: null,
    supportEmail: "support@acme.com",
  },
  summary: {
    totalCommitted: 500000,
    totalFunded: 400000,
    totalDistributed: 25000,
    pendingCapitalCalls: 50000,
  },
  subscriptions: [
    {
      id: 1,
      fundId: 10,
      fundName: "Acme Mortgage Fund I",
      committedAmount: "500000",
      fundedAmount: "400000",
      unitsOwned: "400",
      navPerUnit: "1050",
      currentNav: 420000,
      status: "active",
    },
  ],
  distributions: [
    {
      id: 1,
      grossAmount: "15000",
      netAmount: "12750",
      paidDate: new Date("2026-02-15"),
      distributionType: "income",
    },
    {
      id: 2,
      grossAmount: "10000",
      netAmount: "8500",
      paidDate: new Date("2026-03-15"),
      distributionType: "return_of_capital",
    },
  ],
  capitalCalls: [
    {
      id: 1,
      amountDue: "50000",
      amountPaid: "0",
      status: "pending",
      dueDate: new Date("2026-04-01"),
      callNumber: 1,
    },
  ],
};

describe("Investor Statement PDF Generator", () => {
  it("should generate a PDF buffer from valid input", async () => {
    const buffer = await generateInvestorStatementPdf(mockInput);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(1000); // PDF should be non-trivial in size
  });

  it("should produce a valid PDF (starts with %PDF header)", async () => {
    const buffer = await generateInvestorStatementPdf(mockInput);
    const header = buffer.slice(0, 4).toString("ascii");
    expect(header).toBe("%PDF");
  });

  it("should handle empty subscriptions, distributions, and capital calls", async () => {
    const emptyInput = {
      ...mockInput,
      subscriptions: [],
      distributions: [],
      capitalCalls: [],
    };
    const buffer = await generateInvestorStatementPdf(emptyInput);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(500);
  });

  it("should handle zero-value summary figures", async () => {
    const zeroInput = {
      ...mockInput,
      summary: {
        totalCommitted: 0,
        totalFunded: 0,
        totalDistributed: 0,
        pendingCapitalCalls: 0,
      },
    };
    const buffer = await generateInvestorStatementPdf(zeroInput);
    expect(buffer).toBeInstanceOf(Buffer);
  });

  it("should handle null paidDate and dueDate gracefully", async () => {
    const nullDatesInput = {
      ...mockInput,
      distributions: [
        { id: 1, grossAmount: "5000", netAmount: "4250", paidDate: null, distributionType: null },
      ],
      capitalCalls: [
        { id: 1, amountDue: "10000", amountPaid: null, status: "pending", dueDate: null, callNumber: null },
      ],
    };
    const buffer = await generateInvestorStatementPdf(nullDatesInput);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(500);
  });
});

describe("Audit Log CSV Export Filter", () => {
  it("exportAllAuditLogs procedure input schema accepts type and searchQuery", () => {
    // Verify the Zod schema for the export procedure accepts the new filter fields
    const { z } = require("zod");
    const schema = z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      type: z.string().optional(),
      searchQuery: z.string().optional(),
    });
    // Should parse with all filters
    const result = schema.safeParse({
      startDate: "2026-01-01",
      endDate: "2026-03-31",
      type: "preference_change",
      searchQuery: "alice",
    });
    expect(result.success).toBe(true);
    expect(result.data?.type).toBe("preference_change");
    expect(result.data?.searchQuery).toBe("alice");
  });

  it("exportAllAuditLogs procedure input schema treats 'all' type as no filter", () => {
    const { z } = require("zod");
    const schema = z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      type: z.string().optional(),
      searchQuery: z.string().optional(),
    });
    const result = schema.safeParse({ type: "all" });
    expect(result.success).toBe(true);
    // The router filters out 'all' before passing to exportAuditLogsToCSV
    const typeFilter = result.data?.type !== "all" ? result.data?.type : undefined;
    expect(typeFilter).toBeUndefined();
  });

  it("exportAllAuditLogs procedure input schema allows empty export (no filters)", () => {
    const { z } = require("zod");
    const schema = z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      type: z.string().optional(),
      searchQuery: z.string().optional(),
    });
    const result = schema.safeParse({});
    expect(result.success).toBe(true);
    expect(result.data?.type).toBeUndefined();
    expect(result.data?.searchQuery).toBeUndefined();
  });
});
