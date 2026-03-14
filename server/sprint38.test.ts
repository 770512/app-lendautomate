/**
 * Sprint 38 Feature Tests
 *
 * 1. Statement History filter logic (date range + fund selector)
 * 2. Bulk statement generation procedure input validation
 * 3. Audit log export cron — CSV builder and countCsvRows helper
 */

import { describe, it, expect } from "vitest";

// ─── 1. Statement History filter helpers ──────────────────────────────────────

/**
 * Simulate the client-side filter logic applied to statement history rows.
 * Mirrors the filter applied in InvestorPortalDashboard.tsx.
 */
function filterStatements(
  statements: Array<{
    id: number;
    fromDate: string;
    toDate: string;
    fundId?: number | null;
    filename: string;
  }>,
  fromDateFilter: string,
  toDateFilter: string,
  fundFilter: string
) {
  return statements.filter((s) => {
    if (fromDateFilter && s.fromDate < fromDateFilter) return false;
    if (toDateFilter && s.toDate > toDateFilter) return false;
    if (fundFilter !== "all" && String(s.fundId) !== fundFilter) return false;
    return true;
  });
}

const MOCK_STATEMENTS = [
  { id: 1, fromDate: "2025-01-01", toDate: "2025-03-31", fundId: 10, filename: "stmt_q1_2025.pdf" },
  { id: 2, fromDate: "2025-04-01", toDate: "2025-06-30", fundId: 10, filename: "stmt_q2_2025.pdf" },
  { id: 3, fromDate: "2025-07-01", toDate: "2025-09-30", fundId: 20, filename: "stmt_q3_2025.pdf" },
  { id: 4, fromDate: "2025-10-01", toDate: "2025-12-31", fundId: 20, filename: "stmt_q4_2025.pdf" },
  { id: 5, fromDate: "2026-01-01", toDate: "2026-03-31", fundId: 10, filename: "stmt_q1_2026.pdf" },
];

describe("Statement History Filters", () => {
  it("returns all statements when no filters are applied", () => {
    const result = filterStatements(MOCK_STATEMENTS, "", "", "all");
    expect(result).toHaveLength(5);
  });

  it("filters by fromDate correctly", () => {
    const result = filterStatements(MOCK_STATEMENTS, "2025-07-01", "", "all");
    expect(result).toHaveLength(3);
    expect(result.map((s) => s.id)).toEqual([3, 4, 5]);
  });

  it("filters by toDate correctly", () => {
    const result = filterStatements(MOCK_STATEMENTS, "", "2025-06-30", "all");
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.id)).toEqual([1, 2]);
  });

  it("filters by date range correctly", () => {
    const result = filterStatements(MOCK_STATEMENTS, "2025-04-01", "2025-09-30", "all");
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.id)).toEqual([2, 3]);
  });

  it("filters by fund selector correctly", () => {
    const result = filterStatements(MOCK_STATEMENTS, "", "", "20");
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.id)).toEqual([3, 4]);
  });

  it("combines date range and fund filter", () => {
    const result = filterStatements(MOCK_STATEMENTS, "2025-01-01", "2025-12-31", "10");
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.id)).toEqual([1, 2]);
  });

  it("returns empty array when no statements match", () => {
    const result = filterStatements(MOCK_STATEMENTS, "2030-01-01", "2030-12-31", "all");
    expect(result).toHaveLength(0);
  });
});

// ─── 2. Bulk statement generation input validation ─────────────────────────────

/**
 * Validate the bulk statement generation input.
 * Mirrors the validation logic in the generateAllStatements procedure.
 */
function validateBulkStatementInput(input: { fromDate: string; toDate: string }): {
  valid: boolean;
  error?: string;
} {
  if (!input.fromDate || !input.toDate) {
    return { valid: false, error: "fromDate and toDate are required" };
  }
  const from = new Date(input.fromDate);
  const to = new Date(input.toDate);
  if (isNaN(from.getTime()) || isNaN(to.getTime())) {
    return { valid: false, error: "Invalid date format" };
  }
  if (from > to) {
    return { valid: false, error: "fromDate must be before toDate" };
  }
  return { valid: true };
}

