/**
 * Sprint 76 — Envelope Expiry Countdown Badge
 * TDD test suite: RED → GREEN
 *
 * Verifies that NativeEnvelopesList.tsx shows an amber "Expires in N days" badge
 * on each envelope row when the envelope is within 7 days of its expiresAt date.
 * The badge must only appear for non-completed, non-voided envelopes.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const listSrc = fs.readFileSync(
  path.resolve(__dirname, "../client/src/pages/NativeEnvelopesList.tsx"),
  "utf8"
);

// ── Helper: extract a window of text starting from first match ──────────────
function section(src: string, keyword: string, size = 1500): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A — Expiry detection logic ───────────────────────────────────────────────
describe("A — Expiry detection logic", () => {
  it("A1: file references expiresAt field from envelope data", () => {
    expect(listSrc).toMatch(/expiresAt/);
  });

  it("A2: computes days-until-expiry using Date arithmetic", () => {
    // Should calculate difference between expiresAt and now
    const block = section(listSrc, "expiresAt", 2000);
    expect(block).toMatch(/Date|getTime|Math\.floor|Math\.ceil|diffDays|daysLeft|daysUntil/);
  });

  it("A3: threshold is 7 days", () => {
    // The guard should check if expiry is within 7 days
    expect(listSrc).toMatch(/7/);
    const block = section(listSrc, "expiresAt", 2500);
    expect(block).toMatch(/7/);
  });

  it("A4: only shows badge for non-completed, non-voided envelopes", () => {
    // Should check status before showing badge
    const block = section(listSrc, "expiresAt", 3000);
    expect(block).toMatch(/completed|voided|status/);
  });
});

// ── B — Badge appearance ─────────────────────────────────────────────────────
describe("B — Badge appearance", () => {
  it("B1: renders an amber/yellow badge for expiring envelopes", () => {
    // Badge should use amber/yellow colour
    const block = section(listSrc, "expiresAt", 3000);
    expect(block).toMatch(/amber|yellow|orange|warning/i);
  });

  it("B2: badge text includes 'Expires in'", () => {
    expect(listSrc).toMatch(/Expires in/);
  });

  it("B3: badge text includes days count", () => {
    // Should show dynamic day count
    const block = section(listSrc, "Expires in", 300);
    expect(block).toMatch(/day|days|daysLeft|daysUntil|diffDays/);
  });

  it("B4: uses Badge component for the expiry indicator", () => {
    // The expiry indicator should use the Badge UI component
    const block = section(listSrc, "expiresAt", 3000);
    expect(block).toMatch(/<Badge|Badge>/);
  });
});

// ── C — Placement in table row ───────────────────────────────────────────────
describe("C — Placement in table row", () => {
  it("C1: expiry badge is inside a TableCell", () => {
    const block = section(listSrc, "expiresAt", 3000);
    expect(block).toMatch(/TableCell|<td/);
  });

  it("C2: expiry badge appears near the title or status cell", () => {
    // The badge should be near the title or status column
    const titleIdx = listSrc.indexOf("env.title");
    const expiresIdx = listSrc.indexOf("expiresAt");
    // They should be within 3000 chars of each other
    expect(Math.abs(titleIdx - expiresIdx)).toBeLessThan(3000);
  });

  it("C3: expiry badge is conditionally rendered", () => {
    // Should use && or ternary for conditional rendering
    const block = section(listSrc, "expiresAt", 2000);
    expect(block).toMatch(/&&|\?.*:/);
  });
});

// ── D — Edge cases ───────────────────────────────────────────────────────────
describe("D — Edge cases", () => {
  it("D1: handles null/undefined expiresAt gracefully", () => {
    // Should guard against null expiresAt
    const block = section(listSrc, "expiresAt", 2000);
    expect(block).toMatch(/null|undefined|\?\.|&&|!!/);
  });

  it("D2: does not show badge when expiresAt is more than 7 days away", () => {
    // The condition should filter out envelopes with distant expiry
    const block = section(listSrc, "expiresAt", 2000);
    expect(block).toMatch(/<=\s*7|<\s*7|<\s*8|\bdays\b.*[<>]/);
  });

  it("D3: Clock or AlertCircle icon used in expiry badge", () => {
    // Should use a relevant icon for urgency
    expect(listSrc).toMatch(/Clock|AlertCircle|AlertTriangle|Timer|Hourglass/);
  });
});
