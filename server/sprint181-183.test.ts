/**
 * Sprint 181-183 RED tests
 *
 * Sprint 181 — Persist expandedRun to sessionStorage
 * Sprint 182 — CSV export: include runCount column
 * Sprint 183 — templateResetLog: show resetter avatar initials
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

/** Return a window of `after` chars after the first occurrence of `anchor` (plus 200 before). */
function section(src: string, anchor: string, after = 600): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + after);
}

// ─── Sprint 181 ───────────────────────────────────────────────────────────────
describe("Sprint 181 — Persist expandedRun to sessionStorage", () => {
  it("A1: expandedRun state is initialised from sessionStorage using a lazy initializer", () => {
    const win = section(dealsSrc, "Sprint 181", 800);
    expect(win).toMatch(/sessionStorage/i);
    expect(win).toMatch(/scoreTrendExpandedRun/i);
  });

  it("A2: the lazy initializer parses the stored value as a number (or null)", () => {
    const win = section(dealsSrc, "Sprint 181", 800);
    // Must parse to number: parseInt, Number(), or JSON.parse
    expect(win).toMatch(/parseInt|Number\(|JSON\.parse/i);
  });

  it("A3: a useEffect writes expandedRun back to sessionStorage on every change", () => {
    const win = section(dealsSrc, "Sprint 181", 1000);
    expect(win).toMatch(/useEffect/i);
    expect(win).toMatch(/sessionStorage\.setItem/i);
    expect(win).toMatch(/scoreTrendExpandedRun/i);
  });

  it("B1: when expandedRun is null the stored value is cleared or set to empty", () => {
    const win = section(dealsSrc, "Sprint 181", 1000);
    // On null: removeItem or setItem with empty/null sentinel
    expect(win).toMatch(/removeItem|setItem.*null|setItem.*""/i);
  });

  it("B2: the sessionStorage key is exactly 'scoreTrendExpandedRun'", () => {
    expect(dealsSrc).toContain("scoreTrendExpandedRun");
  });
});

// ─── Sprint 182 ───────────────────────────────────────────────────────────────
describe("Sprint 182 — CSV export: include runCount column", () => {
  it("A1: the CSV header includes a 'runCount' column", () => {
    const win = section(dealsSrc, "Sprint 182", 800);
    expect(win).toMatch(/runCount/i);
    expect(win).toMatch(/header/i);
  });

  it("A2: runCount is populated with the total number of evaluation runs (allChartData.length)", () => {
    const win = section(dealsSrc, "Sprint 182", 800);
    // Must reference allChartData.length or evaluations.length for the total
    expect(win).toMatch(/allChartData\.length|evaluations\.length/i);
  });

  it("A3: the runCount value appears in each CSV row", () => {
    // Sprint 184 added ~200 chars after Sprint 182 comment; use 1400 char window
    const win = section(dealsSrc, "Sprint 182", 1400);
    // Each row should include runCount variable
    expect(win).toMatch(/runCount/i);
    // The row template literal should include it
    expect(win).toMatch(/\$\{runCount\}|\${runCount}/i);
  });

  it("B1: the runCount column is appended after scoreDrop (last column)", () => {
    const win = section(dealsSrc, "Sprint 182", 800);
    // Header order: ...scoreDrop,runCount
    expect(win).toMatch(/scoreDrop.*runCount/i);
  });

  it("B2: a Sprint 182 comment documents the runCount column addition", () => {
    expect(dealsSrc).toMatch(/Sprint 182/i);
  });
});

// ─── Sprint 183 ───────────────────────────────────────────────────────────────
describe("Sprint 183 — templateResetLog: show resetter avatar initials", () => {
  it("A1: each reset log entry renders a circular avatar element", () => {
    // Sprint 185 added ~200 chars after Sprint 183 comment; use 1300 char window
    const win = section(policySrc, "Sprint 183", 1300);
    // Must have rounded-full for circular avatar
    expect(win).toMatch(/rounded-full/i);
  });

  it("A2: the avatar displays the admin's initials derived from adminName", () => {
    const win = section(policySrc, "Sprint 183", 1000);
    // Must extract initials: split(' '), charAt(0), or slice(0,1)
    expect(win).toMatch(/split\(|charAt\(0\)|slice\(0,\s*[12]\)/i);
    expect(win).toMatch(/adminName|entry\.adminName/i);
  });

  it("A3: a Sprint 183 comment documents the avatar initials feature", () => {
    expect(policySrc).toMatch(/Sprint 183/i);
  });

  it("B1: the avatar is displayed inline next to the date and admin name", () => {
    const win = section(policySrc, "Sprint 183", 1000);
    // Must use flex or inline layout alongside the date text
    expect(win).toMatch(/flex|inline/i);
    expect(win).toMatch(/adminName|entry\.adminName/i);
  });

  it("B2: the avatar has a background color class (bg-*) for visual distinction", () => {
    // Sprint 185 added ~200 chars after Sprint 183 comment; use 1300 char window
    const win = section(policySrc, "Sprint 183", 1300);
    expect(win).toMatch(/bg-[a-z]+-[0-9]+|bg-primary|bg-muted/i);
  });
});
