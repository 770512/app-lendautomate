/**
 * Sprint 190-192 RED tests
 *
 * Sprint 190 — Copy button: show error toast on failure
 * Sprint 191 — CSV export: add exportedAt timestamp column
 * Sprint 192 — templateResetLog: max-height scroll in HoverCard
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const dealsSrc = fs.readFileSync(
  path.resolve(__dirname, "../client/src/pages/Deals.tsx"),
  "utf-8"
);
const policySrc = fs.readFileSync(
  path.resolve(__dirname, "../client/src/pages/PolicyBuilder.tsx"),
  "utf-8"
);

/** Return a window of `after` chars after the first occurrence of `anchor` (plus `before` before). */
function section(src: string, anchor: string, after = 600, before = 200): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Sprint 190 ───────────────────────────────────────────────────────────────
describe("Sprint 190 — Copy button: show error toast on failure", () => {
  it("A1: the copyCSV catch block calls toast.error when both clipboard and execCommand fail", () => {
    // Anchor on the Sprint 190 comment inside the copyCSV catch block
    const win = section(dealsSrc, "Sprint 190", 800);
    expect(win).toMatch(/toast\.error/i);
  });

  it("A2: the toast.error message mentions 'Copy failed' or 'Download CSV'", () => {
    const win = section(dealsSrc, "Sprint 190", 800);
    expect(win).toMatch(/Copy failed|Download CSV/i);
  });

  it("A3: the error toast is only shown after both clipboard and execCommand have been attempted", () => {
    // The Sprint 190 comment should appear after the execCommand fallback (Sprint 187)
    const s190idx = dealsSrc.indexOf("Sprint 190");
    const s187idx = dealsSrc.indexOf("Sprint 187");
    expect(s190idx).toBeGreaterThan(s187idx);
  });

  it("B1: a Sprint 190 comment documents the error toast addition", () => {
    expect(dealsSrc).toMatch(/Sprint 190/i);
  });

  it("B2: toast is imported from sonner (already present) — no new import needed", () => {
    // toast from sonner is already imported; just verify it's still there
    expect(dealsSrc).toMatch(/import.*toast.*from.*sonner|from.*sonner.*toast/i);
  });
});

// ─── Sprint 191 ───────────────────────────────────────────────────────────────
describe("Sprint 191 — CSV export: add exportedAt timestamp column", () => {
  it("A1: the CSV header includes an 'exportedAt' column", () => {
    const win = section(dealsSrc, "Sprint 191", 800);
    expect(win).toMatch(/exportedAt/i);
    expect(win).toMatch(/header/i);
  });

  it("A2: the header string includes exportedAt as the last column", () => {
    // Find the header assignment line
    const headerIdx = dealsSrc.indexOf("dealName,run,date,scorePercent");
    expect(headerIdx).toBeGreaterThan(-1);
    const win = dealsSrc.slice(headerIdx, headerIdx + 120);
    expect(win).toMatch(/exportedAt/i);
  });

  it("A3: each CSV row appends the exportedAt ISO timestamp value", () => {
    // Anchor on the Sprint 191 comment inside downloadCSV
    const win = section(dealsSrc, "Sprint 191", 800);
    expect(win).toMatch(/exportedAt|new Date\(\)\.toISOString|isoTimestamp/i);
  });

  it("B1: the exportedAt value uses new Date().toISOString() or equivalent", () => {
    const win = section(dealsSrc, "Sprint 191", 800);
    expect(win).toMatch(/toISOString\(\)|new Date\(\)/i);
  });

  it("B2: a Sprint 191 comment documents the exportedAt column addition", () => {
    expect(dealsSrc).toMatch(/Sprint 191/i);
  });
});

// ─── Sprint 192 ───────────────────────────────────────────────────────────────
describe("Sprint 192 — templateResetLog: max-height scroll in HoverCard", () => {
  it("A1: the Reset history list container has max-h-32 or equivalent max-height class", () => {
    const win = section(policySrc, "Sprint 192", 800);
    expect(win).toMatch(/max-h-32|max-h-\[8rem\]|max-height.*8rem|max-height.*128px/i);
  });

  it("A2: the Reset history list container has overflow-y-auto or overflow-y-scroll", () => {
    const win = section(policySrc, "Sprint 192", 800);
    expect(win).toMatch(/overflow-y-auto|overflow-y-scroll|overflow.*auto/i);
  });

  it("A3: the scroll container wraps the templateResetLog map/list", () => {
    // The Sprint 192 comment should appear near the templateResetLog.filter map
    const s192idx = policySrc.indexOf("Sprint 192");
    const mapIdx = policySrc.indexOf("templateResetLog.filter", s192idx);
    expect(s192idx).toBeGreaterThan(-1);
    // map should be within 600 chars of the Sprint 192 comment
    expect(mapIdx - s192idx).toBeLessThan(600);
  });

  it("B1: a Sprint 192 comment documents the max-height scroll cap", () => {
    expect(policySrc).toMatch(/Sprint 192/i);
  });

  it("B2: the scroll container is a div (not the ul itself) to preserve list semantics", () => {
    const win = section(policySrc, "Sprint 192", 800);
    // Should have a div wrapper with max-h class around the ul/list
    expect(win).toMatch(/<div[^>]*max-h|className.*max-h.*overflow/i);
  });
});
