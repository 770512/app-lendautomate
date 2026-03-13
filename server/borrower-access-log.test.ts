/**
 * Borrower Access Log — TDD test suite
 *
 * Tests pure business-logic helpers that operate on in-memory access-log rows.
 * No DB or tRPC context required — all functions are extracted/mirrored here.
 */
import { describe, it, expect } from "vitest";

// ─── Types ────────────────────────────────────────────────────────────────────

type AccessLogRow = {
  id: number;
  tenantId: number;
  loanId: number;
  loanNumber: string | null;
  borrowerEmail: string;
  borrowerName: string | null;
  method: "email_otp" | "sms_otp";
  ipAddress: string | null;
  userAgent: string | null;
  sessionToken: string | null;
  loggedInAt: number; // Unix ms
};

// ─── Pure helpers (mirrors of server logic) ───────────────────────────────────

/** Filter rows by method */
function filterByMethod(
  rows: AccessLogRow[],
  method: "email_otp" | "sms_otp" | "all"
): AccessLogRow[] {
  if (method === "all") return rows;
  return rows.filter((r) => r.method === method);
}

/** Filter rows by email search (case-insensitive substring) */
function filterBySearch(rows: AccessLogRow[], search: string): AccessLogRow[] {
  const q = search.toLowerCase();
  return rows.filter((r) => r.borrowerEmail.toLowerCase().includes(q));
}

/** Filter rows by time range */
function filterByTimeRange(
  rows: AccessLogRow[],
  fromTs?: number,
  toTs?: number
): AccessLogRow[] {
  return rows.filter((r) => {
    if (fromTs !== undefined && r.loggedInAt < fromTs) return false;
    if (toTs !== undefined && r.loggedInAt > toTs) return false;
    return true;
  });
}

/** Sort by loggedInAt descending (newest first) */
function sortDesc(rows: AccessLogRow[]): AccessLogRow[] {
  return [...rows].sort((a, b) => b.loggedInAt - a.loggedInAt);
}

/** Paginate rows */
function paginate(rows: AccessLogRow[], page: number, pageSize: number): AccessLogRow[] {
  const start = (page - 1) * pageSize;
  return rows.slice(start, start + pageSize);
}

/** Tenant isolation: only return rows for the given tenantId */
function isolateTenant(rows: AccessLogRow[], tenantId: number): AccessLogRow[] {
  return rows.filter((r) => r.tenantId === tenantId);
}

/** Build a CSV line from a row */
function rowToCsvLine(r: AccessLogRow): string {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [
    esc(new Date(r.loggedInAt).toISOString()),
    esc(r.borrowerEmail),
    esc(r.borrowerName),
    esc(r.loanId),
    esc(r.method),
    esc(r.ipAddress),
    esc(r.userAgent),
    esc(r.sessionToken),
  ].join(",");
}

