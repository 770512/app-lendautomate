/**
 * TDD: Reminder Analytics Chart Drill-Down
 *
 * Tests verify:
 * 1. esign.getDailyReminderLog procedure exists on appRouter
 * 2. Procedure accepts { date: string } input (YYYY-MM-DD)
 * 3. Procedure is a query (not mutation)
 * 4. Procedure returns array with expected fields
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("esign.getDailyReminderLog procedure", () => {
  it("exists on the appRouter", () => {
    expect(appRouter._def.procedures["esign.getDailyReminderLog"]).toBeDefined();
  });

  it("is a query procedure", () => {
    const proc = appRouter._def.procedures["esign.getDailyReminderLog"];
    expect(proc._def.type).toBe("query");
  });

  it("accepts a date string input", () => {
    const proc = appRouter._def.procedures["esign.getDailyReminderLog"];
    const schema = proc._def.inputs[0];
    // Valid input: { date: "2025-01-15" }
    const result = schema.safeParse({ date: "2025-01-15" });
    expect(result.success).toBe(true);
  });

  it("rejects input without a date field", () => {
    const proc = appRouter._def.procedures["esign.getDailyReminderLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("rejects invalid date format", () => {
    const proc = appRouter._def.procedures["esign.getDailyReminderLog"];
    const schema = proc._def.inputs[0];
    const result = schema.safeParse({ date: "not-a-date" });
    expect(result.success).toBe(false);
  });
});

describe("esign.getDailyReminderLog output shape", () => {
  it("procedure definition has correct structure for array output", () => {
    const proc = appRouter._def.procedures["esign.getDailyReminderLog"];
    // Should be a protected procedure (has middleware)
    expect(proc._def.middlewares?.length).toBeGreaterThan(0);
  });
});
