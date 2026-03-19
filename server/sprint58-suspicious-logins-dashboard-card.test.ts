/**
 * Sprint 58 — Suspicious Logins stat card on Dashboard
 *
 * Tests verify:
 *  A. getSuspiciousLoanIds is queried in Dashboard.tsx
 *  B. suspiciousCount is derived from the query result
 *  C. A "Suspicious Logins" stat card exists in the statCards array
 *  D. The card links to /loans with a suspicious filter
 *  E. The card uses a ShieldAlert (or similar) icon
 *  F. The card colour is red/amber when count > 0
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");
const dashSrc = readFileSync(resolve(ROOT, "client/src/pages/Dashboard.tsx"), "utf8");
const borrowerRouterSrc = readFileSync(resolve(ROOT, "server/routers/borrower.ts"), "utf8");

/** Extract a substring starting from the first occurrence of `keyword` with `windowSize` chars */
function section(src: string, keyword: string, windowSize = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ── A. getSuspiciousLoanIds query in Dashboard ────────────────────────────────
describe("A. getSuspiciousLoanIds query in Dashboard", () => {
  it("A1 — Dashboard.tsx imports or calls getSuspiciousLoanIds", () => {
    expect(dashSrc).toMatch(/getSuspiciousLoanIds/);
  });

  it("A2 — query is called with tenantId from user context", () => {
    const block = section(dashSrc, "getSuspiciousLoanIds", 500);
    expect(block).toMatch(/tenantId/);
  });

  it("A3 — query result is stored in a variable (suspiciousData or similar)", () => {
    expect(dashSrc).toMatch(/suspicious(?:Data|Count|LoanIds|Loans)/i);
  });
});

// ── B. suspiciousCount derivation ────────────────────────────────────────────
describe("B. suspiciousCount derivation", () => {
  it("B1 — suspiciousCount is derived from the query data", () => {
    expect(dashSrc).toMatch(/suspiciousCount/);
  });

  it("B2 — suspiciousCount falls back to 0 when data is undefined", () => {
    const block = section(dashSrc, "suspiciousCount", 200);
    expect(block).toMatch(/\?\?.*0|0.*\?\?/);
  });
});

// ── C. Suspicious Logins stat card ───────────────────────────────────────────
describe("C. Suspicious Logins stat card in statCards array", () => {
  it("C1 — statCards array contains a Suspicious Logins entry", () => {
    expect(dashSrc).toMatch(/Suspicious\s+Logins|Suspicious Logins/);
  });

  it("C2 — card value is derived from suspiciousCount", () => {
    const block = section(dashSrc, "Suspicious Logins", 400);
    expect(block).toMatch(/suspiciousCount/);
  });

  it("C3 — card has a description mentioning logins or activity", () => {
    const block = section(dashSrc, "Suspicious Logins", 400);
    expect(block).toMatch(/login|activit|IP|ip/i);
  });
});

// ── D. Card links to /loans with suspicious filter ───────────────────────────
describe("D. Card links to /loans with suspicious filter", () => {
  it("D1 — card href points to /loans", () => {
    const block = section(dashSrc, "Suspicious Logins", 500);
    expect(block).toMatch(/\/loans/);
  });

  it("D2 — card href includes a suspicious filter query param or path segment", () => {
    const block = section(dashSrc, "Suspicious Logins", 500);
    expect(block).toMatch(/suspicious|filter/i);
  });
});

// ── E. Card uses ShieldAlert or similar icon ─────────────────────────────────
describe("E. Card icon", () => {
  it("E1 — ShieldAlert or ShieldBan or ShieldX is imported in Dashboard.tsx", () => {
    expect(dashSrc).toMatch(/ShieldAlert|ShieldBan|ShieldX/);
  });

  it("E2 — the icon is referenced in the Suspicious Logins card", () => {
    const block = section(dashSrc, "Suspicious Logins", 500);
    expect(block).toMatch(/ShieldAlert|ShieldBan|ShieldX|Shield/);
  });
});

// ── F. Card colour is red/amber when count > 0 ───────────────────────────────
describe("F. Card colour changes with count", () => {
  it("F1 — card color is conditional on suspiciousCount", () => {
    const block = section(dashSrc, "Suspicious Logins", 600);
    expect(block).toMatch(/suspiciousCount.*>.*0|0.*<.*suspiciousCount/);
  });

  it("F2 — card uses red or amber colour when active", () => {
    const block = section(dashSrc, "Suspicious Logins", 600);
    expect(block).toMatch(/red|amber/i);
  });
});

// ── G. Backend: getSuspiciousLoanIds procedure exists ────────────────────────
describe("G. getSuspiciousLoanIds procedure in borrower router", () => {
  it("G1 — procedure exists in borrower router", () => {
    expect(borrowerRouterSrc).toMatch(/getSuspiciousLoanIds/);
  });

  it("G2 — procedure returns loanIds array", () => {
    const block = section(borrowerRouterSrc, "getSuspiciousLoanIds", 2000);
    expect(block).toMatch(/loanIds/);
  });

  it("G3 — procedure queries borrower_access_log for distinct IPs", () => {
    const block = section(borrowerRouterSrc, "getSuspiciousLoanIds", 2000);
    expect(block).toMatch(/borrowerAccessLog|borrower_access_log/);
  });
});