/** Detect suspicious activity: ≥ threshold unique IPs in a short window */
function detectSuspiciousIps(
  rows: AccessLogRow[],
  loanId: number,
  windowMs: number,
  threshold: number,
  now: number
): boolean {
  const windowRows = rows.filter(
    (r) => r.loanId === loanId && r.loggedInAt >= now - windowMs
  );
  const uniqueIps = new Set(windowRows.map((r) => r.ipAddress).filter(Boolean));
  return uniqueIps.size >= threshold;
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const NOW = 1_700_000_000_000; // fixed epoch for determinism

function makeRow(overrides: Partial<AccessLogRow> = {}): AccessLogRow {
  return {
    id: 1,
    tenantId: 10,
    loanId: 100,
    loanNumber: "LN-2024-001",
    borrowerEmail: "alice@example.com",
    borrowerName: "Alice Smith",
    method: "email_otp",
    ipAddress: "192.168.1.1",
    userAgent: "Mozilla/5.0",
    sessionToken: "abc123def456",
    loggedInAt: NOW,
    ...overrides,
  };
}

const ROWS: AccessLogRow[] = [
  makeRow({ id: 1, borrowerEmail: "alice@example.com", method: "email_otp", loggedInAt: NOW - 3000, ipAddress: "1.2.3.4" }),
  makeRow({ id: 2, borrowerEmail: "bob@example.com",   method: "sms_otp",   loggedInAt: NOW - 2000, ipAddress: "5.6.7.8" }),
  makeRow({ id: 3, borrowerEmail: "carol@example.com", method: "email_otp", loggedInAt: NOW - 1000, ipAddress: "9.10.11.12" }),
  makeRow({ id: 4, borrowerEmail: "alice@example.com", method: "sms_otp",   loggedInAt: NOW,        ipAddress: "1.2.3.4" }),
  makeRow({ id: 5, tenantId: 99, borrowerEmail: "eve@other.com", method: "email_otp", loggedInAt: NOW - 500, ipAddress: "13.14.15.16" }),
];

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Borrower Access Log — method filter", () => {
  it("returns all rows when method is 'all'", () => {
    const result = filterByMethod(ROWS, "all");
    expect(result).toHaveLength(ROWS.length);
  });

  it("returns only email_otp rows", () => {
    const result = filterByMethod(ROWS, "email_otp");
    expect(result.every((r) => r.method === "email_otp")).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it("returns only sms_otp rows", () => {
    const result = filterByMethod(ROWS, "sms_otp");
    expect(result.every((r) => r.method === "sms_otp")).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it("returns empty array when no rows match", () => {
    const result = filterByMethod([], "sms_otp");
    expect(result).toHaveLength(0);
  });
});

describe("Borrower Access Log — email search filter", () => {
  it("matches partial email (case-insensitive)", () => {
    const result = filterBySearch(ROWS, "alice");
    expect(result.every((r) => r.borrowerEmail.includes("alice"))).toBe(true);
    expect(result.length).toBe(2);
  });

  it("returns all rows for empty search string", () => {
    const result = filterBySearch(ROWS, "");
    expect(result).toHaveLength(ROWS.length);
  });

  it("returns empty array when no match", () => {
    const result = filterBySearch(ROWS, "zzz-no-match");
    expect(result).toHaveLength(0);
  });

  it("is case-insensitive", () => {
    const lower = filterBySearch(ROWS, "alice");
    const upper = filterBySearch(ROWS, "ALICE");
    expect(lower.length).toBe(upper.length);
  });
});

describe("Borrower Access Log — time range filter", () => {
  it("returns rows within fromTs–toTs window", () => {
    const result = filterByTimeRange(ROWS, NOW - 2500, NOW - 500);
    expect(result.every((r) => r.loggedInAt >= NOW - 2500 && r.loggedInAt <= NOW - 500)).toBe(true);
  });

  it("returns rows from fromTs onwards when toTs is omitted", () => {
    const result = filterByTimeRange(ROWS, NOW - 1500);
    expect(result.every((r) => r.loggedInAt >= NOW - 1500)).toBe(true);
  });

  it("returns rows up to toTs when fromTs is omitted", () => {
    const result = filterByTimeRange(ROWS, undefined, NOW - 1500);
    expect(result.every((r) => r.loggedInAt <= NOW - 1500)).toBe(true);
  });

  it("returns all rows when neither bound is given", () => {
    const result = filterByTimeRange(ROWS);
    expect(result).toHaveLength(ROWS.length);
  });
});

describe("Borrower Access Log — sort order", () => {
  it("sorts rows newest-first", () => {
    const sorted = sortDesc(ROWS);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1].loggedInAt).toBeGreaterThanOrEqual(sorted[i].loggedInAt);
    }
  });

  it("does not mutate the original array", () => {
    const original = [...ROWS];
    sortDesc(ROWS);
    expect(ROWS.map((r) => r.id)).toEqual(original.map((r) => r.id));
  });
});

describe("Borrower Access Log — pagination", () => {
  it("returns the correct slice for page 1", () => {
    const result = paginate(ROWS, 1, 2);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe(ROWS[0].id);
  });

  it("returns the correct slice for page 2", () => {
    const result = paginate(ROWS, 2, 2);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe(ROWS[2].id);
  });

  it("returns fewer items on the last page", () => {
    const result = paginate(ROWS, 3, 2);
    expect(result.length).toBeLessThanOrEqual(2);
  });

  it("returns empty array for out-of-range page", () => {
    const result = paginate(ROWS, 100, 10);
    expect(result).toHaveLength(0);
  });
});

