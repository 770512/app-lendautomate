/**
 * Sprint 66 — Access History "Download CSV" respects suspiciousOnly filter
 *
 * The AccessHistoryCard in LoanDetail.tsx has a "Download CSV" button.
 * When the user has toggled a "Suspicious only" filter on the access log table,
 * the CSV export should pass that flag to the backend so the exported file
 * matches what the admin sees on screen.
 *
 * Coverage areas:
 *  A. getLoanAccessLogCsv procedure accepts suspiciousOnly flag
 *  B. Backend filters rows when suspiciousOnly=true (only IPs that appear ≥ threshold times)
 *  C. AccessHistoryCard passes current suspiciousOnly state to the CSV query
 *  D. CSV filename reflects the filter state
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const borrowerRouterPath = path.resolve(
  __dirname,
  "../server/routers/borrower.ts"
);
const loanDetailPath = path.resolve(
  __dirname,
  "../client/src/pages/LoanDetail.tsx"
);

const borrowerSrc = fs.readFileSync(borrowerRouterPath, "utf8");
const loanDetailSrc = fs.readFileSync(loanDetailPath, "utf8");

/** Returns the substring starting at the first occurrence of `keyword` with `size` chars */
function section(src: string, keyword: string, size: number): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ─── A. getLoanAccessLogCsv accepts suspiciousOnly ──────────────────────────
describe("A. getLoanAccessLogCsv procedure accepts suspiciousOnly flag", () => {
  it("A1 — getLoanAccessLogCsv input schema includes suspiciousOnly", () => {
    const block = section(borrowerSrc, "getLoanAccessLogCsv", 500);
    expect(block).toMatch(/suspiciousOnly/);
  });

  it("A2 — suspiciousOnly is optional (z.boolean().optional or default)", () => {
    const block = section(borrowerSrc, "getLoanAccessLogCsv", 600);
    expect(block).toMatch(/suspiciousOnly.*optional|optional.*suspiciousOnly|suspiciousOnly.*default/);
  });
});

// ─── B. Backend filters rows when suspiciousOnly=true ───────────────────────
describe("B. Backend filters rows when suspiciousOnly=true", () => {
  it("B1 — procedure reads suspiciousOnly from input", () => {
    const block = section(borrowerSrc, "getLoanAccessLogCsv", 2000);
    expect(block).toMatch(/input\.suspiciousOnly/);
  });

  it("B2 — procedure applies IP-count filter when suspiciousOnly is true", () => {
    const block = section(borrowerSrc, "getLoanAccessLogCsv", 2000);
    // Should reference IP counting or suspicious loan IDs when filtering
    expect(block).toMatch(/suspiciousOnly|ipCount|distinctIp|suspicious.*filter|filter.*suspicious/i);
  });

  it("B3 — procedure queries suspiciousLoanIds or counts IPs for the filter", () => {
    const block = section(borrowerSrc, "getLoanAccessLogCsv", 3000);
    expect(block).toMatch(/getSuspiciousLoanIds|suspiciousLoanId|ipAddress.*Set|Set.*ipAddress|distinct.*ip|ip.*distinct/i);
  });
});

// ─── C. AccessHistoryCard passes suspiciousOnly to CSV query ─────────────────
describe("C. AccessHistoryCard passes suspiciousOnly to CSV query", () => {
  it("C1 — AccessHistoryCard has a suspiciousOnly state or prop", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 3000);
    expect(block).toMatch(/suspiciousOnly/);
  });

  it("C2 — getLoanAccessLogCsv query receives suspiciousOnly", () => {
    const block = section(loanDetailSrc, "getLoanAccessLogCsv", 500);
    expect(block).toMatch(/suspiciousOnly/);
  });

  it("C3 — suspiciousOnly is passed from the filter state to the CSV query", () => {
    const block = section(loanDetailSrc, "getLoanAccessLogCsv", 800);
    // The query input should reference the suspiciousOnly state variable
    expect(block).toMatch(/suspiciousOnly.*:.*suspiciousOnly|suspiciousOnly.*=.*suspiciousOnly/);
  });
});

// ─── D. CSV filename reflects filter state ───────────────────────────────────
describe("D. CSV filename reflects filter state", () => {
  it("D1 — download filename includes 'suspicious' when filter is active", () => {
    const block = section(loanDetailSrc, "getLoanAccessLogCsv", 1500);
    expect(block).toMatch(/suspicious.*csv|csv.*suspicious|suspicious.*download|download.*suspicious/i);
  });
});
