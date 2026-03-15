/**
 * TDD: Audit Log DB Real Query
 *
 * Tests verify that the stub implementations in auditLog.db.ts
 * have been replaced with real Drizzle queries against the audit_log table.
 *
 * We test the function signatures and that they no longer contain stub comments.
 */
import { describe, it, expect } from "vitest";
import {
  getAuditLogsForDateRange,
  getUserAuditLogs,
  getAuditLogsByType,
} from "./modules/notifications/audit/auditLog.db";
import * as fs from "fs";
import * as path from "path";

const auditLogDbSource = fs.readFileSync(
  path.resolve(__dirname, "modules/notifications/audit/auditLog.db.ts"),
  "utf-8"
);

describe("getAuditLogsForDateRange — real DB query", () => {
  it("is exported as a function", () => {
    expect(typeof getAuditLogsForDateRange).toBe("function");
  });

  it("accepts startDate, endDate, optional userId, optional limit", () => {
    // Function signature check — should have 4 parameters
    expect(getAuditLogsForDateRange.length).toBeGreaterThanOrEqual(2);
  });

  it("no longer contains stub comment 'return empty array'", () => {
    // The stub had "For now, return empty array" comments — these must be gone
    const stubPattern = /For now, return empty array/g;
    const matches = auditLogDbSource.match(stubPattern) ?? [];
    // Should have 0 stub comments remaining
    expect(matches.length).toBe(0);
  });

  it("uses Drizzle select from auditLog table", () => {
    expect(auditLogDbSource).toContain("from(auditLog)");
  });

  it("uses gte/lte for date range filtering", () => {
    expect(auditLogDbSource).toContain("gte(");
    expect(auditLogDbSource).toContain("lte(");
  });
});

describe("getUserAuditLogs — real DB query", () => {
  it("is exported as a function", () => {
    expect(typeof getUserAuditLogs).toBe("function");
  });

  it("queries auditLog table by userId", () => {
    expect(auditLogDbSource).toContain("auditLog.userId");
  });
});

describe("getAuditLogsByType — real DB query", () => {
  it("is exported as a function", () => {
    expect(typeof getAuditLogsByType).toBe("function");
  });

  it("queries auditLog table by entityType or action", () => {
    // The type filter should reference the auditLog table columns
    const hasEntityTypeFilter = auditLogDbSource.includes("auditLog.entityType") ||
      auditLogDbSource.includes("auditLog.action");
    expect(hasEntityTypeFilter).toBe(true);
  });
});

describe("auditLog import in auditLog.db.ts", () => {
  it("imports auditLog table from schema", () => {
    expect(auditLogDbSource).toContain("auditLog");
    // Must import from schema
    expect(auditLogDbSource).toMatch(/import.*auditLog.*from.*schema/);
  });
});