describe("Borrower Access Log — tenant isolation", () => {
  it("only returns rows for the given tenantId", () => {
    const result = isolateTenant(ROWS, 10);
    expect(result.every((r) => r.tenantId === 10)).toBe(true);
  });

  it("excludes rows from other tenants", () => {
    const result = isolateTenant(ROWS, 10);
    expect(result.find((r) => r.tenantId === 99)).toBeUndefined();
  });

  it("returns empty array for unknown tenantId", () => {
    const result = isolateTenant(ROWS, 9999);
    expect(result).toHaveLength(0);
  });
});

describe("Borrower Access Log — CSV export", () => {
  it("produces a comma-separated line with 8 fields", () => {
    const line = rowToCsvLine(ROWS[0]);
    expect(line.split(",")).toHaveLength(8);
  });

  it("first field is an ISO timestamp", () => {
    const line = rowToCsvLine(ROWS[0]);
    const ts = line.split(",")[0];
    expect(() => new Date(ts).toISOString()).not.toThrow();
  });

  it("second field is the borrower email", () => {
    const line = rowToCsvLine(ROWS[0]);
    expect(line.split(",")[1]).toBe("alice@example.com");
  });

  it("escapes commas in field values with double-quotes", () => {
    const row = makeRow({ borrowerName: "Smith, Alice" });
    const line = rowToCsvLine(row);
    expect(line).toContain('"Smith, Alice"');
  });

  it("null values become empty strings", () => {
    const row = makeRow({ ipAddress: null, userAgent: null });
    const line = rowToCsvLine(row);
    const parts = line.split(",");
    // ipAddress is field index 5, userAgent is 6
    expect(parts[5]).toBe("");
    expect(parts[6]).toBe("");
  });
});

describe("Borrower Access Log — suspicious IP detection", () => {
  const SUSPICIOUS_ROWS: AccessLogRow[] = [
    makeRow({ id: 10, loanId: 200, ipAddress: "1.1.1.1", loggedInAt: NOW - 1000 }),
    makeRow({ id: 11, loanId: 200, ipAddress: "2.2.2.2", loggedInAt: NOW - 800 }),
    makeRow({ id: 12, loanId: 200, ipAddress: "3.3.3.3", loggedInAt: NOW - 600 }),
    makeRow({ id: 13, loanId: 200, ipAddress: "4.4.4.4", loggedInAt: NOW - 400 }),
    makeRow({ id: 14, loanId: 200, ipAddress: "5.5.5.5", loggedInAt: NOW - 200 }),
    makeRow({ id: 15, loanId: 300, ipAddress: "6.6.6.6", loggedInAt: NOW - 100 }), // different loan
  ];

  it("flags when unique IPs meet or exceed threshold", () => {
    expect(detectSuspiciousIps(SUSPICIOUS_ROWS, 200, 5 * 60 * 1000, 5, NOW)).toBe(true);
  });

  it("does not flag when unique IPs are below threshold", () => {
    expect(detectSuspiciousIps(SUSPICIOUS_ROWS, 200, 5 * 60 * 1000, 6, NOW)).toBe(false);
  });

  it("does not flag rows outside the time window", () => {
    // All rows are within 1000ms of NOW; window of 500ms should exclude the oldest
    expect(detectSuspiciousIps(SUSPICIOUS_ROWS, 200, 500, 5, NOW)).toBe(false);
  });

  it("does not flag rows for a different loanId", () => {
    expect(detectSuspiciousIps(SUSPICIOUS_ROWS, 300, 5 * 60 * 1000, 2, NOW)).toBe(false);
  });

  it("handles empty rows without throwing", () => {
    expect(detectSuspiciousIps([], 200, 5 * 60 * 1000, 1, NOW)).toBe(false);
  });
});
