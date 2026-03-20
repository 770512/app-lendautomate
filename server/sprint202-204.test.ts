/**
 * Sprint 202-204 RED tests
 *
 * Sprint 202 — copyCSV: Sprint 202 comment documenting date-stamp applies to clipboard path too
 *   Add a // Sprint 202 comment inside the copyCSV onClick to document that the same
 *   date-stamped filename logic applies when pasting into a spreadsheet (as a header row annotation).
 *
 * Sprint 203 — isCopying: clear the safety-net timer on success
 *   Store the setTimeout return value in a ref (copyTimeoutRef) and call clearTimeout
 *   in the .then() success path so the 5-second timer doesn't fire redundantly after
 *   a fast successful copy.
 *
 * Sprint 204 — Reset history: "No resets yet" empty state
 *   When showResetHistory === t.name but the filtered log is empty (e.g., after Clear all),
 *   render a text-muted-foreground text-xs "No resets recorded yet." message instead of
 *   a blank scrollable area.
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

// ─── Sprint 202 ───────────────────────────────────────────────────────────────

describe("Sprint 202: copyCSV — Sprint 202 comment documents date-stamp annotation", () => {
  it("A1 — Sprint 202 comment exists in Deals.tsx", () => {
    expect(dealsSrc).toContain("Sprint 202");
  });

  it("A2 — Sprint 202 comment is inside the copyCSV onClick (near Sprint 199)", () => {
    // The comment should appear in the copyCSV onClick area, close to the Sprint 199 timeout
    const win = section(dealsSrc, "Sprint 199", 200, 2000);
    expect(win).toContain("Sprint 202");
  });

  it("A3 — Sprint 202 comment references the date-stamp or filename annotation concept", () => {
    const win = section(dealsSrc, "Sprint 202", 50, 300);
    // Should mention date, filename, or annotation concept
    expect(win).toMatch(/date|filename|annotation|timestamp|stamp/i);
  });

  it("B1 — the copyCSV onClick still contains the exportedAt assignment after Sprint 202", () => {
    const win = section(dealsSrc, "Sprint 199", 200, 2000);
    expect(win).toContain("exportedAt");
    expect(win).toMatch(/new Date\(\)\.toISOString\(\)/);
  });

  it("B2 — Sprint 202 comment appears before the navigator.clipboard call", () => {
    const win = section(dealsSrc, "Sprint 199", 200, 3000);
    const s202Idx = win.indexOf("Sprint 202");
    const clipboardIdx = win.indexOf("navigator.clipboard");
    expect(s202Idx).toBeGreaterThan(-1);
    expect(clipboardIdx).toBeGreaterThan(-1);
    expect(s202Idx).toBeLessThan(clipboardIdx);
  });
});

// ─── Sprint 203 ───────────────────────────────────────────────────────────────

describe("Sprint 203: isCopying — clearTimeout on success", () => {
  it("A1 — Sprint 203 comment exists in Deals.tsx", () => {
    expect(dealsSrc).toContain("Sprint 203");
  });

  it("A2 — a copyTimeoutRef useRef is declared in Deals.tsx", () => {
    expect(dealsSrc).toContain("copyTimeoutRef");
    expect(dealsSrc).toMatch(/useRef/);
  });

  it("A3 — the safety-net setTimeout return value is stored in copyTimeoutRef.current", () => {
    const win = section(dealsSrc, "Sprint 199", 100, 400);
    // Should assign the setTimeout result to copyTimeoutRef.current
    expect(win).toMatch(/copyTimeoutRef\.current\s*=\s*setTimeout/);
  });

  it("B1 — clearTimeout(copyTimeoutRef.current) is called in the success path", () => {
    // Anchor on the Sprint 197 reset isCopying after success comment; use before=150 to capture clearTimeout above it
    const win = section(dealsSrc, "Sprint 197: reset isCopying after success", 150, 400);
    expect(win).toMatch(/clearTimeout\s*\(\s*copyTimeoutRef\.current/);
  });

  it("B2 — clearTimeout is called before setIsCopying(false) in the success path", () => {
    const win = section(dealsSrc, "Sprint 197: reset isCopying after success", 150, 400);
    const clearIdx = win.indexOf("clearTimeout");
    const setFalseIdx = win.indexOf("setIsCopying(false)");
    expect(clearIdx).toBeGreaterThan(-1);
    expect(setFalseIdx).toBeGreaterThan(-1);
    expect(clearIdx).toBeLessThan(setFalseIdx);
  });

  it("B3 — copyTimeoutRef is typed as ReturnType<typeof setTimeout> or number", () => {
    // The ref should be typed to hold a timer ID
    const win = section(dealsSrc, "copyTimeoutRef", 50, 200);
    expect(win).toMatch(/ReturnType<typeof setTimeout>|number|NodeJS\.Timeout/);
  });
});

// ─── Sprint 204 ───────────────────────────────────────────────────────────────

describe("Sprint 204: Reset history — 'No resets yet' empty state", () => {
  it("A1 — Sprint 204 comment exists in PolicyBuilder.tsx", () => {
    expect(policySrc).toContain("Sprint 204");
  });

  it("A2 — 'No resets recorded yet.' text is present in PolicyBuilder.tsx", () => {
    expect(policySrc).toContain("No resets recorded yet.");
  });

  it("A3 — the empty state message uses text-muted-foreground class", () => {
    // Anchor on the <p> tag itself (not the JSX comment which appears earlier)
    const win = section(policySrc, ">No resets recorded yet.<", 200, 50);
    expect(win).toContain("text-muted-foreground");
  });

  it("B1 — the empty state message uses text-xs class", () => {
    // Anchor on the <p> tag itself (not the JSX comment which appears earlier)
    const win = section(policySrc, ">No resets recorded yet.<", 200, 50);
    expect(win).toContain("text-xs");
  });

  it("B2 — the empty state is conditionally rendered when the filtered log is empty", () => {
    // The empty state should be inside the showResetHistory === t.name block
    // and should be conditional on the log being empty (length === 0 or similar)
    const win = section(policySrc, "Sprint 204", 100, 600);
    expect(win).toMatch(/length\s*===\s*0|\.length\s*<\s*1|!.*\.length/);
    expect(win).toContain("No resets recorded yet.");
  });

  it("B3 — the empty state is inside the showResetHistory expanded section", () => {
    // The Sprint 204 implementation should be near the showResetHistory === t.name block
    const win = section(policySrc, "showResetHistory === t.name", 50, 2000);
    expect(win).toContain("No resets recorded yet.");
  });
});
