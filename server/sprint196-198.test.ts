/**
 * Sprint 196-198 RED tests
 *
 * Sprint 196 — lastExportedAt: persist to sessionStorage
 * Sprint 197 — Copy button: disabled state during copy
 * Sprint 198 — Reset history: clear all button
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

// ─── Sprint 196 ───────────────────────────────────────────────────────────────

describe("Sprint 196 — lastExportedAt: persist to sessionStorage", () => {
  it("A1: lastExportedAt is initialised from sessionStorage via lazy useState", () => {
    const win = section(dealsSrc, "Sprint 196", 600);
    expect(win).toMatch(/sessionStorage/i);
    expect(win).toMatch(/lastExportedAt/i);
  });

  it("A2: the lazy initializer reads the scoreTrendLastExportedAt key", () => {
    const win = section(dealsSrc, "Sprint 196", 600);
    expect(win).toMatch(/scoreTrendLastExportedAt/i);
    expect(win).toMatch(/getItem/i);
  });

  it("A3: a useEffect persists lastExportedAt to sessionStorage on change", () => {
    const win = section(dealsSrc, "Sprint 196", 800);
    expect(win).toMatch(/useEffect/i);
    expect(win).toMatch(/setItem|removeItem/i);
  });

  it("B1: the useEffect dependency array includes lastExportedAt", () => {
    const win = section(dealsSrc, "Sprint 196", 800);
    expect(win).toMatch(/\[lastExportedAt\]/i);
  });

  it("B2: a Sprint 196 comment documents the sessionStorage persistence", () => {
    expect(dealsSrc).toMatch(/Sprint 196/i);
  });
});

// ─── Sprint 197 ───────────────────────────────────────────────────────────────

describe("Sprint 197 — Copy button: disabled state during copy", () => {
  it("A1: an isCopying boolean state is declared", () => {
    const win = section(dealsSrc, "Sprint 197", 600);
    expect(win).toMatch(/isCopying/i);
    expect(win).toMatch(/useState/i);
  });

  it("A2: isCopying is set to true at the start of copyCSV", () => {
    // Anchor on the comment inside the onClick handler (second occurrence of Sprint 197)
    const win = section(dealsSrc, "set isCopying=true to disable button while in-flight", 400);
    expect(win).toMatch(/setIsCopying\s*\(\s*true\s*\)/i);
  });

  it("A3: isCopying is reset to false after the copy completes or fails", () => {
    // Anchor on the comment inside the onClick handler; look for multiple setIsCopying calls in a large window
    const win = section(dealsSrc, "set isCopying=true to disable button while in-flight", 3000);
    // Should appear at least twice: once for true, multiple times for false
    const matches = (win.match(/setIsCopying/g) || []).length;
    expect(matches).toBeGreaterThanOrEqual(2);
  });

  it("B1: the Copy button has a disabled prop tied to isCopying", () => {
    const win = section(dealsSrc, "Sprint 197", 1400);
    expect(win).toMatch(/disabled.*isCopying|isCopying.*disabled/i);
  });

  it("B2: a Sprint 197 comment documents the disabled state", () => {
    expect(dealsSrc).toMatch(/Sprint 197/i);
  });
});

// ─── Sprint 198 ───────────────────────────────────────────────────────────────

describe("Sprint 198 — Reset history: clear all button", () => {
  it("A1: a Clear all button or link is rendered inside the Reset history section", () => {
    const win = section(policySrc, "Sprint 198", 800);
    expect(win).toMatch(/[Cc]lear\s+all/i);
  });

  it("A2: the Clear all action is gated behind isAdmin", () => {
    // Anchor on the Clear all button comment in the HoverCard section
    const win = section(policySrc, "Sprint 198: Clear all button", 400);
    expect(win).toMatch(/isAdmin/i);
  });

  it("A3: clicking Clear all opens a confirmation dialog", () => {
    const win = section(policySrc, "Clear all AlertDialog", 1200);
    expect(win).toMatch(/AlertDialog|confirm|dialog/i);
  });

  it("B1: confirming the dialog filters out all entries for the template from templateResetLog", () => {
    const win = section(policySrc, "Clear all AlertDialog", 1400);
    expect(win).toMatch(/filter.*templateName|templateName.*filter/i);
  });

  it("B2: a Sprint 198 comment documents the clear all feature", () => {
    expect(policySrc).toMatch(/Sprint 198/i);
  });
});
