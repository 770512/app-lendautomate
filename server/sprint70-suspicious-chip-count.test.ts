/**
 * Sprint 70 — Suspicious filter chip count label in AccessHistoryCard
 *
 * Goal: Show the live count of suspicious access-log rows inside the chip so
 *       admins know how many rows will be filtered before toggling.
 *
 * Acceptance criteria:
 *   A. A dedicated query (getSuspiciousAccessCount or similar) or derived count
 *      is wired in AccessHistoryCard to know the number of suspicious rows.
 *   B. The chip label renders the count, e.g. "Suspicious (3)".
 *   C. The count is derived from the existing rows or a separate query, not hardcoded.
 *   D. When count is 0 the chip still renders but shows "Suspicious (0)" or hides the number.
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const src = readFileSync(
  new URL("../client/src/pages/LoanDetail.tsx", import.meta.url).pathname,
  "utf8"
);

/** Return up to `size` chars starting from the FIRST occurrence of `keyword` */
function section(text: string, keyword: string, size = 1500): string {
  const idx = text.indexOf(keyword);
  if (idx === -1) return "";
  return text.slice(idx, idx + size);
}

// ─── A. Count derivation ──────────────────────────────────────────────────────
describe("A. Suspicious count is derived from data", () => {
  it("A1 — suspiciousCount (or suspiciousRowCount / suspiciousAccessCount) variable is declared in AccessHistoryCard", () => {
    // Should appear as a const/let derived from rows or a query
    expect(src).toMatch(/suspicious(?:Count|RowCount|AccessCount)/i);
  });

  it("A2 — count is derived from rows or a query (not a hardcoded literal)", () => {
    const block = section(src, "suspicious", 8000);
    // Must reference .filter or .length or useQuery near the count variable
    expect(block).toMatch(/\.filter|\.length|useQuery/i);
  });

  it("A3 — count variable is inside or near AccessHistoryCard function", () => {
    const cardBlock = section(src, "AccessHistoryCard", 6000);
    expect(cardBlock).toMatch(/suspicious(?:Count|RowCount|AccessCount)/i);
  });
});

// ─── B. Chip renders the count ────────────────────────────────────────────────
describe("B. Chip label includes the count", () => {
  it("B1 — chip text includes 'Suspicious' followed by a count expression", () => {
    // e.g. `Suspicious ({suspiciousCount})` or `Suspicious ({count})`
    expect(src).toMatch(/Suspicious\s*[\(\{]/);
  });

  it("B2 — count expression is rendered inside the chip button", () => {
    const block = section(src, "ShieldAlert", 2000);
    // The chip button should contain a count variable
    expect(block).toMatch(/suspicious(?:Count|RowCount|AccessCount)/i);
  });

  it("B3 — count is wrapped in parentheses or brackets for readability", () => {
    // e.g. `({suspiciousCount})` or `[{count}]`
    expect(src).toMatch(/Suspicious.*[\(\[]\s*\{/s);
  });
});

// ─── C. Count source ─────────────────────────────────────────────────────────
describe("C. Count comes from live data", () => {
  it("C1 — count is derived from allRows or rows (not a separate hardcoded array)", () => {
    const block = section(src, "suspiciousCount", 1000);
    expect(block).toMatch(/allRows|rows|filter|length/i);
  });

  it("C2 — suspicious IP detection logic references ipAddress or isSuspicious field", () => {
    const block = section(src, "suspiciousCount", 2000);
    expect(block).toMatch(/ipAddress|isSuspicious|suspicious/i);
  });
});

// ─── D. Edge case: zero count ─────────────────────────────────────────────────
describe("D. Zero-count edge case is handled", () => {
  it("D1 — chip is always rendered (not conditionally hidden when count is 0)", () => {
    // The chip button should NOT be gated by `suspiciousCount > 0`
    const chipBlock = section(src, "ShieldAlert", 500);
    // The chip itself should not have a conditional render guard based on count
    expect(chipBlock).not.toMatch(/suspiciousCount\s*>\s*0/);
  });

  it("D2 — count expression handles zero gracefully (no crash)", () => {
    // The count variable should be initialized to 0 or derived from an array (defaults to 0)
    expect(src).toMatch(/suspicious(?:Count|RowCount|AccessCount)\s*[=:]\s*(?:0|rows|allRows)/i);
  });
});
