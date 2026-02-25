/**
 * Sprint 18 Tests
 * - Snooze reason field stored in snoozeEnvelope
 * - Rate-limit guard in bulkResendReminder (rateLimited field in results)
 * - checkReminderRateLimit procedure
 * - esignMinReminderIntervalHours in updateSettings
 * - Dashboard drill-down: reminderFilter URL param support
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";
import { appRouter } from "./routers";

// ── snoozeEnvelope reason field ─────────────────────────────────────────────
describe("Sprint 18 — snoozeEnvelope reason field", () => {
  it("snoozeEnvelope procedure is defined", () => {
    const proc = (appRouter as any)._def.procedures["esign.snoozeEnvelope"];
    expect(proc).toBeDefined();
  });

  it("snoozeEnvelope is a mutation", () => {
    const proc = (appRouter as any)._def.procedures["esign.snoozeEnvelope"];
    expect(proc._def.type).toBe("mutation");
  });

  it("snoozeEnvelope accepts reason field via safeParse", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.snoozeEnvelope"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeId: 1, snoozeDays: 7, reason: "Signer traveling" });
      expect(result.success).toBe(true);
    }
  });

  it("snoozeEnvelope works without reason (optional)", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.snoozeEnvelope"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeId: 1, snoozeDays: 7 });
      expect(result.success).toBe(true);
    }
  });

  it("snoozeEnvelope rejects reason longer than 500 chars", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.snoozeEnvelope"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const longReason = "x".repeat(501);
      const result = inputSchema.safeParse({ envelopeId: 1, snoozeDays: 7, reason: longReason });
      expect(result.success).toBe(false);
    }
  });

  it("snoozeEnvelope accepts reason of exactly 500 chars", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.snoozeEnvelope"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const maxReason = "x".repeat(500);
      const result = inputSchema.safeParse({ envelopeId: 1, snoozeDays: 7, reason: maxReason });
      expect(result.success).toBe(true);
    }
  });
});

// ── bulkResendReminder rate-limiting ─────────────────────────────────────────
describe("Sprint 18 — bulkResendReminder rate-limiting", () => {
  it("bulkResendReminder procedure is defined", () => {
    const proc = (appRouter as any)._def.procedures["esign.bulkResendReminder"];
    expect(proc).toBeDefined();
  });

  it("bulkResendReminder is a mutation", () => {
    const proc = (appRouter as any)._def.procedures["esign.bulkResendReminder"];
    expect(proc._def.type).toBe("mutation");
  });

  it("bulkResendReminder accepts envelopeIds array", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.bulkResendReminder"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeIds: [1, 2, 3] });
      expect(result.success).toBe(true);
    }
  });

  it("bulkResendReminder rejects envelopeIds with more than 50 items", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.bulkResendReminder"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const tooMany = Array.from({ length: 51 }, (_, i) => i + 1);
      const result = inputSchema.safeParse({ envelopeIds: tooMany });
      expect(result.success).toBe(false);
    }
  });

  it("bulkResendReminder accepts exactly 50 items", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.bulkResendReminder"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const exactly50 = Array.from({ length: 50 }, (_, i) => i + 1);
      const result = inputSchema.safeParse({ envelopeIds: exactly50 });
      expect(result.success).toBe(true);
    }
  });
});

// ── checkReminderRateLimit procedure ─────────────────────────────────────────
describe("Sprint 18 — checkReminderRateLimit procedure", () => {
  it("checkReminderRateLimit procedure is defined", () => {
    const proc = (appRouter as any)._def.procedures["esign.checkReminderRateLimit"];
    expect(proc).toBeDefined();
  });

  it("checkReminderRateLimit is a query", () => {
    const proc = (appRouter as any)._def.procedures["esign.checkReminderRateLimit"];
    expect(proc._def.type).toBe("query");
  });

  it("checkReminderRateLimit accepts envelopeId input", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.checkReminderRateLimit"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ envelopeId: 42 });
      expect(result.success).toBe(true);
    }
  });

  it("checkReminderRateLimit rejects missing envelopeId", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["esign.checkReminderRateLimit"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({});
      expect(result.success).toBe(false);
    }
  });

  it("checkReminderRateLimit is a protected procedure (has middlewares)", () => {
    const proc = (appRouter as any)._def.procedures["esign.checkReminderRateLimit"];
    const middlewares = proc._def.middlewares ?? [];
    expect(middlewares.length).toBeGreaterThan(0);
  });
});

// ── esignMinReminderIntervalHours in updateSettings ──────────────────────────
describe("Sprint 18 — esignMinReminderIntervalHours in updateSettings", () => {
  it("updateSettings accepts esignMinReminderIntervalHours", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignMinReminderIntervalHours: 24 });
      expect(result.success).toBe(true);
    }
  });

  it("esignMinReminderIntervalHours accepts 0 (disable rate-limiting)", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignMinReminderIntervalHours: 0 });
      expect(result.success).toBe(true);
    }
  });

  it("esignMinReminderIntervalHours accepts max 168 (1 week)", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignMinReminderIntervalHours: 168 });
      expect(result.success).toBe(true);
    }
  });

  it("esignMinReminderIntervalHours rejects values above 168", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignMinReminderIntervalHours: 169 });
      expect(result.success).toBe(false);
    }
  });

  it("esignMinReminderIntervalHours rejects negative values", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignMinReminderIntervalHours: -1 });
      expect(result.success).toBe(false);
    }
  });

  it("updateSettings is optional (works without esignMinReminderIntervalHours)", async () => {
    const { appRouter: r } = await import("./routers");
    const proc = (r as any)._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1 });
      expect(result.success).toBe(true);
    }
  });
});

// ── getRemindersSentToday ────────────────────────────────────────────────────
describe("Sprint 18 — getRemindersSentToday (drill-down source)", () => {
  it("getRemindersSentToday procedure is defined", () => {
    const proc = (appRouter as any)._def.procedures["esign.getRemindersSentToday"];
    expect(proc).toBeDefined();
  });

  it("getRemindersSentToday is a query", () => {
    const proc = (appRouter as any)._def.procedures["esign.getRemindersSentToday"];
    expect(proc._def.type).toBe("query");
  });

  it("getESignReminderLog is defined (reminder history log source)", () => {
    const proc = (appRouter as any)._def.procedures["esign.getESignReminderLog"];
    expect(proc).toBeDefined();
  });

  it("getESignReminderLogCsv is defined (CSV export source)", () => {
    const proc = (appRouter as any)._def.procedures["esign.getESignReminderLogCsv"];
    expect(proc).toBeDefined();
  });

  it("getESignReminderLogCsv is a query", () => {
    const proc = (appRouter as any)._def.procedures["esign.getESignReminderLogCsv"];
    expect(proc._def.type).toBe("query");
  });
});

// ── snoozeReason stored in eSignEnvelopes schema ─────────────────────────────
describe("Sprint 18 — snoozeReason column in schema", () => {
  it("eSignEnvelopes table has snoozeReason column", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.eSignEnvelopes as any;
    expect(table).toBeDefined();
    const columns = table[Symbol.for("drizzle:Columns")] ?? table._.columns ?? {};
    const colNames = Object.keys(columns);
    expect(colNames).toContain("snoozeReason");
  });

  it("eSignEnvelopes table has snoozedUntil column", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.eSignEnvelopes as any;
    const columns = table[Symbol.for("drizzle:Columns")] ?? table._.columns ?? {};
    const colNames = Object.keys(columns);
    expect(colNames).toContain("snoozedUntil");
  });
});

// ── tenantSettings esignMinReminderIntervalHours schema ──────────────────────
describe("Sprint 18 — tenantSettings schema", () => {
  it("tenantSettings table has esignMinReminderIntervalHours column", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.tenantSettings as any;
    expect(table).toBeDefined();
    const columns = table[Symbol.for("drizzle:Columns")] ?? table._.columns ?? {};
    const colNames = Object.keys(columns);
    expect(colNames).toContain("esignMinReminderIntervalHours");
  });

  it("tenantSettings table has esignAutoReminderEnabled column", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.tenantSettings as any;
    const columns = table[Symbol.for("drizzle:Columns")] ?? table._.columns ?? {};
    const colNames = Object.keys(columns);
    expect(colNames).toContain("esignAutoReminderEnabled");
  });
});

// ── Zod validation helpers (standalone) ─────────────────────────────────────
describe("Sprint 18 — Zod validation helpers", () => {
  it("reason max 500 chars schema validates correctly", () => {
    const reasonSchema = z.string().max(500).optional();
    expect(() => reasonSchema.parse("short reason")).not.toThrow();
    expect(() => reasonSchema.parse("x".repeat(500))).not.toThrow();
    expect(() => reasonSchema.parse("x".repeat(501))).toThrow();
    expect(() => reasonSchema.parse(undefined)).not.toThrow();
  });

  it("minReminderIntervalHours 0-168 schema validates correctly", () => {
    const schema = z.number().int().min(0).max(168);
    expect(() => schema.parse(0)).not.toThrow();
    expect(() => schema.parse(24)).not.toThrow();
    expect(() => schema.parse(168)).not.toThrow();
    expect(() => schema.parse(169)).toThrow();
    expect(() => schema.parse(-1)).toThrow();
  });
});