describe("Bulk Statement Generation Input Validation", () => {
  it("accepts valid date range", () => {
    const result = validateBulkStatementInput({ fromDate: "2026-01-01", toDate: "2026-03-31" });
    expect(result.valid).toBe(true);
  });

  it("rejects missing fromDate", () => {
    const result = validateBulkStatementInput({ fromDate: "", toDate: "2026-03-31" });
    expect(result.valid).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("rejects missing toDate", () => {
    const result = validateBulkStatementInput({ fromDate: "2026-01-01", toDate: "" });
    expect(result.valid).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("rejects fromDate after toDate", () => {
    const result = validateBulkStatementInput({ fromDate: "2026-12-31", toDate: "2026-01-01" });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("before");
  });

  it("accepts same-day range", () => {
    const result = validateBulkStatementInput({ fromDate: "2026-03-14", toDate: "2026-03-14" });
    expect(result.valid).toBe(true);
  });
});

// ─── 3. Audit Log Export Cron — CSV builder ────────────────────────────────────

/**
 * Replicated CSV builder from audit-log-export-cron.ts for unit testing.
 */
function buildAuditCsv(
  logs: Array<{
    createdAt: Date;
    userEmail?: string | null;
    entityType: string;
    entityId?: string | null;
    action: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }>
): string {
  const header = ["Timestamp", "User Email", "Entity Type", "Entity ID", "Action", "IP Address", "User Agent"];
  const csvRows = [header.join(",")];
  for (const log of logs) {
    const row = [
      new Date(log.createdAt).toISOString(),
      log.userEmail ?? "",
      log.entityType,
      log.entityId ?? "",
      log.action,
      log.ipAddress ?? "",
      (log.userAgent ?? "").replace(/"/g, '""'),
    ];
    csvRows.push(row.map((cell) => `"${cell}"`).join(","));
  }
  return csvRows.join("\n");
}

function countCsvRows(csv: string): number {
  if (!csv) return 0;
  const lines = csv.split("\n").filter((l) => l.trim().length > 0);
  return Math.max(0, lines.length - 1);
}

describe("Audit Log Export Cron — CSV Builder", () => {
  const MOCK_LOGS = [
    {
      createdAt: new Date("2026-03-10T09:00:00Z"),
      userEmail: "admin@example.com",
      entityType: "loan",
      entityId: "42",
      action: "updated",
      ipAddress: "192.168.1.1",
      userAgent: "Mozilla/5.0",
    },
    {
      createdAt: new Date("2026-03-11T14:30:00Z"),
      userEmail: "user@example.com",
      entityType: "investor",
      entityId: "7",
      action: "created",
      ipAddress: null,
      userAgent: null,
    },
  ];

  it("produces a CSV with a header row", () => {
    const csv = buildAuditCsv(MOCK_LOGS);
    const firstLine = csv.split("\n")[0];
    expect(firstLine).toContain("Timestamp");
    expect(firstLine).toContain("User Email");
    expect(firstLine).toContain("Action");
  });

  it("countCsvRows returns correct row count (excluding header)", () => {
    const csv = buildAuditCsv(MOCK_LOGS);
    expect(countCsvRows(csv)).toBe(2);
  });

  it("countCsvRows returns 0 for empty string", () => {
    expect(countCsvRows("")).toBe(0);
  });

  it("countCsvRows returns 0 for header-only CSV", () => {
    const csv = buildAuditCsv([]);
    expect(countCsvRows(csv)).toBe(0);
  });

  it("escapes double-quotes in userAgent field", () => {
    const logs = [
      {
        createdAt: new Date("2026-03-12T10:00:00Z"),
        userEmail: "test@test.com",
        entityType: "user",
        entityId: "1",
        action: "login",
        ipAddress: "10.0.0.1",
        userAgent: 'Mozilla/5.0 "special"',
      },
    ];
    const csv = buildAuditCsv(logs);
    expect(csv).toContain('""special""');
  });

  it("handles null optional fields gracefully", () => {
    const logs = [
      {
        createdAt: new Date("2026-03-12T10:00:00Z"),
        userEmail: null,
        entityType: "system",
        entityId: null,
        action: "startup",
        ipAddress: null,
        userAgent: null,
      },
    ];
    const csv = buildAuditCsv(logs);
    expect(countCsvRows(csv)).toBe(1);
    expect(csv).toContain('"system"');
    expect(csv).toContain('"startup"');
  });

  it("each data row has the same number of columns as the header", () => {
    const csv = buildAuditCsv(MOCK_LOGS);
    const lines = csv.split("\n").filter((l) => l.trim().length > 0);
    const headerCols = lines[0].split(",").length;
    for (let i = 1; i < lines.length; i++) {
      // Count commas outside quotes
      const cols = lines[i].split('","').length;
      expect(cols).toBe(headerCols);
    }
  });
});
