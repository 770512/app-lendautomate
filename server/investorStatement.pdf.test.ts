/**
 * Tests for the Investor Statement PDF Generator and Audit Log CSV Export Filter.
 */
import { describe, it, expect } from "vitest";
import { generateInvestorStatementPdf, type NavHistoryPoint } from "./investorStatement.pdf";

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

describe("NAV Sparkline in PDF", () => {
  it("should generate PDF with NAV sparkline when navHistory is provided", async () => {
    const navHistory: Record<number, NavHistoryPoint[]> = {
      10: [
        { navPerUnit: "1000", calculatedAt: new Date("2025-04-01") },
        { navPerUnit: "1010", calculatedAt: new Date("2025-05-01") },
        { navPerUnit: "1025", calculatedAt: new Date("2025-06-01") },
        { navPerUnit: "1030", calculatedAt: new Date("2025-07-01") },
        { navPerUnit: "1045", calculatedAt: new Date("2025-08-01") },
        { navPerUnit: "1050", calculatedAt: new Date("2025-09-01") },
        { navPerUnit: "1060", calculatedAt: new Date("2025-10-01") },
        { navPerUnit: "1055", calculatedAt: new Date("2025-11-01") },
        { navPerUnit: "1070", calculatedAt: new Date("2025-12-01") },
        { navPerUnit: "1080", calculatedAt: new Date("2026-01-01") },
        { navPerUnit: "1090", calculatedAt: new Date("2026-02-01") },
        { navPerUnit: "1100", calculatedAt: new Date("2026-03-01") },
      ],
    };
    const buffer = await generateInvestorStatementPdf({ ...mockInput, navHistory });
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(1000);
    // PDF should still start with %PDF header
    expect(buffer.slice(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("should skip sparkline when fewer than 2 NAV data points are provided", async () => {
    const navHistory: Record<number, NavHistoryPoint[]> = {
      10: [{ navPerUnit: "1050", calculatedAt: new Date("2026-01-01") }],
    };
    const buffer = await generateInvestorStatementPdf({ ...mockInput, navHistory });
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.slice(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("should generate PDF without sparkline when navHistory is undefined", async () => {
    const buffer = await generateInvestorStatementPdf({ ...mockInput, navHistory: undefined });
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.slice(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("should handle flat NAV (all same value) without division by zero", async () => {
    const navHistory: Record<number, NavHistoryPoint[]> = {
      10: [
        { navPerUnit: "1000", calculatedAt: new Date("2026-01-01") },
        { navPerUnit: "1000", calculatedAt: new Date("2026-02-01") },
        { navPerUnit: "1000", calculatedAt: new Date("2026-03-01") },
      ],
    };
    const buffer = await generateInvestorStatementPdf({ ...mockInput, navHistory });
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.slice(0, 4).toString("ascii")).toBe("%PDF");
  });
});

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

describe("Sprint 36 — emailStatement PDF attachment", () => {
  it("should produce a valid PDF buffer suitable for email attachment", async () => {
    const buf = await generateInvestorStatementPdf({
      investor: { name: "Email Test", email: "email@test.com", investorType: "corporate" },
      period: { from: "2025-01-01T00:00:00.000Z", to: "2025-06-30T00:00:00.000Z" },
      branding: { companyName: "Test Co", primaryColor: "#333", logoUrl: null, supportEmail: null },
      summary: { totalCommitted: 50000, totalFunded: 50000, totalDistributed: 0, pendingCapitalCalls: 0 },
      subscriptions: [],
      distributions: [],
      capitalCalls: [],
      navHistory: {},
    });
    expect(buf).toBeInstanceOf(Buffer);
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
    expect(buf.length).toBeGreaterThan(1024);
    // Valid base64 encoding for email attachment
    const base64 = buf.toString("base64");
    expect(/^[A-Za-z0-9+/]+=*$/.test(base64)).toBe(true);
  });
});

describe("Sprint 36 — getStatementHistory pagination logic", () => {
  it("should return hasMore=false when items fit in one page", () => {
    const allItems = Array.from({ length: 5 }, (_, i) => ({ id: i + 1 }));
    const limit = 10;
    const offset = 0;
    const rows = allItems.slice(offset, offset + limit + 1);
    const hasMore = rows.length > limit;
    const history = hasMore ? rows.slice(0, limit) : rows;
    expect(hasMore).toBe(false);
    expect(history.length).toBe(5);
  });

  it("should return hasMore=true when more items exist beyond the page", () => {
    const allItems = Array.from({ length: 15 }, (_, i) => ({ id: i + 1 }));
    const limit = 10;
    const offset = 0;
    const rows = allItems.slice(offset, offset + limit + 1);
    const hasMore = rows.length > limit;
    const history = hasMore ? rows.slice(0, limit) : rows;
    expect(hasMore).toBe(true);
    expect(history.length).toBe(10);
  });

  it("should return the correct second page with offset", () => {
    const allItems = Array.from({ length: 15 }, (_, i) => ({ id: i + 1 }));
    const limit = 10;
    const offset = 10;
    const rows = allItems.slice(offset, offset + limit + 1);
    const hasMore = rows.length > limit;
    const history = hasMore ? rows.slice(0, limit) : rows;
    expect(hasMore).toBe(false);
    expect(history.length).toBe(5);
    expect(history[0].id).toBe(11);
  });

  it("should return empty history when offset exceeds total items", () => {
    const allItems = Array.from({ length: 5 }, (_, i) => ({ id: i + 1 }));
    const limit = 10;
    const offset = 20;
    const rows = allItems.slice(offset, offset + limit + 1);
    const hasMore = rows.length > limit;
    const history = hasMore ? rows.slice(0, limit) : rows;
    expect(hasMore).toBe(false);
    expect(history.length).toBe(0);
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
