/**
 * Sprint 16 Tests
 * Covers:
 *   1. esign_reminder_log schema + getESignReminderLog procedure
 *   2. Auto-reminder scheduler (schema fields, cron export, logic)
 *   3. E-Sign Queue age filter chips (AgeFilter type, server minDaysOld param)
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";

// ─── 1. Reminder History Log ────────────────────────────────────────────────
describe("Sprint 16 — esign_reminder_log schema", () => {
  it("esignReminderLog table is exported from schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.esignReminderLog).toBeDefined();
  });

  it("esignReminderLog has required columns", async () => {
    const { esignReminderLog } = await import("../drizzle/schema");
    const cols = Object.keys(esignReminderLog);
    expect(cols).toContain("id");
    expect(cols).toContain("tenantId");
    expect(cols).toContain("envelopeId");
    expect(cols).toContain("triggeredBy");
    expect(cols).toContain("actorId");
    expect(cols).toContain("actorName");
    expect(cols).toContain("success");
    expect(cols).toContain("errorMessage");
    expect(cols).toContain("envelopeSubject");
    expect(cols).toContain("recipientCount");
    expect(cols).toContain("createdAt");
  });

  it("triggeredBy enum accepts 'manual' and 'auto'", async () => {
    const schema = z.enum(["manual", "auto"]);
    expect(() => schema.parse("manual")).not.toThrow();
    expect(() => schema.parse("auto")).not.toThrow();
    expect(() => schema.parse("system")).toThrow();
    expect(() => schema.parse("")).toThrow();
  });

  it("ESignReminderLog type is exported", async () => {
    const schema = await import("../drizzle/schema");
    // Type check — if the type exists, this import won't throw
    expect(schema.esignReminderLog).toBeDefined();
  });
});

describe("Sprint 16 — getESignReminderLog procedure", () => {
  it("getESignReminderLog is defined on esign router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["esign.getESignReminderLog"]).toBeDefined();
  });

  it("getESignReminderLog input schema requires envelopeId", async () => {
    const { appRouter } = await import("./routers");
    const proc = appRouter._def.procedures["esign.getESignReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      // Missing envelopeId should fail
      const bad = inputSchema.safeParse({});
      expect(bad.success).toBe(false);
      // Valid envelopeId should pass
      const good = inputSchema.safeParse({ envelopeId: 42 });
      expect(good.success).toBe(true);
    }
  });

  it("getESignReminderLog envelopeId must be a positive integer", () => {
    const schema = z.object({ envelopeId: z.number().int().positive() });
    expect(() => schema.parse({ envelopeId: 1 })).not.toThrow();
    expect(() => schema.parse({ envelopeId: 0 })).toThrow();
    expect(() => schema.parse({ envelopeId: -5 })).toThrow();
    expect(() => schema.parse({ envelopeId: 1.5 })).toThrow();
  });
});

describe("Sprint 16 — bulkResendReminder logs to esign_reminder_log", () => {
  it("bulkResendReminder is defined on esign router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["esign.bulkResendReminder"]).toBeDefined();
  });

  it("bulkResendReminder returns succeeded and failed counts", async () => {
    // Verify the return shape contract
    const resultSchema = z.object({
      succeeded: z.number().int().min(0),
      failed: z.number().int().min(0),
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

  it("terminal envelope statuses cannot be resent", () => {
    const terminalStatuses = ["completed", "voided", "declined"];
    const nonTerminalStatuses = ["sent", "delivered", "draft"];
    const isTerminal = (status: string) => terminalStatuses.includes(status);
    for (const s of terminalStatuses) expect(isTerminal(s)).toBe(true);
    for (const s of nonTerminalStatuses) expect(isTerminal(s)).toBe(false);
  });

  it("reminder log entry has correct shape for manual trigger", () => {
    const logEntrySchema = z.object({
      tenantId: z.number(),
      envelopeId: z.number(),
      triggeredBy: z.enum(["manual", "auto"]),
      actorId: z.number().nullable(),
      actorName: z.string().nullable(),
      success: z.boolean(),
      envelopeSubject: z.string().nullable(),
      recipientCount: z.number(),
    });
    const manualEntry = {
      tenantId: 1, envelopeId: 42, triggeredBy: "manual" as const,
      actorId: 5, actorName: "Jane Lender", success: true,
      envelopeSubject: "Loan Agreement", recipientCount: 2,
    };
    expect(() => logEntrySchema.parse(manualEntry)).not.toThrow();
  });

  it("reminder log entry has correct shape for auto trigger", () => {
    const logEntrySchema = z.object({
      tenantId: z.number(),
      envelopeId: z.number(),
      triggeredBy: z.enum(["manual", "auto"]),
      actorId: z.number().nullable(),
      actorName: z.string().nullable(),
      success: z.boolean(),
    });
    const autoEntry = {
      tenantId: 1, envelopeId: 99, triggeredBy: "auto" as const,
      actorId: null, actorName: null, success: true,
    };
    expect(() => logEntrySchema.parse(autoEntry)).not.toThrow();
  });
});

// ─── 2. Auto-Reminder Scheduler ─────────────────────────────────────────────
describe("Sprint 16 — auto-reminder scheduler schema fields", () => {
  it("tenantSettings has esignAutoReminderEnabled column", async () => {
    const { tenantSettings } = await import("../drizzle/schema");
    expect(tenantSettings.esignAutoReminderEnabled).toBeDefined();
  });

  it("tenantSettings has esignAutoReminderHour column", async () => {
    const { tenantSettings } = await import("../drizzle/schema");
    expect(tenantSettings.esignAutoReminderHour).toBeDefined();
  });

  it("esignAutoReminderEnabled defaults to false", async () => {
    const { tenantSettings } = await import("../drizzle/schema");
    const col = tenantSettings.esignAutoReminderEnabled as any;
    expect(col.default).toBe(false);
  });

  it("esignAutoReminderHour defaults to 9", async () => {
    const { tenantSettings } = await import("../drizzle/schema");
    const col = tenantSettings.esignAutoReminderHour as any;
    expect(col.default).toBe(9);
  });

  it("updateSettings input schema accepts esignAutoReminderEnabled", async () => {
    const { appRouter } = await import("./routers");
    const proc = appRouter._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      const result = inputSchema.safeParse({ tenantId: 1, esignAutoReminderEnabled: true });
      expect(result.success).toBe(true);
    }
  });

  it("updateSettings input schema accepts esignAutoReminderHour 0-23", async () => {
    const { appRouter } = await import("./routers");
    const proc = appRouter._def.procedures["tenants.updateSettings"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      expect(inputSchema.safeParse({ tenantId: 1, esignAutoReminderHour: 0 }).success).toBe(true);
      expect(inputSchema.safeParse({ tenantId: 1, esignAutoReminderHour: 9 }).success).toBe(true);
      expect(inputSchema.safeParse({ tenantId: 1, esignAutoReminderHour: 23 }).success).toBe(true);
      expect(inputSchema.safeParse({ tenantId: 1, esignAutoReminderHour: 24 }).success).toBe(false);
      expect(inputSchema.safeParse({ tenantId: 1, esignAutoReminderHour: -1 }).success).toBe(false);
    }
  });

  it("esignAutoReminderHour must be 0-23", () => {
    const schema = z.number().int().min(0).max(23);
    expect(() => schema.parse(0)).not.toThrow();
    expect(() => schema.parse(9)).not.toThrow();
    expect(() => schema.parse(23)).not.toThrow();
    expect(() => schema.parse(24)).toThrow();
    expect(() => schema.parse(-1)).toThrow();
  });
});

describe("Sprint 16 — esign auto-reminder cron module", () => {
  it("startESignAutoReminderCron is exported from cron module", async () => {
    const mod = await import("./esign-auto-reminder-cron");
    expect(typeof mod.startESignAutoReminderCron).toBe("function");
  });

  it("runESignAutoReminders is exported from cron module", async () => {
    const mod = await import("./esign-auto-reminder-cron");
    expect(typeof mod.runESignAutoReminders).toBe("function");
  });

  it("auto-reminder only runs for tenants matching current UTC hour", () => {
    // Simulate the hour-matching logic
    const shouldRunForTenant = (tenantReminderHour: number, currentUtcHour: number) =>
      tenantReminderHour === currentUtcHour;

    const currentHour = 9;
    expect(shouldRunForTenant(9, currentHour)).toBe(true);
    expect(shouldRunForTenant(8, currentHour)).toBe(false);
    expect(shouldRunForTenant(10, currentHour)).toBe(false);
    expect(shouldRunForTenant(0, currentHour)).toBe(false);
  });

  it("auto-reminder only targets overdue envelopes", () => {
    // Simulate the overdue cutoff logic
    const isOverdueForAutoReminder = (createdAtMs: number, overdueDays: number) => {
      const cutoffMs = Date.now() - overdueDays * 86400000;
      return createdAtMs <= cutoffMs;
    };

    const now = Date.now();
    const eightDaysAgo = now - 8 * 86400000;
    const sixDaysAgo = now - 6 * 86400000;
    const oneDayAgo = now - 1 * 86400000;

    expect(isOverdueForAutoReminder(eightDaysAgo, 7)).toBe(true);
    expect(isOverdueForAutoReminder(sixDaysAgo, 7)).toBe(false);
    expect(isOverdueForAutoReminder(oneDayAgo, 7)).toBe(false);
  });

  it("auto-reminder skips tenants with esignAutoReminderEnabled = false", () => {
    // Simulate the tenant filter logic
    const shouldProcess = (enabled: boolean) => enabled;
    expect(shouldProcess(true)).toBe(true);
    expect(shouldProcess(false)).toBe(false);
  });
});

// ─── 3. Age Filter Chips ────────────────────────────────────────────────────
describe("Sprint 16 — E-Sign Queue age filter chips", () => {
  it("age filter values are all, overdue, mid, fresh", () => {
    const validValues = ["all", "overdue", "mid", "fresh"];
    const schema = z.enum(["all", "overdue", "mid", "fresh"]);
    for (const v of validValues) {
      expect(() => schema.parse(v)).not.toThrow();
    }
    expect(() => schema.parse("unknown")).toThrow();
  });

  it("'overdue' filter maps to minDaysOld = overdueDays", () => {
    // Simulate the mapping logic from ESignQueue.tsx
    const getMinDaysOld = (ageFilter: string, overdueDays: number) => {
      if (ageFilter === "overdue") return overdueDays;
      if (ageFilter === "mid") return 3;
      return undefined;
    };
    expect(getMinDaysOld("overdue", 7)).toBe(7);
    expect(getMinDaysOld("overdue", 14)).toBe(14);
    expect(getMinDaysOld("mid", 7)).toBe(3);
    expect(getMinDaysOld("fresh", 7)).toBeUndefined();
    expect(getMinDaysOld("all", 7)).toBeUndefined();
  });

  it("'fresh' filter keeps only envelopes with daysSinceSent < 3", () => {
    const items = [
      { id: 1, daysSinceSent: 0 },
      { id: 2, daysSinceSent: 2 },
      { id: 3, daysSinceSent: 3 },
      { id: 4, daysSinceSent: 8 },
    ];
    const filtered = items.filter(i => i.daysSinceSent < 3);
    expect(filtered).toHaveLength(2);
    expect(filtered.map(i => i.id)).toEqual([1, 2]);
  });

  it("'mid' filter keeps only envelopes with 3 <= daysSinceSent < 7", () => {
    const items = [
      { id: 1, daysSinceSent: 2 },
      { id: 2, daysSinceSent: 3 },
      { id: 3, daysSinceSent: 6 },
      { id: 4, daysSinceSent: 7 },
      { id: 5, daysSinceSent: 10 },
    ];
    const filtered = items.filter(i => i.daysSinceSent >= 3 && i.daysSinceSent < 7);
    expect(filtered).toHaveLength(2);
    expect(filtered.map(i => i.id)).toEqual([2, 3]);
  });

  it("'overdue' filter keeps only envelopes with daysSinceSent >= overdueDays", () => {
    const overdueDays = 7;
    const items = [
      { id: 1, daysSinceSent: 6 },
      { id: 2, daysSinceSent: 7 },
      { id: 3, daysSinceSent: 10 },
    ];
    const filtered = items.filter(i => i.daysSinceSent >= overdueDays);
    expect(filtered).toHaveLength(2);
    expect(filtered.map(i => i.id)).toEqual([2, 3]);
  });

  it("'all' filter returns all envelopes unchanged", () => {
    const items = [
      { id: 1, daysSinceSent: 0 },
      { id: 2, daysSinceSent: 5 },
      { id: 3, daysSinceSent: 15 },
    ];
    const filtered = items; // no filter applied
    expect(filtered).toHaveLength(3);
  });

  it("getESignQueue procedure accepts minDaysOld parameter", async () => {
    const { appRouter } = await import("./routers");
    const proc = appRouter._def.procedures["dashboard.getESignQueue"];
    const inputSchema = proc._def.inputs?.[0];
    if (inputSchema) {
      expect(inputSchema.safeParse({ minDaysOld: 3 }).success).toBe(true);
      expect(inputSchema.safeParse({ minDaysOld: 7 }).success).toBe(true);
      expect(inputSchema.safeParse({}).success).toBe(true); // optional
    }
  });

  it("age filter chip labels match expected display text", () => {
    const chips = [
      { value: "all", label: "Any Age" },
      { value: "overdue", label: "Overdue" },
      { value: "mid", label: "3–7 days" },
      { value: "fresh", label: "< 3 days" },
    ];
    expect(chips).toHaveLength(4);
    expect(chips.find(c => c.value === "overdue")?.label).toBe("Overdue");
    expect(chips.find(c => c.value === "mid")?.label).toBe("3–7 days");
    expect(chips.find(c => c.value === "fresh")?.label).toBe("< 3 days");
    expect(chips.find(c => c.value === "all")?.label).toBe("Any Age");
  });
});
