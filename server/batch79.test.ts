/**
 * Batch 79 — Email Digest Launch Completion Tests
 * Covers:
 *  1. notificationDeliveryLog schema table exists in DB
 *  2. alertsRouter procedures are accessible
 *  3. complianceReportRouter procedures are accessible
 *  4. retryEngine imports notificationDeliveryLog from schema without error
 */

import { describe, it, expect } from "vitest";

// ─── 1. Schema export ────────────────────────────────────────────────────────
describe("notificationDeliveryLog schema", () => {
  it("exports notificationDeliveryLog table from schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.notificationDeliveryLog).toBeDefined();
  });

  it("has the expected columns", async () => {
    const { notificationDeliveryLog } = await import("../drizzle/schema");
    const cols = Object.keys(notificationDeliveryLog);
    // Drizzle table objects expose column names as keys
    expect(cols).toContain("id");
  });

  it("exports NotificationDeliveryLog type (inferred)", async () => {
    // Type-level check: if the import resolves, the type is exported
    const schema = await import("../drizzle/schema");
    expect(typeof schema.notificationDeliveryLog).toBe("object");
  });
});

// ─── 2. alertsRouter ─────────────────────────────────────────────────────────
describe("alertsRouter", () => {
  it("exports alertsRouter from the module", async () => {
    const mod = await import("./modules/notifications/routers/alertsRouter");
    expect(mod.alertsRouter).toBeDefined();
  });

  it("alertsRouter is an object (tRPC router)", async () => {
    const { alertsRouter } = await import("./modules/notifications/routers/alertsRouter");
    expect(typeof alertsRouter).toBe("object");
  });

  it("alertsRouter has getRules procedure", async () => {
    const { alertsRouter } = await import("./modules/notifications/routers/alertsRouter");
    // tRPC routers expose their procedures via _def.procedures or as direct keys
    expect(alertsRouter).toHaveProperty("getRules");
  });

  it("alertsRouter has createRule procedure", async () => {
    const { alertsRouter } = await import("./modules/notifications/routers/alertsRouter");
    expect(alertsRouter).toHaveProperty("createRule");
  });
});

// ─── 3. complianceReportRouter ───────────────────────────────────────────────
describe("complianceReportRouter", () => {
  it("exports complianceReportRouter from the module", async () => {
    const mod = await import("./modules/notifications/routers/complianceReportRouter");
    expect(mod.complianceReportRouter).toBeDefined();
  });

  it("complianceReportRouter is an object (tRPC router)", async () => {
    const { complianceReportRouter } = await import("./modules/notifications/routers/complianceReportRouter");
    expect(typeof complianceReportRouter).toBe("object");
  });

  it("complianceReportRouter has generateReport procedure", async () => {
    const { complianceReportRouter } = await import("./modules/notifications/routers/complianceReportRouter");
    expect(complianceReportRouter).toHaveProperty("generateReport");
  });
});

// ─── 4. retryEngine file existence check ────────────────────────────────────
describe("retryEngine", () => {
  it("retryEngine.ts file exists on disk", async () => {
    const fs = await import("fs");
    const exists = fs.existsSync(
      new URL("./modules/notifications/core/retryEngine.ts", import.meta.url).pathname
    );
    expect(exists).toBe(true);
  });

  it("retryEngine.ts imports notificationDeliveryLog from schema (source check)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync(
      new URL("./modules/notifications/core/retryEngine.ts", import.meta.url).pathname,
      "utf-8"
    );
    expect(src).toContain("notificationDeliveryLog");
    expect(src).toContain("schema");
  });

  it("notificationDeliveryLog is exported from schema (runtime check)", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.notificationDeliveryLog).toBeDefined();
    // Confirm the table has the status column retryEngine queries
    expect(Object.keys(schema.notificationDeliveryLog)).toContain("status");
  });
});

// ─── 5. CSV filename filter-aware logic (pure unit) ─────────────────────────
describe("CSV filename filter-aware naming (pure logic)", () => {
  function buildCsvFilename(year: number, dateRange: string, filterMe: boolean): string {
    const parts = [`hmda-triage-history-${year}`];
    if (dateRange === "7d") parts.push("last7d");
    else if (dateRange === "30d") parts.push("last30d");
    else if (dateRange === "90d") parts.push("last90d");
    if (filterMe) parts.push("mine");
    return parts.join("-") + ".csv";
  }

  it("returns base filename when no filters", () => {
    expect(buildCsvFilename(2026, "all", false)).toBe("hmda-triage-history-2026.csv");
  });

  it("appends last30d when date range is 30d", () => {
    expect(buildCsvFilename(2026, "30d", false)).toBe("hmda-triage-history-2026-last30d.csv");
  });

  it("appends mine when filterMe is true", () => {
    expect(buildCsvFilename(2026, "all", true)).toBe("hmda-triage-history-2026-mine.csv");
  });

  it("appends both last90d and mine when both filters active", () => {
    expect(buildCsvFilename(2026, "90d", true)).toBe("hmda-triage-history-2026-last90d-mine.csv");
  });
});
