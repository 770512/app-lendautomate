/**
 * Sprint 199-201 RED tests
 *
 * Sprint 199 — isCopying: timeout safety net
 *   Add setTimeout(() => setIsCopying(false), 5000) fallback so the Copy button
 *   never stays permanently disabled if the clipboard API hangs.
 *
 * Sprint 200 — Clear all: also collapse Reset history
 *   After confirming Clear all, call setShowResetHistory(null) to auto-collapse
 *   the now-empty Reset history section.
 *
 * Sprint 201 — lastExportedAt: show in CSV filename
 *   Append the export date to the CSV filename
 *   (e.g., LN-2024-0042-score-trend-2026-03-20.csv).
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const DEALS_PATH = path.resolve(
  __dirname,
  "../client/src/pages/Deals.tsx"
);
const POLICY_PATH = path.resolve(
  __dirname,
  "../client/src/pages/PolicyBuilder.tsx"
);

const dealsSrc = fs.readFileSync(DEALS_PATH, "utf8");
const policySrc = fs.readFileSync(POLICY_PATH, "utf8");

/** Return a window of text around the first occurrence of `anchor` */
function section(
  src: string,
  anchor: string,
  before = 200,
  after = 800
): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Sprint 199 ───────────────────────────────────────────────────────────────

describe("Sprint 199: isCopying timeout safety net", () => {
  it("A1 — Sprint 199 comment exists in Deals.tsx", () => {
    expect(dealsSrc).toContain("Sprint 199");
  });

  it("A2 — setTimeout with 5000ms is added in the copyCSV onClick", () => {
    // The safety-net setTimeout should be in the copyCSV onClick area
    const win = section(dealsSrc, "Sprint 199", 100, 1500);
    expect(win).toMatch(/setTimeout\s*\(\s*\(\s*\)\s*=>/);
    expect(win).toContain("5000");
  });

  it("A3 — setTimeout calls setIsCopying(false)", () => {
    const win = section(dealsSrc, "Sprint 199", 100, 1500);
    expect(win).toMatch(/setIsCopying\s*\(\s*false\s*\)/);
  });

  it("B1 — setTimeout is placed before the clipboard write (safety net fires regardless)", () => {
    // The setTimeout should appear before the navigator.clipboard call in the onClick
    const win = section(dealsSrc, "Sprint 199", 100, 2000);
    const timeoutIdx = win.indexOf("setTimeout");
    const clipboardIdx = win.indexOf("navigator.clipboard");
    expect(timeoutIdx).toBeGreaterThan(-1);
    expect(clipboardIdx).toBeGreaterThan(-1);
    expect(timeoutIdx).toBeLessThan(clipboardIdx);
  });

  it("B2 — isCopying state still exists in Deals.tsx", () => {
    expect(dealsSrc).toContain("isCopying");
    expect(dealsSrc).toContain("setIsCopying");
  });
});

// ─── Sprint 200 ───────────────────────────────────────────────────────────────

describe("Sprint 200: Clear all — also collapse Reset history", () => {
  it("A1 — Sprint 200 comment exists in PolicyBuilder.tsx", () => {
    expect(policySrc).toContain("Sprint 200");
  });

  it("A2 — setShowResetHistory(null) is called in the Clear all confirm handler", () => {
    // Anchor on the Sprint 198 filter line (inside the AlertDialog confirm handler)
    const win = section(policySrc, "Sprint 198: filter out all entries", 50, 600);
    expect(win).toMatch(/setShowResetHistory\s*\(\s*null\s*\)/);
  });

  it("A3 — setShowResetHistory(null) appears after setTemplateResetLog in the confirm handler", () => {
    const win = section(policySrc, "Sprint 198: filter out all entries", 50, 600);
    const filterIdx = win.indexOf("setTemplateResetLog");
    const collapseIdx = win.indexOf("setShowResetHistory(null)");
    expect(filterIdx).toBeGreaterThan(-1);
    expect(collapseIdx).toBeGreaterThan(-1);
    expect(collapseIdx).toBeGreaterThan(filterIdx);
  });

  it("B1 — setClearAllLogTemplate(null) still closes the dialog after Clear all", () => {
    const win = section(policySrc, "Sprint 198: filter out all entries", 50, 600);
    expect(win).toMatch(/setClearAllLogTemplate\s*\(\s*null\s*\)/);
  });

  it("B2 — showResetHistory state still exists in PolicyBuilder.tsx", () => {
    expect(policySrc).toContain("showResetHistory");
    expect(policySrc).toContain("setShowResetHistory");
  });
});

// ─── Sprint 201 ───────────────────────────────────────────────────────────────

describe("Sprint 201: lastExportedAt in CSV filename", () => {
  it("A1 — Sprint 201 comment exists in Deals.tsx", () => {
    expect(dealsSrc).toContain("Sprint 201");
  });

  it("A2 — downloadCSV builds a date-stamped filename", () => {
    // Anchor on the Sprint 201 comment (right above the exportDateStr line)
    const win = section(dealsSrc, "Sprint 201", 50, 400);
    // Should contain a date string derived from exportedAt or new Date()
    expect(win).toMatch(/score-trend.*\$\{/);
    // The filename template should include a date segment
    expect(win).toMatch(/toISOString\(\)\.slice\(0,\s*10\)|\.split\(["'T]["']\)\[0\]|dateStr|exportDate/);
  });

  it("A3 — the filename uses loanNumber as prefix", () => {
    const win = section(dealsSrc, "Sprint 201", 50, 400);
    expect(win).toMatch(/\$\{loanNumber\}.*score-trend/);
  });

  it("B1 — the filename ends with .csv", () => {
    const win = section(dealsSrc, "Sprint 201", 50, 400);
    expect(win).toContain(".csv");
  });

  it("B2 — a date variable is derived from exportedAt or new Date() for the filename", () => {
    // Look for the date extraction near the a.download assignment
    const win = section(dealsSrc, "Sprint 201", 100, 1000);
    expect(win).toMatch(/toISOString|dateStr|exportDate|slice\(0,\s*10\)/);
  });
});
