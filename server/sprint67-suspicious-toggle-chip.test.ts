/**
 * Sprint 67 — Suspicious-only toggle chip in AccessHistoryCard UI
 *
 * The suspiciousOnly state (Sprint 66) must be surfaced as a visible ShieldAlert
 * chip/button above the access log table so admins can toggle the filter on-screen
 * before downloading, making the Sprint 66 CSV wiring fully discoverable.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const loanDetailPath = path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx");
const loanDetailSrc = fs.readFileSync(loanDetailPath, "utf8");

function section(src: string, keyword: string, size: number): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

describe("A. ShieldAlert is imported in LoanDetail.tsx", () => {
  it("A1 — ShieldAlert is imported from lucide-react", () => {
    expect(loanDetailSrc).toMatch(/ShieldAlert/);
  });
  it("A2 — ShieldAlert is in the lucide-react import block", () => {
    const block = section(loanDetailSrc, "lucide-react", 500);
    expect(block).toMatch(/ShieldAlert/);
  });
});

describe("B. Toggle chip renders with ShieldAlert and toggles suspiciousOnly", () => {
  it("B1 — ShieldAlert is used in JSX (not just imported)", () => {
    const matches = loanDetailSrc.match(/ShieldAlert/g);
    expect(matches).not.toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(2);
  });
  it("B2 — setSuspiciousOnly is called in an onClick handler near ShieldAlert", () => {
    const block = section(loanDetailSrc, "ShieldAlert", 1500);
    expect(block).toMatch(/setSuspiciousOnly|suspiciousOnly.*onClick|onClick.*suspiciousOnly/);
  });
  it("B3 — chip toggles suspiciousOnly to its opposite value", () => {
    const block = section(loanDetailSrc, "ShieldAlert", 2000);
    expect(block).toMatch(/setSuspiciousOnly\(!suspiciousOnly\)|setSuspiciousOnly\(prev\s*=>\s*!prev\)/);
  });
});

describe("C. Active chip has a distinct visual style when suspiciousOnly is true", () => {
  it("C1 — chip applies a red or destructive class when suspiciousOnly is true", () => {
    const block = section(loanDetailSrc, "ShieldAlert", 2000);
    expect(block).toMatch(/red|destructive|bg-red|text-red/);
  });
  it("C2 — chip class changes based on suspiciousOnly state (conditional class)", () => {
    const block = section(loanDetailSrc, "ShieldAlert", 2000);
    expect(block).toMatch(/suspiciousOnly\s*\?|suspiciousOnly\s*&&/);
  });
});

describe("D. Chip is placed in the CardHeader alongside Download CSV button", () => {
  it("D1 — ShieldAlert appears near 'Download CSV' text", () => {
    const csvIdx = loanDetailSrc.indexOf("Download CSV");
    const shieldIdx = loanDetailSrc.indexOf("ShieldAlert", csvIdx > 0 ? csvIdx - 2000 : 0);
    expect(Math.abs(shieldIdx - csvIdx)).toBeLessThan(2000);
  });
  it("D2 — chip has an accessible label or aria attribute", () => {
    const block = section(loanDetailSrc, "ShieldAlert", 2000);
    expect(block).toMatch(/aria-label|title=|Suspicious|suspicious/i);
  });
});
