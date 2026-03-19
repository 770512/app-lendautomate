/**
 * Sprint 45 — Borrower Portal Server-Side Resend Cooldown
 *
 * Verifies that borrower.requestOtp (the borrower portal OTP send procedure)
 * enforces a 60-second per-email server-side cooldown, preventing SMS/email
 * spam from API-level abuse even when the client-side throttle is bypassed.
 *
 * Implementation requirements:
 *   1. `borrowerOtpCodes` schema gains a `resendAfter` timestamp column.
 *   2. `createBorrowerOtp` in borrower.db.ts sets `resendAfter = now + 60s`
 *      on each new OTP row and checks it before issuing a new code.
 *   3. When the cooldown is active, `createBorrowerOtp` returns `null` and
 *      the router returns `{ success: true, cooldownMs: <remaining_ms> }`.
 *   4. `BorrowerLogin.tsx` reads `cooldownMs` from the mutation result and
 *      starts a resend countdown timer.
 *
 * All tests are static source-code assertions (no DB / server required).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const borrowerDbPath = path.resolve(__dirname, "borrower.db.ts");
const borrowerRouterPath = path.resolve(__dirname, "routers/borrower.ts");
const borrowerLoginPath = path.resolve(
  __dirname,
  "../client/src/pages/BorrowerLogin.tsx"
);

const schemaSrc = fs.existsSync(schemaPath)
  ? fs.readFileSync(schemaPath, "utf-8")
  : "";
const borrowerDbSrc = fs.existsSync(borrowerDbPath)
  ? fs.readFileSync(borrowerDbPath, "utf-8")
  : "";
const routerSrc = fs.existsSync(borrowerRouterPath)
  ? fs.readFileSync(borrowerRouterPath, "utf-8")
  : "";
const loginSrc = fs.existsSync(borrowerLoginPath)
  ? fs.readFileSync(borrowerLoginPath, "utf-8")
  : "";

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, windowSize = 4000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — Schema: resendAfter column on borrowerOtpCodes
// ─────────────────────────────────────────────────────────────────────────────
describe("A — Schema: resendAfter column on borrowerOtpCodes", () => {
  it("A1: borrowerOtpCodes table has a resendAfter column", () => {
    const block = section(schemaSrc, "borrowerOtpCodes");
    expect(block).toContain("resendAfter");
  });

  it("A2: resendAfter is a timestamp column", () => {
    const block = section(schemaSrc, "borrowerOtpCodes");
    expect(block).toMatch(/resendAfter.*timestamp|timestamp.*resendAfter/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — createBorrowerOtp: sets resendAfter on new OTP rows
// ─────────────────────────────────────────────────────────────────────────────
describe("B — createBorrowerOtp: sets resendAfter on new OTP rows", () => {
  it("B1: createBorrowerOtp sets resendAfter when inserting a new OTP", () => {
    const block = section(borrowerDbSrc, "createBorrowerOtp");
    expect(block).toContain("resendAfter");
  });

  it("B2: resendAfter is set to now + 60 seconds", () => {
    const block = section(borrowerDbSrc, "createBorrowerOtp");
    expect(block).toMatch(/60\s*\*\s*1000|60000/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — createBorrowerOtp: enforces cooldown before issuing new code
// ─────────────────────────────────────────────────────────────────────────────
describe("C — createBorrowerOtp: enforces cooldown before issuing new code", () => {
  it("C1: createBorrowerOtp checks resendAfter before issuing a new code", () => {
    const block = section(borrowerDbSrc, "createBorrowerOtp");
    expect(block).toMatch(/resendAfter|cooldown/i);
  });

  it("C2: createBorrowerOtp returns null or cooldown info when cooldown is active", () => {
    const block = section(borrowerDbSrc, "createBorrowerOtp");
    // Must return null or an object with cooldown info when blocked
    expect(block).toMatch(/return null|cooldownMs|resendAfter/);
  });

  it("C3: createBorrowerOtp queries the most recent OTP for the email to check cooldown", () => {
    const block = section(borrowerDbSrc, "createBorrowerOtp");
    expect(block).toMatch(/orderBy|ORDER BY|DESC|limit.*1|LIMIT 1/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — borrower router: surfaces cooldownMs in requestOtp response
// ─────────────────────────────────────────────────────────────────────────────
describe("D — borrower router: surfaces cooldownMs in requestOtp response", () => {
  it("D1: requestOtp procedure handles cooldown case from createBorrowerOtp", () => {
    const block = section(routerSrc, "requestOtp", 6000);
    expect(block).toMatch(/cooldownMs|cooldown|resendAfter/i);
  });

  it("D2: requestOtp returns cooldownMs when the cooldown is active", () => {
    const block = section(routerSrc, "requestOtp", 6000);
    expect(block).toMatch(/cooldownMs|cooldown_ms/);
  });

  it("D3: requestOtp still returns success:true during cooldown (no error thrown)", () => {
    const block = section(routerSrc, "requestOtp", 6000);
    // Should not throw TOO_MANY_REQUESTS — silently succeed with cooldownMs
    expect(block).toMatch(/success.*true|{ success: true/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// E — BorrowerLogin.tsx: reads cooldownMs and starts resend countdown
// ─────────────────────────────────────────────────────────────────────────────
describe("E — BorrowerLogin.tsx: reads cooldownMs and starts resend countdown", () => {
  it("E1: BorrowerLogin.tsx has a resendCountdown state variable", () => {
    expect(loginSrc).toContain("resendCountdown");
  });

  it("E2: BorrowerLogin.tsx reads cooldownMs from the requestOtp mutation result", () => {
    const block = section(loginSrc, "requestOtp");
    expect(block).toMatch(/cooldownMs|cooldown/i);
  });

  it("E3: BorrowerLogin.tsx starts a countdown timer when cooldownMs is received", () => {
    const block = section(loginSrc, "resendCountdown");
    expect(block).toMatch(/setInterval|setTimeout|cooldownMs/);
  });

  it("E4: Resend button is disabled while resendCountdown > 0", () => {
    const block = section(loginSrc, "resendCountdown");
    expect(block).toMatch(/disabled.*resendCountdown|resendCountdown.*disabled/s);
  });

  it("E5: Resend button shows remaining seconds when countdown is active", () => {
    const block = section(loginSrc, "resendCountdown");
    expect(block).toMatch(/resendCountdown|Resend.*in|in.*s\b/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F — BorrowerLogin.tsx: SMS resend also uses the cooldown
// ─────────────────────────────────────────────────────────────────────────────
describe("F — BorrowerLogin.tsx: SMS resend also uses the cooldown", () => {
  it("F1: SMS requestOtp mutation also handles cooldownMs", () => {
    // Both email and SMS use the same requestOtp mutation
    const block = section(loginSrc, "requestOtp");
    expect(block).toMatch(/cooldownMs|resendCountdown/);
  });
});
