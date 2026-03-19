/**
 * Sprint 63 — Access History "Load more" → IntersectionObserver infinite scroll
 *
 * Tests verify:
 * A. The manual "Load more" Button is removed from AccessHistoryCard
 * B. An IntersectionObserver sentinel element is present
 * C. The observer callback increments the offset when intersecting
 * D. The useRef / useEffect pattern is used for the sentinel
 */
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const src = readFileSync("client/src/pages/LoanDetail.tsx", "utf8");

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A. Load more button removed ───────────────────────────────────────────────
describe("A. Load more button removed", () => {
  it("A1 — 'Load more' text does not appear in AccessHistoryCard", () => {
    // Find AccessHistoryCard function boundary
    const start = src.indexOf("function AccessHistoryCard");
    const end = src.indexOf("\nfunction ", start + 1);
    const cardSrc = src.slice(start, end > 0 ? end : start + 10000);
    expect(cardSrc).not.toMatch(/Load more/i);
  });
});

// ── B. Sentinel element present ───────────────────────────────────────────────
describe("B. IntersectionObserver sentinel", () => {
  it("B1 — sentinelRef or scrollRef useRef is declared in AccessHistoryCard", () => {
    const start = src.indexOf("function AccessHistoryCard");
    const end = src.indexOf("\nfunction ", start + 1);
    const cardSrc = src.slice(start, end > 0 ? end : start + 10000);
    expect(cardSrc).toMatch(/sentinelRef|scrollRef|loadMoreRef|bottomRef/);
  });
  it("B2 — IntersectionObserver is used in AccessHistoryCard", () => {
    const start = src.indexOf("function AccessHistoryCard");
    const end = src.indexOf("\nfunction ", start + 1);
    const cardSrc = src.slice(start, end > 0 ? end : start + 10000);
    expect(cardSrc).toMatch(/IntersectionObserver/);
  });
  it("B3 — sentinel ref is attached to a DOM element in the JSX", () => {
    const start = src.indexOf("function AccessHistoryCard");
    const end = src.indexOf("\nfunction ", start + 1);
    const cardSrc = src.slice(start, end > 0 ? end : start + 10000);
    expect(cardSrc).toMatch(/ref=\{(sentinelRef|scrollRef|loadMoreRef|bottomRef)\}/);
  });
});

// ── C. Observer increments offset ─────────────────────────────────────────────
describe("C. Observer increments offset", () => {
  it("C1 — IntersectionObserver callback calls setAccessLogOffset", () => {
    const block = section(src, "IntersectionObserver", 1000);
    expect(block).toMatch(/setAccessLogOffset/);
  });
  it("C2 — offset increment uses prev + N pattern or similar", () => {
    const block = section(src, "IntersectionObserver", 1500);
    expect(block).toMatch(/prev\s*\+\s*\d+|accessLogOffset\s*\+\s*\d+|setAccessLogOffset\s*\(\s*prev/);
  });
  it("C3 — observer only fires when hasMore is true", () => {
    const block = section(src, "IntersectionObserver", 2000);
    expect(block).toMatch(/hasMore/);
  });
});

// ── D. useRef / useEffect pattern ─────────────────────────────────────────────
describe("D. useRef / useEffect pattern", () => {
  it("D1 — useRef is imported or used in LoanDetail.tsx", () => {
    expect(src).toMatch(/useRef/);
  });
  it("D2 — observer is cleaned up with disconnect()", () => {
    const block = section(src, "IntersectionObserver", 2000);
    expect(block).toMatch(/disconnect/);
  });
});
