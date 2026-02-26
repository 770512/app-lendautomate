/**
 * Sprint 38 tests:
 * 1. getFeeReminderLog — dateFrom / dateTo params accepted in schema
 * 2. getFeeReceiptLog — search / statusFilter / dateFrom / dateTo params accepted in schema
 * 3. Stat bar computation logic (pure function)
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

const mockCtx = (tenantId: number | null = 1) => ({
  user: { id: 1, tenantId, role: "admin" as const, name: "Test", email: "t@t.com", openId: "x" },
  req: {} as any,
  res: {} as any,
});

// ── 1. getFeeReminderLog schema includes dateFrom/dateTo ─────────────────────
describe("Sprint 38 — getFeeReminderLog date range params", () => {
  it("getFeeReminderLog procedure exists in productFeeDefaults router", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["productFeeDefaults.getFeeReminderLog"]).toBeDefined();
  });

  it("getFeeReminderLog procedure is a query type", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReminderLog"];
    expect(proc._def.type).toBe("query");
  });

  it("getFeeReminderLog input schema accepts dateFrom and dateTo fields", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReminderLog"];
    // Parse a valid input with date range — should not throw
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({
      limit: 10,
      offset: 0,
      dateFrom: "2024-01-01",
      dateTo: "2026-12-31",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReminderLog input schema accepts statusFilter with date range", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReminderLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({
      limit: 10,
      offset: 0,
      statusFilter: "sent",
      dateFrom: "2025-01-01",
      dateTo: "2025-12-31",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReminderLog input schema accepts all filter params together", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReminderLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({
      limit: 10,
      offset: 0,
      search: "LOAN-001",
      statusFilter: "failed",
      dateFrom: "2025-01-01",
      dateTo: "2025-06-30",
    });
    expect(result.success).toBe(true);
  });
});

// ── 2. getFeeReceiptLog search/status/date parity ────────────────────────────
describe("Sprint 38 — getFeeReceiptLog search and date range params", () => {
  it("getFeeReceiptLog procedure exists in productFeeDefaults router", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["productFeeDefaults.getFeeReceiptLog"]).toBeDefined();
  });

  it("getFeeReceiptLog input schema accepts search param", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReceiptLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({ limit: 10, offset: 0, search: "LOAN-001" });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog input schema accepts statusFilter=sent", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReceiptLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({ limit: 10, offset: 0, statusFilter: "sent" });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog input schema accepts statusFilter=failed", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReceiptLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({ limit: 10, offset: 0, statusFilter: "failed" });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog input schema accepts dateFrom and dateTo", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReceiptLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({
      limit: 10,
      offset: 0,
      dateFrom: "2024-01-01",
      dateTo: "2026-12-31",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog input schema accepts all filter params combined", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReceiptLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({
      limit: 5,
      offset: 0,
      search: "borrower",
      statusFilter: "all",
      dateFrom: "2025-01-01",
      dateTo: "2025-06-30",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog is a query type", () => {
    const procedures = (appRouter as any)._def.procedures;
    const proc = procedures["productFeeDefaults.getFeeReceiptLog"];
    expect(proc._def.type).toBe("query");
  });
});

// ── 3. Stat bar computation (pure logic) ─────────────────────────────────────
describe("Sprint 38 — Reminder Log stat bar computation", () => {
  function computeStats(entries: { sent: boolean }[]) {
    const total = entries.length;
    const sent = entries.filter(r => r.sent).length;
    const failed = total - sent;
    const rate = total > 0 ? Math.round((sent / total) * 100) : 0;
    return { total, sent, failed, rate };
  }

  it("computes 100% success rate for all-sent entries", () => {
    const stats = computeStats([{ sent: true }, { sent: true }, { sent: true }]);
    expect(stats.sent).toBe(3);
    expect(stats.failed).toBe(0);
    expect(stats.rate).toBe(100);
  });

  it("computes 0% success rate for all-failed entries", () => {
    const stats = computeStats([{ sent: false }, { sent: false }]);
    expect(stats.sent).toBe(0);
    expect(stats.failed).toBe(2);
    expect(stats.rate).toBe(0);
  });

  it("computes correct mixed rate (3 sent, 1 failed = 75%)", () => {
    const stats = computeStats([
      { sent: true }, { sent: true }, { sent: true }, { sent: false },
    ]);
    expect(stats.sent).toBe(3);
    expect(stats.failed).toBe(1);
    expect(stats.rate).toBe(75);
  });

  it("handles empty array gracefully with 0% rate", () => {
    const stats = computeStats([]);
    expect(stats.total).toBe(0);
    expect(stats.rate).toBe(0);
  });

  it("rounds fractional percentages correctly (1 of 3 = 33%)", () => {
    const stats = computeStats([{ sent: true }, { sent: false }, { sent: false }]);
    expect(stats.rate).toBe(33);
  });
});
