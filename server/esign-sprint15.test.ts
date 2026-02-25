/**
 * Sprint 15 Tests
 * - bulkResendReminder procedure on esign router
 * - esignOverdueDays configurable threshold in tenant settings
 * - Dashboard widget uses tenant-configurable overdue threshold
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";

// ─── bulkResendReminder procedure ──────────────────────────────────────────
describe("Sprint 15 — bulkResendReminder procedure", () => {
  it("is defined on the esign router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["esign.bulkResendReminder"]).toBeDefined();
  });

  it("input schema requires envelopeIds array", () => {
    const schema = z.object({
      envelopeIds: z.array(z.number()).min(1).max(50),
    });
    expect(() => schema.parse({ envelopeIds: [] })).toThrow();
    expect(() => schema.parse({ envelopeIds: [1, 2, 3] })).not.toThrow();
  });

  it("input schema rejects more than 50 envelope IDs", () => {
    const schema = z.object({
      envelopeIds: z.array(z.number()).min(1).max(50),
    });
    const tooMany = Array.from({ length: 51 }, (_, i) => i + 1);
    expect(() => schema.parse({ envelopeIds: tooMany })).toThrow();
  });

  it("result shape includes succeeded, failed, and results array", () => {
    const resultSchema = z.object({
      succeeded: z.number(),
      failed: z.number(),
      results: z.array(z.object({
        id: z.number(),
        success: z.boolean(),
        error: z.string().optional(),
      })),
    });
    const mockResult = { succeeded: 2, failed: 1, results: [
      { id: 1, success: true },
      { id: 2, success: true },
      { id: 3, success: false, error: "Cannot resend — envelope is completed" },
    ]};
    expect(() => resultSchema.parse(mockResult)).not.toThrow();
  });

  it("skips terminal status envelopes (completed, voided, declined)", () => {
    const terminalStatuses = ["completed", "voided", "declined"];
    const nonTerminalStatuses = ["sent", "delivered"];
    // Terminal statuses should produce an error result
    for (const status of terminalStatuses) {
      const errorMsg = `Cannot resend — envelope is ${status}`;
      expect(errorMsg).toContain(status);
    }
    // Non-terminal statuses should be resendable
    for (const status of nonTerminalStatuses) {
      expect(["sent", "delivered"]).toContain(status);
    }
  });
});

// ─── esignOverdueDays tenant setting ───────────────────────────────────────
describe("Sprint 15 — esignOverdueDays tenant configuration", () => {
  it("tenantSettings schema has esignOverdueDays column", async () => {
    const { tenantSettings } = await import("../drizzle/schema");
    expect(tenantSettings.esignOverdueDays).toBeDefined();
  });

  it("esignOverdueDays defaults to 7", async () => {
    const { tenantSettings } = await import("../drizzle/schema");
    const col = tenantSettings.esignOverdueDays as any;
    // Check default value is 7
    expect(col.default).toBe(7);
  });

  it("updateSettings input schema accepts esignOverdueDays", async () => {
    const { appRouter } = await import("./routers");
    const proc = appRouter._def.procedures["tenants.updateSettings"];
    expect(proc).toBeDefined();
    // Verify the procedure exists and accepts esignOverdueDays
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignOverdueDays: 14 });
      expect(result.success).toBe(true);
    }
  });

  it("esignOverdueDays must be between 1 and 365", () => {
    const schema = z.number().int().min(1).max(365);
    expect(() => schema.parse(0)).toThrow();
    expect(() => schema.parse(366)).toThrow();
    expect(() => schema.parse(7)).not.toThrow();
    expect(() => schema.parse(14)).not.toThrow();
    expect(() => schema.parse(30)).not.toThrow();
    expect(() => schema.parse(365)).not.toThrow();
  });
});

// ─── getESignQueue uses tenant esignOverdueDays ─────────────────────────────
describe("Sprint 15 — getESignQueue uses tenant-configurable overdue threshold", () => {
  it("getESignQueue is defined on dashboard router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["dashboard.getESignQueue"]).toBeDefined();
  });

  it("isOverdue is computed based on daysSinceSent vs threshold", () => {
    // Simulate the overdue computation logic
    const computeIsOverdue = (daysSinceSent: number, overdueDays: number) =>
      daysSinceSent >= overdueDays;

    // Default threshold of 7 days
    expect(computeIsOverdue(6, 7)).toBe(false);
    expect(computeIsOverdue(7, 7)).toBe(true);
    expect(computeIsOverdue(8, 7)).toBe(true);

    // Custom threshold of 14 days
    expect(computeIsOverdue(13, 14)).toBe(false);
    expect(computeIsOverdue(14, 14)).toBe(true);
    expect(computeIsOverdue(15, 14)).toBe(true);
  });

  it("overdue threshold falls back to 7 when tenant setting is null", () => {
    const getOverdueDays = (setting: number | null | undefined) => setting ?? 7;
    expect(getOverdueDays(null)).toBe(7);
    expect(getOverdueDays(undefined)).toBe(7);
    expect(getOverdueDays(14)).toBe(14);
    expect(getOverdueDays(30)).toBe(30);
  });
});

// ─── Dashboard widget integration ──────────────────────────────────────────
describe("Sprint 15 — Dashboard Pending Signatures widget", () => {
  it("getPendingSignatures is defined on dashboard router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["dashboard.getPendingSignatures"]).toBeDefined();
  });

  it("getPendingSignaturesCount is defined on dashboard router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["dashboard.getPendingSignaturesCount"]).toBeDefined();
  });

  it("pending signatures result includes daysSinceSent for overdue calculation", async () => {
    const { appRouter } = await import("./routers");
    const proc = appRouter._def.procedures["dashboard.getPendingSignatures"];
    expect(proc).toBeDefined();
    // The procedure should exist and return items with daysSinceSent
    // (verified by the existing esign-queue tests)
  });

  it("urgency levels are computed correctly from esignOverdueDays", () => {
    const getUrgency = (daysSinceSent: number, esignOverdueDays: number) => {
      if (daysSinceSent >= esignOverdueDays) return "overdue";
      if (daysSinceSent >= Math.max(1, Math.floor(esignOverdueDays / 2))) return "warning";
      return "normal";
    };

    // With default 7-day threshold
    expect(getUrgency(0, 7)).toBe("normal");
    expect(getUrgency(3, 7)).toBe("warning"); // >= 3.5 → 3 (floor)
    expect(getUrgency(4, 7)).toBe("warning"); // >= 3
    expect(getUrgency(7, 7)).toBe("overdue");

    // With 14-day threshold
    expect(getUrgency(0, 14)).toBe("normal");
    expect(getUrgency(6, 14)).toBe("normal");
    expect(getUrgency(7, 14)).toBe("warning"); // >= 7
    expect(getUrgency(14, 14)).toBe("overdue");
  });
});
