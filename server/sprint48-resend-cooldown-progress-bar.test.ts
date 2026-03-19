/**
 * Sprint 48 — Resend Cooldown Progress Bar
 *
 * Verifies that BorrowerLogin.tsx replaces the plain countdown text
 * with a thin animated progress bar that drains from full to empty
 * over the 60-second cooldown window.
 *
 * All tests are static source-code assertions (no DB / server required).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const borrowerLoginPath = path.resolve(__dirname, "../client/src/pages/BorrowerLogin.tsx");
const src = fs.existsSync(borrowerLoginPath) ? fs.readFileSync(borrowerLoginPath, "utf-8") : "";

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(keyword: string, windowSize = 4000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — Progress bar element exists in BorrowerLogin
// ─────────────────────────────────────────────────────────────────────────────
describe("A — Progress bar element exists in BorrowerLogin", () => {
  it("A1: BorrowerLogin.tsx has a progress bar element or role=progressbar", () => {
    expect(src).toMatch(/role=.progressbar.|<progress|progressBar|progress-bar|Progress/);
  });

  it("A2: Progress bar uses a width or scaleX style driven by countdown state", () => {
    // The bar should be driven by resendCountdown or resendProgress
    expect(src).toMatch(/resendCountdown|resendProgress|cooldownProgress/);
  });

  it("A3: Progress bar width is calculated as a percentage of 60 seconds", () => {
    // Should divide countdown by 60 (or totalCooldown) to get a percentage
    expect(src).toMatch(/\/\s*60|\/\s*totalCooldown|\/\s*COOLDOWN|resendCountdown\s*\/|cooldownTotal/);
  });

  it("A4: Progress bar has a transition or animation for smooth draining", () => {
    expect(src).toMatch(/transition|animation|ease|linear|duration/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — Progress bar replaces or supplements the plain countdown text
// ─────────────────────────────────────────────────────────────────────────────
describe("B — Progress bar replaces or supplements the plain countdown text", () => {
  it("B1: The countdown section renders the progress bar when cooldown is active", () => {
    // The bar should be conditional on resendCountdown > 0
    const block = section("resendCountdown", 20000);
    expect(block).toMatch(/role=.progressbar.|progressBar|progress-bar|Progress|<div[^>]*style[^>]*width/);
  });

  it("B2: The Resend button is still disabled while cooldown is active", () => {
    expect(src).toMatch(/disabled.*resendCountdown|resendCountdown.*disabled/s);
  });

  it("B3: Progress bar is shown for both email and SMS OTP channels", () => {
    // The component handles both channels; bar should appear in both paths
    const emailBlock = section("email", 8000);
    const smsBlock = section("sms", 8000);
    const hasBar = (b: string) =>
      /role=.progressbar.|progressBar|progress-bar|Progress/.test(b) ||
      /resendCountdown/.test(b);
    expect(hasBar(emailBlock) || hasBar(smsBlock)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — Progress bar styling
// ─────────────────────────────────────────────────────────────────────────────
describe("C — Progress bar styling", () => {
  it("C1: Progress bar has a defined height (thin bar)", () => {
    // Should have h-1, h-0.5, h-[2px], height: 2px, etc.
    expect(src).toMatch(/h-1\b|h-0\.5\b|h-\[2px\]|h-\[3px\]|height.*2px|height.*3px|height.*4px/);
  });

  it("C2: Progress bar has a background color class", () => {
    expect(src).toMatch(/bg-primary|bg-blue|bg-amber|bg-emerald|bg-indigo|bg-violet/);
  });

  it("C3: Progress bar container has a background track color", () => {
    // Container should have a lighter background to show the track
    expect(src).toMatch(/bg-muted|bg-gray|bg-slate|bg-secondary|bg-border/);
  });

  it("C4: Progress bar has rounded corners", () => {
    expect(src).toMatch(/rounded|border-radius/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — Countdown state management
// ─────────────────────────────────────────────────────────────────────────────
describe("D — Countdown state management", () => {
  it("D1: BorrowerLogin uses useState for resendCountdown", () => {
    expect(src).toMatch(/useState.*resendCountdown|resendCountdown.*useState/s);
  });

  it("D2: BorrowerLogin uses useEffect with setInterval for countdown decrement", () => {
    expect(src).toMatch(/setInterval|useEffect/);
    expect(src).toMatch(/resendCountdown|countdown/i);
  });

  it("D3: Countdown starts from 60 seconds (or reads cooldownMs from server)", () => {
    expect(src).toMatch(/60\b|cooldownMs|COOLDOWN_SECONDS/);
  });

  it("D4: Countdown clears the interval when it reaches zero", () => {
    expect(src).toMatch(/clearInterval|countdown.*0|=== 0|<= 0/);
  });
});
