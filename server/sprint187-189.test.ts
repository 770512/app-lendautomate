/**
 * Sprint 187-189 RED tests
 *
 * Sprint 187 — Copy button: fallback for insecure contexts
 * Sprint 188 — CSV export: add deal name column
 * Sprint 189 — templateResetLog: export includes initials column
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

// ─── Sprint 187 ───────────────────────────────────────────────────────────────
describe("Sprint 187 — Copy button: fallback for insecure contexts", () => {
  it("A1: the copyCSV handler wraps navigator.clipboard.writeText in a try/catch", () => {
    const win = section(dealsSrc, "Sprint 187", 800);
    expect(win).toMatch(/try\s*\{/i);
    expect(win).toMatch(/catch/i);
    expect(win).toMatch(/navigator\.clipboard\.writeText/i);
  });

  it("A2: the catch block falls back to document.execCommand('copy')", () => {
    // Sprint 202-203 added 3 comment lines before the catch block; increase window to 1400
    const win = section(dealsSrc, "Sprint 187", 1400);
    expect(win).toMatch(/execCommand\s*\(\s*['"']copy['"']\s*\)/i);
  });

  it("A3: the fallback uses a temporary textarea element", () => {
    const win = section(dealsSrc, "Sprint 187", 1200);
    expect(win).toMatch(/textarea/i);
    expect(win).toMatch(/document\.createElement/i);
  });

  it("B1: the fallback textarea is appended to and then removed from the DOM", () => {
    // Sprint 202-203 added 3 comment lines before the catch block; increase window to 1400
    const win = section(dealsSrc, "Sprint 187", 1400);
    expect(win).toMatch(/appendChild|append\(/i);
    expect(win).toMatch(/removeChild|remove\(\)/i);
  });

  it("B2: a Sprint 187 comment documents the fallback", () => {
    expect(dealsSrc).toMatch(/Sprint 187/i);
  });
});

// ─── Sprint 188 ───────────────────────────────────────────────────────────────
describe("Sprint 188 — CSV export: add deal name column", () => {
  it("A1: the CSV header includes a 'dealName' column", () => {
    const win = section(dealsSrc, "Sprint 188", 800);
    expect(win).toMatch(/dealName/i);
    expect(win).toMatch(/header/i);
  });

  it("A2: dealName is prepended as the first column in the header", () => {
    const win = section(dealsSrc, "Sprint 188", 800);
    // Header should start with dealName
    expect(win).toMatch(/dealName,run/i);
  });

  it("A3: each CSV row includes the deal name value", () => {
    // The row template should include dealName variable or deal.borrowerName/loanNumber
    const win = section(dealsSrc, "Sprint 188", 1200);
    expect(win).toMatch(/\$\{dealName\}|\$\{deal\.|dealName/i);
  });

  it("B1: the dealName is also included in the copyCSV clipboard string", () => {
    // Both downloadCSV and copyCSV should reference dealName
    // Check that dealName appears at least twice (once per function)
    const count = (dealsSrc.match(/dealName/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(2);
  });

  it("B2: a Sprint 188 comment documents the dealName column addition", () => {
    expect(dealsSrc).toMatch(/Sprint 188/i);
  });
});

// ─── Sprint 189 ───────────────────────────────────────────────────────────────
describe("Sprint 189 — templateResetLog: export includes initials column", () => {
  it("A1: the reset log CSV header includes an 'initials' column", () => {
    const win = section(policySrc, "Sprint 189", 800);
    expect(win).toMatch(/initials/i);
    expect(win).toMatch(/header/i);
  });

  it("A2: the header order is templateName,resetAt,adminName,initials", () => {
    const win = section(policySrc, "Sprint 189", 800);
    expect(win).toMatch(/templateName.*resetAt.*adminName.*initials/i);
  });

  it("A3: each row computes initials from adminName using the same 2-initial + overflow logic", () => {
    const win = section(policySrc, "Sprint 189", 1000);
    // Must split adminName and derive initials
    expect(win).toMatch(/adminName/i);
    expect(win).toMatch(/split|charAt|slice/i);
    expect(win).toMatch(/initials/i);
  });

  it("B1: the initials value is appended as the last column in each row", () => {
    const win = section(policySrc, "Sprint 189", 1000);
    // Row template should end with the initials value
    expect(win).toMatch(/adminName.*initials|initials.*\`/i);
  });

  it("B2: a Sprint 189 comment documents the initials column addition", () => {
    expect(policySrc).toMatch(/Sprint 189/i);
  });
});
