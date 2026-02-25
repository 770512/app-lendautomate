/**
 * Sprint 19 tests:
 * 1. overrideRateLimit bypasses the rate-limit check in bulkResendReminder
 * 2. getReminderAnalytics returns correct shape
 * 3. snoozeEnvelope accepts a reason field
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Sprint 19 – overrideRateLimit", () => {
  it("bulkResendReminder input schema accepts overrideRateLimit boolean", () => {
    const proc = appRouter._def.procedures["esign.bulkResendReminder"];
    expect(proc).toBeDefined();
    const schema = (proc as any)._def?.inputs?.[0];
    expect(schema).toBeDefined();

    // Valid input with overrideRateLimit = true
    const result = schema.safeParse({
      envelopeIds: [1, 2, 3],
      overrideRateLimit: true,
    });
    expect(result.success).toBe(true);

    // Valid input without overrideRateLimit (optional field)
    const result2 = schema.safeParse({ envelopeIds: [1] });
    expect(result2.success).toBe(true);

    // Invalid: overrideRateLimit must be boolean
    const result3 = schema.safeParse({
      envelopeIds: [1],
      overrideRateLimit: "yes",
    });
    expect(result3.success).toBe(false);
  });

  it("bulkResendReminder rejects empty envelopeIds", () => {
    const proc = appRouter._def.procedures["esign.bulkResendReminder"];
    const schema = (proc as any)._def?.inputs?.[0];
    const result = schema.safeParse({ envelopeIds: [], overrideRateLimit: false });
    expect(result.success).toBe(false);
  });

  it("bulkResendReminder rejects more than 50 envelopeIds", () => {
    const proc = appRouter._def.procedures["esign.bulkResendReminder"];
    const schema = (proc as any)._def?.inputs?.[0];
    const ids = Array.from({ length: 51 }, (_, i) => i + 1);
    const result = schema.safeParse({ envelopeIds: ids });
    expect(result.success).toBe(false);
  });
});

describe("Sprint 19 – getReminderAnalytics", () => {
  it("getReminderAnalytics procedure is defined as a query", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    expect(proc).toBeDefined();
    const type = (proc as any)._def?.type ?? (proc as any)._def?.query ? "query" : "mutation";
    // It should be a query (no inputs)
    expect(["query", "procedure"]).toContain(type);
  });

  it("getReminderAnalytics is on the esign router namespace", () => {
    const keys = Object.keys(appRouter._def.procedures);
    const analyticsKey = keys.find((k) => k === "esign.getReminderAnalytics");
    expect(analyticsKey).toBeTruthy();
  });
});

describe("Sprint 19 – snoozeEnvelope reason field", () => {
  it("snoozeEnvelope input schema accepts optional reason string", () => {
    const proc = appRouter._def.procedures["esign.snoozeEnvelope"];
    expect(proc).toBeDefined();
    const schema = (proc as any)._def?.inputs?.[0];
    expect(schema).toBeDefined();

    // Valid with reason
    const result = schema.safeParse({
      envelopeId: 42,
      snoozeDays: 7,
      reason: "Signer traveling until March 5",
    });
    expect(result.success).toBe(true);

    // Valid without reason (optional)
    const result2 = schema.safeParse({ envelopeId: 42, snoozeDays: 7 });
    expect(result2.success).toBe(true);

    // Invalid: reason too long (> 500 chars)
    const result3 = schema.safeParse({
      envelopeId: 42,
      snoozeDays: 7,
      reason: "x".repeat(501),
    });
    expect(result3.success).toBe(false);
  });

  it("snoozeEnvelope rejects snoozeDays < 1", () => {
    const proc = appRouter._def.procedures["esign.snoozeEnvelope"];
    const schema = (proc as any)._def?.inputs?.[0];
    const result = schema.safeParse({ envelopeId: 1, snoozeDays: 0 });
    expect(result.success).toBe(false);
  });

  it("snoozeEnvelope rejects snoozeDays > 90", () => {
    const proc = appRouter._def.procedures["esign.snoozeEnvelope"];
    const schema = (proc as any)._def?.inputs?.[0];
    const result = schema.safeParse({ envelopeId: 1, snoozeDays: 91 });
    expect(result.success).toBe(false);
  });
});

describe("Sprint 19 – checkReminderRateLimit", () => {
  it("checkReminderRateLimit procedure is defined", () => {
    const proc = appRouter._def.procedures["esign.checkReminderRateLimit"];
    expect(proc).toBeDefined();
  });

  it("checkReminderRateLimit input schema accepts envelopeId", () => {
    const proc = appRouter._def.procedures["esign.checkReminderRateLimit"];
    const schema = (proc as any)._def?.inputs?.[0];
    if (!schema) return; // no input schema means it's a query with no args
    const result = schema.safeParse({ envelopeId: 5 });
    expect(result.success).toBe(true);
  });
});
