/**
 * Sprint 184-186 RED tests
 *
 * Sprint 184 — CSV export: add dropThreshold column
 * Sprint 185 — templateResetLog: cap avatar to 2 initials with overflow ellipsis
 * Sprint 186 — Score trend modal: copy CSV to clipboard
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

// ─── Sprint 184 ───────────────────────────────────────────────────────────────
describe("Sprint 184 — CSV export: add dropThreshold column", () => {
  it("A1: the CSV header includes a 'dropThreshold' column", () => {
    const win = section(dealsSrc, "Sprint 184", 800);
    expect(win).toMatch(/dropThreshold/i);
    expect(win).toMatch(/header/i);
  });

  it("A2: the header string ends with ...scoreDrop,runCount,dropThreshold", () => {
    // Find the header assignment line
    const headerIdx = dealsSrc.indexOf("run,date,scorePercent,failedRules,scoreDrop,runCount");
    expect(headerIdx).toBeGreaterThan(-1);
    const win = dealsSrc.slice(headerIdx, headerIdx + 100);
    expect(win).toMatch(/dropThreshold/i);
  });

  it("A3: each CSV row appends the dropThreshold value", () => {
    // Anchor on the Sprint 188 prepend comment; row template is ~800 chars after anchor — use 1200 window
    const win = section(dealsSrc, "Sprint 188: prepend dealName", 1200);
    // Row template literal must include ${dropThreshold}
    expect(win).toMatch(/\$\{dropThreshold\}/i);
  });

  it("B1: dropThreshold is referenced from the state variable (not hardcoded)", () => {
    const win = section(dealsSrc, "Sprint 184", 1000);
    // Must use the dropThreshold state variable, not a literal number
    expect(win).toMatch(/dropThreshold/i);
    // Should NOT hardcode a literal like ,10, in the row
    expect(win).not.toMatch(/,10,/);
  });

  it("B2: a Sprint 184 comment documents the dropThreshold column addition", () => {
    expect(dealsSrc).toMatch(/Sprint 184/i);
  });
});

// ─── Sprint 185 ───────────────────────────────────────────────────────────────
describe("Sprint 185 — templateResetLog: cap avatar to 2 initials with overflow ellipsis", () => {
  it("A1: the avatar initials logic uses slice(0, 2) to cap at 2 words", () => {
    const win = section(policySrc, "Sprint 185", 800);
    expect(win).toMatch(/slice\(0,\s*2\)/i);
  });

  it("A2: when more than 2 words exist, a '+' suffix is appended to the initials", () => {
    const win = section(policySrc, "Sprint 185", 800);
    expect(win).toMatch(/\+/);
    // Must check if word count > 2
    expect(win).toMatch(/length\s*>\s*2|\.length > 2/i);
  });

  it("A3: a Sprint 185 comment documents the overflow ellipsis feature", () => {
    expect(policySrc).toMatch(/Sprint 185/i);
  });

  it("B1: the avatar still shows rounded-full styling", () => {
    const win = section(policySrc, "Sprint 185", 800);
    expect(win).toMatch(/rounded-full/i);
  });

  it("B2: the initials are still derived from adminName split by space", () => {
    // Sprint 185 comment is a JS comment inside the map callback; anchor on the words variable
    const win = section(policySrc, "Sprint 185: cap avatar", 800);
    expect(win).toMatch(/adminName/i);
    // split(" ") has opening quote, space, closing quote — use flexible pattern
    expect(win).toMatch(/split\(["' ]\s["' ]\)/i);
  });
});

// ─── Sprint 186 ───────────────────────────────────────────────────────────────
describe("Sprint 186 — Score trend modal: copy CSV to clipboard", () => {
  it("A1: a copyCSV function or handler exists in ScoreTrendModalContent", () => {
    const win = section(dealsSrc, "Sprint 186", 1000);
    expect(win).toMatch(/copyCSV|copy.*csv|clipboard/i);
  });

  it("A2: navigator.clipboard.writeText is called with the CSV string", () => {
    // Anchor on the copyCSV inline comment inside the onClick handler
    // Sprint 202-203 added 3 comment lines before navigator.clipboard; increase window to 1800
    const win = section(dealsSrc, "Sprint 186: copyCSV", 1800);
    expect(win).toMatch(/navigator\.clipboard\.writeText/i);
  });

  it("A3: a 'Copy' button is rendered next to the Download CSV button", () => {
    // Anchor on the Copy button JSX text
    const win = section(dealsSrc, "isCopied ? \"Copied!\"", 400, 400);
    expect(win).toMatch(/Copy/i);
    expect(win).toMatch(/<Button|<button/i);
  });

  it("B1: a copied confirmation state (e.g., 'Copied!') is shown after clicking", () => {
    const win = section(dealsSrc, "Sprint 186", 1000);
    // Must have some copied feedback: "Copied", "copied", or a state like isCopied
    expect(win).toMatch(/Copied|isCopied|copied/i);
  });

  it("B2: a Sprint 186 comment documents the copy to clipboard feature", () => {
    expect(dealsSrc).toMatch(/Sprint 186/i);
  });
});
