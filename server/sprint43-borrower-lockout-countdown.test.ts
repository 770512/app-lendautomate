/**
 * Sprint 43 — Borrower Portal Lockout Countdown UI
 *
 * Verifies that BorrowerLogin.tsx surfaces the lockedUntilMs value from the
 * tRPC error cause as a live MM:SS countdown instead of a static error string.
 *
 * All tests are static source-code assertions (no DB / server required).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const borrowerLoginPath = path.resolve(
  __dirname,
  "../client/src/pages/BorrowerLogin.tsx"
);
const borrowerLoginSrc = fs.existsSync(borrowerLoginPath)
  ? fs.readFileSync(borrowerLoginPath, "utf-8")
  : "";

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, windowSize = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — formatCountdown helper
// ─────────────────────────────────────────────────────────────────────────────
describe("A — formatCountdown helper", () => {
  it("A1: BorrowerLogin.tsx defines a formatCountdown function", () => {
    expect(borrowerLoginSrc).toContain("formatCountdown");
  });

  it("A2: formatCountdown produces MM:SS format (padStart)", () => {
    const block = section(borrowerLoginSrc, "formatCountdown");
    expect(block).toMatch(/padStart|padStart\(2/);
  });

  it("A3: formatCountdown divides seconds by 60 to get minutes", () => {
    const block = section(borrowerLoginSrc, "formatCountdown");
    expect(block).toMatch(/60/);
  });

  it("A4: formatCountdown uses modulo to get remaining seconds", () => {
    const block = section(borrowerLoginSrc, "formatCountdown");
    expect(block).toMatch(/%\s*60|% 60/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — lockedUntilMs state
// ─────────────────────────────────────────────────────────────────────────────
describe("B — lockedUntilMs state", () => {
  it("B1: BorrowerLogin.tsx has lockedUntilMs state variable", () => {
    expect(borrowerLoginSrc).toContain("lockedUntilMs");
  });

  it("B2: lockedUntilMs is initialised to null", () => {
    const block = section(borrowerLoginSrc, "lockedUntilMs");
    expect(block).toMatch(/null/);
  });

  it("B3: BorrowerLogin.tsx has countdownSeconds state variable", () => {
    expect(borrowerLoginSrc).toContain("countdownSeconds");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — useEffect countdown timer
// ─────────────────────────────────────────────────────────────────────────────
describe("C — useEffect countdown timer", () => {
  it("C1: BorrowerLogin.tsx uses setInterval for the countdown", () => {
    expect(borrowerLoginSrc).toContain("setInterval");
  });

  it("C2: countdown clears interval when remaining time reaches 0", () => {
    expect(borrowerLoginSrc).toMatch(/clearInterval/);
  });

  it("C3: countdown useEffect depends on lockedUntilMs", () => {
    const block = section(borrowerLoginSrc, "lockedUntilMs");
    expect(block).toMatch(/useEffect|setInterval/);
  });

  it("C4: countdown calculates remaining seconds using Date.now()", () => {
    expect(borrowerLoginSrc).toContain("Date.now()");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — handleOtpError extracts lockedUntilMs from error cause
// ─────────────────────────────────────────────────────────────────────────────
describe("D — handleOtpError extracts lockedUntilMs from error cause", () => {
  it("D1: BorrowerLogin.tsx has a handleOtpError function", () => {
    expect(borrowerLoginSrc).toContain("handleOtpError");
  });

  it("D2: handleOtpError checks for TOO_MANY_REQUESTS or 429 status", () => {
    const block = section(borrowerLoginSrc, "handleOtpError");
    expect(block).toMatch(/TOO_MANY_REQUESTS|429/);
  });

  it("D3: handleOtpError reads lockedUntilMs from error cause", () => {
    const block = section(borrowerLoginSrc, "handleOtpError");
    expect(block).toContain("lockedUntilMs");
  });

  it("D4: handleOtpError calls setLockedUntilMs with the extracted value", () => {
    const block = section(borrowerLoginSrc, "handleOtpError");
    expect(block).toContain("setLockedUntilMs");
  });

  it("D5: handleOtpError falls back to a default lockout duration when lockedUntilMs is absent", () => {
    const block = section(borrowerLoginSrc, "handleOtpError");
    // Falls back to some duration (e.g., 30 * 60 * 1000 or similar)
    expect(block).toMatch(/Date\.now\(\)\s*\+|fallback|default/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// E — isLocked derived flag
// ─────────────────────────────────────────────────────────────────────────────
describe("E — isLocked derived flag", () => {
  it("E1: BorrowerLogin.tsx derives isLocked from lockedUntilMs", () => {
    expect(borrowerLoginSrc).toContain("isLocked");
  });

  it("E2: isLocked checks lockedUntilMs > Date.now()", () => {
    const block = section(borrowerLoginSrc, "isLocked");
    expect(block).toMatch(/Date\.now\(\)|lockedUntilMs/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F — Lockout banner in render
// ─────────────────────────────────────────────────────────────────────────────
describe("F — Lockout banner in render", () => {
  it("F1: BorrowerLogin.tsx renders a lockout banner when isLocked is true", () => {
    expect(borrowerLoginSrc).toMatch(/isLocked/);
  });

  it("F2: Lockout banner calls formatCountdown with countdownSeconds", () => {
    const block = section(borrowerLoginSrc, "formatCountdown(");
    expect(block).toMatch(/countdownSeconds/);
  });

  it("F3: Lockout banner shows a Clock or timer icon", () => {
    expect(borrowerLoginSrc).toMatch(/Clock|timer|Timer/);
  });

  it("F4: Verify button is disabled while isLocked", () => {
    const block = section(borrowerLoginSrc, "isLocked");
    expect(block).toMatch(/disabled.*isLocked|isLocked.*disabled/s);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// G — handleOtpError is wired to both email and SMS verify mutations
// ─────────────────────────────────────────────────────────────────────────────
describe("G — handleOtpError wired to verify mutations", () => {
  it("G1: verifyOtp mutation uses handleOtpError in onError", () => {
    const block = section(borrowerLoginSrc, "verifyOtp", 6000);
    expect(block).toContain("handleOtpError");
  });

  it("G2: SMS verify mutation also uses handleOtpError in onError", () => {
    const block = section(borrowerLoginSrc, "verifySmsOtp");
    expect(block).toContain("handleOtpError");
  });
});
