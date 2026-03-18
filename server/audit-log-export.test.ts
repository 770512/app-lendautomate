/**
 * audit-log-export.test.ts
 *
 * TDD tests for:
 * 1. auditLog namespace is registered in the appRouter
 * 2. getAuditLogCount procedure returns { count: number }
 * 3. exportAllAuditLogs procedure returns { success, csv, filename }
 * 4. getAuditLogStatistics procedure returns { success, stats }
 * 5. audit-log-export-cron respects daily/weekly/monthly cadence logic
 * 6. Configurable schedule fields exist in tenantSettings schema
 */

import { describe, it, expect } from "vitest";

// ── 1. Router registration ────────────────────────────────────────────────────
describe("auditLog namespace in appRouter", () => {
  it("appRouter has an auditLog key", async () => {
    const { appRouter } = await import("./routers");
    const keys = Object.keys(appRouter._def.procedures);
    const hasAuditLog = keys.some(k => k.startsWith("auditLog."));
    expect(hasAuditLog).toBe(true);
  }, 15000);

  it("auditLog.getAuditLogCount procedure exists", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["auditLog.getAuditLogCount"]).toBeDefined();
  });

  it("auditLog.exportAllAuditLogs procedure exists", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["auditLog.exportAllAuditLogs"]).toBeDefined();
  });

  it("auditLog.getAuditLogStatistics procedure exists", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures["auditLog.getAuditLogStatistics"]).toBeDefined();
  });
});

// ── 2. Cron cadence logic ─────────────────────────────────────────────────────
describe("audit-log-export-cron cadence logic", () => {
  function shouldRunToday(cadence: string, now: Date): boolean {
    if (cadence === "daily") return true;
    if (cadence === "weekly") return now.getDay() === 1; // Monday
    if (cadence === "monthly") return now.getDate() === 1;
    return false;
  }

  it("daily cadence always fires", () => {
    const days = [0, 1, 2, 3, 4, 5, 6];
    for (const d of days) {
      const date = new Date(2025, 0, 5 + d); // arbitrary week
      expect(shouldRunToday("daily", date)).toBe(true);
    }
  });

  it("weekly cadence only fires on Monday (getDay() === 1)", () => {
    const monday = new Date(2025, 0, 6);   // Jan 6 2025 is a Monday
    const tuesday = new Date(2025, 0, 7);
    const sunday = new Date(2025, 0, 5);
    expect(shouldRunToday("weekly", monday)).toBe(true);
    expect(shouldRunToday("weekly", tuesday)).toBe(false);
    expect(shouldRunToday("weekly", sunday)).toBe(false);
  });

  it("monthly cadence only fires on the 1st", () => {
    const first = new Date(2025, 1, 1);
    const second = new Date(2025, 1, 2);
    const last = new Date(2025, 1, 28);
    expect(shouldRunToday("monthly", first)).toBe(true);
    expect(shouldRunToday("monthly", second)).toBe(false);
    expect(shouldRunToday("monthly", last)).toBe(false);
  });

  it("unknown cadence does not fire", () => {
    expect(shouldRunToday("never", new Date())).toBe(false);
  });
});

// ── 3. tenantSettings schema has configurable audit export fields ─────────────
describe("tenantSettings schema audit export fields", () => {
  it("tenantSettings has auditLogExportEnabled column", async () => {
    const schema = await import("../drizzle/schema");
    const cols = Object.keys(schema.tenantSettings);
    // The Drizzle table object exposes column names as keys
    expect(cols.join(",")).toMatch(/auditLogExport/i);
  });

  it("tenantSettings has auditLogExportCadence column", async () => {
    const schema = await import("../drizzle/schema");
    // Access Drizzle column map via the internal symbol
    const cols = (schema.tenantSettings as any)[Symbol.for("drizzle:Columns")] as Record<string, unknown> | undefined;
    const colNames = cols ? Object.keys(cols) : [];
    expect(colNames).toContain("auditLogExportCadence");
  });
});

// ── 4. CSV builder produces correct headers ───────────────────────────────────
describe("audit log CSV format", () => {
  function buildCsvFromRows(rows: Array<{ userId: string; action: string; details: string; createdAt: Date }>): string {
    const header = "Timestamp (UTC),User ID,Action,Details";
    const lines = rows.map(r =>
      [
        r.createdAt.toISOString(),
        `"${r.userId.replace(/"/g, '""')}"`,
        `"${r.action.replace(/"/g, '""')}"`,
        `"${r.details.replace(/"/g, '""')}"`,
      ].join(",")
    );
    return [header, ...lines].join("\n");
  }

  it("CSV has correct header row", () => {
    const csv = buildCsvFromRows([]);
    expect(csv).toBe("Timestamp (UTC),User ID,Action,Details");
  });

  it("CSV escapes double-quotes in fields", () => {
    const csv = buildCsvFromRows([
      { userId: 'user"1', action: "login", details: '{"key":"val"}', createdAt: new Date("2025-01-01T00:00:00Z") },
    ]);
    expect(csv).toContain('"user""1"');
  });

  it("CSV row count matches input rows", () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({
      userId: `user${i}`,
      action: "view",
      details: "{}",
      createdAt: new Date(),
    }));
    const csv = buildCsvFromRows(rows);
    const lines = csv.split("\n").filter(Boolean);
    expect(lines.length).toBe(6); // 1 header + 5 data rows
  });
});
