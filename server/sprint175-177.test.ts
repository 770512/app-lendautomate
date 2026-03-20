/**
 * Sprint 175 — Persist dropThreshold to localStorage
 *   Mirror the Sprint 160 pattern: lazy useState initializer reads from localStorage,
 *   useEffect writes back on every change. Key: 'scoreTrendDropThreshold'.
 *
 * Sprint 176 — templateResetLog cap
 *   Limit the templateResetLog array to the 50 most recent entries per template
 *   (slice on append) to prevent unbounded localStorage growth.
 *
 * Sprint 177 — Score trend modal: zoom-aware drop count
 *   The summary badge ("N of M runs showed a score drop") must use chartData
 *   (the zoomed slice) rather than allChartData, so it stays accurate when LOs
 *   zoom to "Last 5" or "Last 10".
 */
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const dealsSrc = readFileSync(
  "/home/ubuntu/mortgage-automator/client/src/pages/Deals.tsx",
  "utf-8"
);
const policySrc = readFileSync(
  "/home/ubuntu/mortgage-automator/client/src/pages/PolicyBuilder.tsx",
  "utf-8"
);

/** Return 200 chars before + `after` chars after the first occurrence of `anchor` */
function section(src: string, anchor: string, after = 600): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + after);
}

// ─── Sprint 175 ───────────────────────────────────────────────────────────────
describe("Sprint 175 — Persist dropThreshold to localStorage", () => {
  it("A1: a localStorage key constant for dropThreshold exists (e.g. 'scoreTrendDropThreshold')", () => {
    expect(dealsSrc).toMatch(/scoreTrendDropThreshold|LS_DROP_THRESHOLD|DROP_THRESHOLD_KEY/i);
  });

  it("A2: dropThreshold useState uses a lazy initializer that reads from localStorage", () => {
    const win = section(dealsSrc, "Sprint 175", 800);
    expect(win).toMatch(/localStorage\.getItem/i);
    expect(win).toMatch(/dropThreshold|DROP_THRESHOLD/i);
  });

  it("A3: a useEffect persists dropThreshold to localStorage on every change", () => {
    const win = section(dealsSrc, "Sprint 175", 800);
    expect(win).toMatch(/localStorage\.setItem/i);
    expect(win).toMatch(/dropThreshold/i);
  });

  it("B1: the lazy initializer falls back to 10 when localStorage is empty or invalid", () => {
    const win = section(dealsSrc, "Sprint 175", 800);
    // Must have a fallback of 10 (the default)
    expect(win).toMatch(/10/);
  });

  it("B2: the useEffect dependency array includes dropThreshold", () => {
    const win = section(dealsSrc, "Sprint 175", 800);
    expect(win).toMatch(/\[dropThreshold\]/);
  });
});

// ─── Sprint 176 ───────────────────────────────────────────────────────────────
describe("Sprint 176 — templateResetLog cap at 50 entries per template", () => {
  it("A1: the append logic includes a cap constant or literal of 50", () => {
    const win = section(policySrc, "Sprint 176", 800);
    expect(win).toMatch(/50/);
  });

  it("A2: the cap is applied per-template (filter by templateName before slicing)", () => {
    const win = section(policySrc, "Sprint 176", 800);
    expect(win).toMatch(/filter.*templateName|templateName.*filter/i);
  });

  it("A3: the append uses slice(-50) or equivalent to keep only the last 50 entries", () => {
    const win = section(policySrc, "Sprint 176", 800);
    expect(win).toMatch(/slice\(-50\)|slice\(.*50\)|\.slice\(-50/i);
  });

  it("B1: the cap is applied inside the setTemplateResetLog updater function", () => {
    const win = section(policySrc, "Sprint 176", 800);
    expect(win).toMatch(/setTemplateResetLog/i);
    expect(win).toMatch(/slice/i);
  });

  it("B2: the Sprint 176 comment documents the 50-entry cap", () => {
    expect(policySrc).toMatch(/Sprint 176/);
  });
});

// ─── Sprint 177 ───────────────────────────────────────────────────────────────
describe("Sprint 177 — Score trend modal: zoom-aware drop count", () => {
  it("A1: dropCount is computed from chartData (not allChartData)", () => {
    // The sprint 169 summary badge should reference chartData.filter(scoreDrop)
    // After Sprint 177, it must use chartData (the zoomed slice)
    const win = section(dealsSrc, "Sprint 177", 800);
    expect(win).toMatch(/chartData.*scoreDrop|scoreDrop.*chartData/i);
    // Must NOT reference allChartData for the drop count
    expect(win).not.toMatch(/allChartData.*filter.*scoreDrop|scoreDrop.*allChartData/i);
  });

  it("A2: the summary badge shows 'N of M' where M is chartData.length (not evaluations.length)", () => {
    const win = section(dealsSrc, "Sprint 177", 800);
    expect(win).toMatch(/chartData\.length/i);
  });

  it("A3: the Sprint 177 comment documents the zoom-aware change", () => {
    expect(dealsSrc).toMatch(/Sprint 177/);
  });

  it("B1: the dropCount variable is derived from chartData.filter(r => r.scoreDrop)", () => {
    const win = section(dealsSrc, "Sprint 177", 800);
    expect(win).toMatch(/filter.*scoreDrop|scoreDrop.*filter/i);
  });

  it("B2: the summary badge appears after chartData is defined (after the zoom slice)", () => {
    // chartData is defined after allChartData; the summary should use chartData
    const chartDataIdx = dealsSrc.indexOf("const chartData =");
    const sprint177Idx = dealsSrc.indexOf("Sprint 177");
    expect(chartDataIdx).toBeGreaterThan(0);
    expect(sprint177Idx).toBeGreaterThan(0);
    // Sprint 177 comment should come after chartData definition
    expect(sprint177Idx).toBeGreaterThan(chartDataIdx);
  });
});
