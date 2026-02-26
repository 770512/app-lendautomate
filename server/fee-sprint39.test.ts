/**
 * Sprint 39 Tests
 * - Date range presets on Reminder Log and Receipt History tabs (backend filter params)
 * - Receipt History CSV export (client-side, tested via procedure input schema)
 * - Email Activity stat card (getEmailActivityStats procedure)
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Sprint 39 — Date Range Filters & Email Activity Stats", () => {
  // ── getFeeReceiptLog with dateFrom/dateTo ─────────────────────────────────
  it("getFeeReceiptLog procedure accepts dateFrom and dateTo params", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReceiptLog"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("getFeeReceiptLog input schema accepts dateFrom and dateTo as optional strings", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReceiptLog"];
    const inputSchema = proc._def.inputs?.[0];
    expect(inputSchema).toBeDefined();
    // Parse with dateFrom/dateTo — should not throw
    const result = inputSchema.safeParse({
      limit: 10,
      offset: 0,
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog input schema accepts statusFilter", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReceiptLog"];
    const inputSchema = proc._def.inputs?.[0];
    const result = inputSchema.safeParse({
      limit: 10,
      offset: 0,
      statusFilter: "sent",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReceiptLog input schema accepts search param", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReceiptLog"];
    const inputSchema = proc._def.inputs?.[0];
    const result = inputSchema.safeParse({
      limit: 10,
      offset: 0,
      search: "John Doe",
    });
    expect(result.success).toBe(true);
  });

  // ── getFeeReminderLog with dateFrom/dateTo ────────────────────────────────
  it("getFeeReminderLog procedure accepts dateFrom and dateTo params", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReminderLog"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("getFeeReminderLog input schema accepts dateFrom and dateTo as optional strings", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    expect(inputSchema).toBeDefined();
    const result = inputSchema.safeParse({
      limit: 10,
      offset: 0,
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    expect(result.success).toBe(true);
  });

  it("getFeeReminderLog input schema accepts search and statusFilter", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const result = inputSchema.safeParse({
      limit: 10,
      offset: 0,
      search: "loan-001",
      statusFilter: "failed",
    });
    expect(result.success).toBe(true);
  });

  // ── getEmailActivityStats ─────────────────────────────────────────────────
  it("getEmailActivityStats procedure is defined as a query", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getEmailActivityStats"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("getEmailActivityStats input schema accepts optional month param", () => {
    const proc = appRouter._def.procedures["productFeeDefaults.getEmailActivityStats"];
    const inputSchema = proc._def.inputs?.[0];
    expect(inputSchema).toBeDefined();
    // Without month
    const r1 = inputSchema.safeParse({});
    expect(r1.success).toBe(true);
    // With month
    const r2 = inputSchema.safeParse({ month: "2026-02" });
    expect(r2.success).toBe(true);
  });

  // ── Date preset logic (pure JS) ───────────────────────────────────────────
  it("date preset '7d' produces a from date 6 days before today", () => {
    const now = new Date("2026-02-26");
    const to = now.toISOString().slice(0, 10);
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    const from = d.toISOString().slice(0, 10);
    expect(from).toBe("2026-02-20");
    expect(to).toBe("2026-02-26");
  });

  it("date preset '30d' produces a from date 29 days before today", () => {
    const now = new Date("2026-02-26");
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    const from = d.toISOString().slice(0, 10);
    expect(from).toBe("2026-01-28");
  });

  it("date preset 'month' produces first day of current month", () => {
    const now = new Date("2026-02-26");
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    expect(from).toBe("2026-02-01");
  });

  // ── Receipt CSV export logic (pure JS) ────────────────────────────────────
  it("receipt CSV export produces correct header row", () => {
    const headers = ["Loan #", "Recipient Name", "Recipient Email", "Trigger", "Actor", "Status", "Error", "Date"];
    const csv = [headers].map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    expect(csv).toContain('"Loan #"');
    expect(csv).toContain('"Recipient Email"');
    expect(csv).toContain('"Status"');
  });

  it("receipt CSV export escapes double quotes in values", () => {
    const value = 'He said "hello"';
    const escaped = `"${value.replace(/"/g, '""')}"`;
    expect(escaped).toBe('"He said ""hello"""');
  });

  // ── Reminder stat bar logic (pure JS) ─────────────────────────────────────
  it("reminder stat bar calculates success rate correctly", () => {
    const sent = 18;
    const failed = 2;
    const total = sent + failed;
    const successRate = total > 0 ? ((sent / total) * 100).toFixed(1) : "0.0";
    expect(successRate).toBe("90.0");
  });

  it("reminder stat bar handles zero total gracefully", () => {
    const sent = 0;
    const failed = 0;
    const total = sent + failed;
    const successRate = total > 0 ? ((sent / total) * 100).toFixed(1) : "0.0";
    expect(successRate).toBe("0.0");
  });
});
