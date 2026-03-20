/**
 * Sprint 193-195 RED tests
 *
 * Sprint 193 — Copy button: show success toast
 *   A1: toast.success is called after a successful navigator.clipboard.writeText
 *   A2: toast.success is called after a successful execCommand fallback
 *   A3: toast.success message is "Copied to clipboard"
 *   A4: toast.success is NOT called when both paths fail (only toast.error)
 *   A5: the success toast import is present (sonner)
 *
 * Sprint 194 — exportedAt: human-readable format in modal
 *   A1: a lastExportedAt state (or equivalent) is declared in ScoreTrendModalContent
 *   A2: downloadCSV sets lastExportedAt to a human-readable string
 *   A3: copyCSV also sets lastExportedAt
 *   A4: the human-readable label is rendered below the buttons (toLocaleDateString or toLocaleString)
 *   A5: the label includes "Exported" text
 *
 * Sprint 195 — Reset history: show entry count badge
 *   A1: the Reset history button renders a count badge element
 *   A2: the badge uses bg-muted (or bg-muted/60 etc.) styling
 *   A3: the count is derived from templateResetLog.filter(...)
 *   A4: the badge is a <span> element
 *   A5: the button text still says "Reset history"
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const dealsSrc = readFileSync(
  "client/src/pages/Deals.tsx",
  "utf8"
);
const policySrc = readFileSync(
  "client/src/pages/PolicyBuilder.tsx",
  "utf8"
);

// Helper: extract a window of text around an anchor
function section(
  src: string,
  anchor: string,
  after = 600,
  before = 200
): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return `[anchor not found: ${anchor}]`;
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Sprint 193 ───────────────────────────────────────────────────────────────

describe("Sprint 193 — Copy button: show success toast", () => {
  it("A1: toast.success is called after a successful navigator.clipboard.writeText", () => {
    // Anchor on the clipboard writeText success path
    const win = section(dealsSrc, "navigator.clipboard.writeText", 800, 100);
    expect(win).toMatch(/toast\.success/i);
  });

  it("A2: toast.success is called after a successful execCommand fallback", () => {
    // Anchor on the execCommand call; success toast should appear nearby
    const win = section(dealsSrc, "document.execCommand", 600, 100);
    expect(win).toMatch(/toast\.success/i);
  });

  it("A3: toast.success message is 'Copied to clipboard'", () => {
    expect(dealsSrc).toMatch(/toast\.success\s*\(\s*["'`]Copied to clipboard["'`]/i);
  });

  it("A4: toast.success is NOT called when both paths fail (only toast.error)", () => {
    // The error-only path should have toast.error but NOT toast.success immediately after
    const win = section(dealsSrc, "Sprint 190: both clipboard and execCommand failed", 300, 50);
    expect(win).toMatch(/toast\.error/i);
    expect(win).not.toMatch(/toast\.success/i);
  });

  it("A5: the success toast import is present (sonner)", () => {
    const win = section(dealsSrc, "from \"sonner\"", 100, 50);
    expect(win).toMatch(/toast/i);
  });
});

// ─── Sprint 194 ───────────────────────────────────────────────────────────────

describe("Sprint 194 — exportedAt: human-readable format in modal", () => {
  it("A1: a lastExportedAt state is declared in ScoreTrendModalContent", () => {
    // Sprint 194 comment should be near the state declaration
    const win = section(dealsSrc, "Sprint 194", 600, 100);
    expect(win).toMatch(/lastExportedAt|exportedLabel|exportLabel/i);
  });

  it("A2: downloadCSV sets lastExportedAt to a human-readable string", () => {
    // The setter should appear in the downloadCSV body
    const win = section(dealsSrc, "Sprint 194", 1400, 100);
    expect(win).toMatch(/setLastExportedAt|setExportedLabel|setExportLabel/i);
    expect(win).toMatch(/toLocaleString|toLocaleDateString|Intl\.DateTimeFormat/i);
  });

  it("A3: copyCSV also sets lastExportedAt", () => {
    // The setter should appear in the copyCSV body too
    // Sprint 202-203 added 3 comment lines before the success path; increase window to 2200
    const win = section(dealsSrc, "Sprint 186: copyCSV", 2200, 100);
    expect(win).toMatch(/setLastExportedAt|setExportedLabel|setExportLabel/i);
  });

  it("A4: the human-readable label is rendered below the buttons", () => {
    // The label JSX should reference the state variable
    const win = section(dealsSrc, "Sprint 194", 2000, 100);
    expect(win).toMatch(/lastExportedAt|exportedLabel|exportLabel/i);
    expect(win).toMatch(/<p|<span|<div/i);
  });

  it("A5: the label includes 'Exported' text", () => {
    // The rendered label should contain the word "Exported"
    const win = section(dealsSrc, "Sprint 194", 2000, 100);
    expect(win).toMatch(/Exported/i);
  });
});

// ─── Sprint 195 ───────────────────────────────────────────────────────────────

describe("Sprint 195 — Reset history: show entry count badge", () => {
  it("A1: the Reset history button renders a count badge element", () => {
    const win = section(policySrc, "Sprint 173: Reset history", 950, 100);
    expect(win).toMatch(/<span/i);
  });

  it("A2: the badge uses bg-muted styling", () => {
    const win = section(policySrc, "Sprint 195", 600, 100);
    expect(win).toMatch(/bg-muted/i);
  });

  it("A3: the count is derived from templateResetLog.filter", () => {
    const win = section(policySrc, "Sprint 195", 800, 100);
    expect(win).toMatch(/templateResetLog\.filter/i);
  });

  it("A4: the badge is a <span> element", () => {
    const win = section(policySrc, "Sprint 195", 600, 100);
    expect(win).toMatch(/<span/i);
  });

  it("A5: the button text still says 'Reset history'", () => {
    const win = section(policySrc, "Sprint 173: Reset history", 400, 100);
    expect(win).toMatch(/Reset history/i);
  });
});
