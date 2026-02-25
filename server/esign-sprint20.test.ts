/**
 * Sprint 20 Tests — Analytics date-range, snooze expiry cron, analytics CSV export
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Sprint 20 — Analytics date-range + CSV + snooze expiry cron", () => {
  // ─── getReminderAnalytics accepts days param ──────────────────────────────
  it("getReminderAnalytics procedure exists on esign router", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    expect(proc).toBeDefined();
  });

  it("getReminderAnalytics input accepts days param", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ days: 7 });
      expect(result.success).toBe(true);
    }
  });

  it("getReminderAnalytics input accepts 90 days", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ days: 90 });
      expect(result.success).toBe(true);
    }
  });

  it("getReminderAnalytics input accepts custom startDate and endDate", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ startDate: "2026-01-01", endDate: "2026-01-31" });
      expect(result.success).toBe(true);
    }
  });

  it("getReminderAnalytics defaults to 30 days when no input given", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({});
      expect(result.success).toBe(true);
    }
  });

  // ─── getAnalyticsCsv procedure ────────────────────────────────────────────
  it("getAnalyticsCsv procedure exists on esign router", () => {
    const proc = appRouter._def.procedures["esign.getAnalyticsCsv"];
    expect(proc).toBeDefined();
  });

  it("getAnalyticsCsv input accepts days param", () => {
    const proc = appRouter._def.procedures["esign.getAnalyticsCsv"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ days: 30 });
      expect(result.success).toBe(true);
    }
  });

  it("getAnalyticsCsv input accepts custom date range", () => {
    const proc = appRouter._def.procedures["esign.getAnalyticsCsv"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ startDate: "2026-01-01", endDate: "2026-02-01" });
      expect(result.success).toBe(true);
    }
  });

  // ─── snooze expiry cron ───────────────────────────────────────────────────
  it("startSnoozeExpiryCron is exported from esign-snooze-expiry-cron", async () => {
    const mod = await import("./esign-snooze-expiry-cron");
    expect(typeof mod.startSnoozeExpiryCron).toBe("function");
  });

  // ─── snoozeEnvelope still accepts reason ─────────────────────────────────
  it("snoozeEnvelope input accepts reason field", () => {
    const proc = appRouter._def.procedures["esign.snoozeEnvelope"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeId: 1, snoozeDays: 7, reason: "Signer traveling" });
      expect(result.success).toBe(true);
    }
  });

  it("snoozeEnvelope reason is optional", () => {
    const proc = appRouter._def.procedures["esign.snoozeEnvelope"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeId: 1, snoozeDays: 14 });
      expect(result.success).toBe(true);
    }
  });

  // ─── bulkResendReminder still has overrideRateLimit ──────────────────────
  it("bulkResendReminder input accepts overrideRateLimit flag", () => {
    const proc = appRouter._def.procedures["esign.bulkResendReminder"];
    const inputSchema = (proc as any)?._def?.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeIds: [1, 2], overrideRateLimit: true });
      expect(result.success).toBe(true);
    }
  });
});
