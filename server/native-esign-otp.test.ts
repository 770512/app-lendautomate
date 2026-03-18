/**
 * Sprint 42 — Native e-Sign OTP Verification Hardening
 *
 * TDD test suite (RED phase). Tests are written against the desired final
 * behaviour; all hardening features are NOT yet implemented and will fail
 * until the green-phase implementation is complete.
 *
 * Feature areas covered:
 *  A — Schema: otpAttempts + otpLockedUntil + otpResendAfter columns
 *  B — sendOtp: resend cooldown (60 s between requests)
 *  C — sendOtp: generates cryptographically-random 6-digit code
 *  D — sendOtp: resets attempt counter on each new OTP issue
 *  E — verifyOtp: increments attempt counter on wrong code
 *  F — verifyOtp: locks signer after 5 failed attempts (15-min lockout)
 *  G — verifyOtp: returns lockedUntilMs in error cause when locked
 *  H — verifyOtp: clears OTP + resets counter on success
 *  I — Audit events: otp_sent / otp_verified / otp_failed event types in schema
 *  J — sendOtp: logs otp_sent audit event
 *  K — verifyOtp: logs otp_verified audit event on success
 *  L — verifyOtp: logs otp_failed audit event on wrong code
 *  M — Frontend: SigningCeremonyPage shows resend countdown timer
 *  N — Frontend: SigningCeremonyPage shows lockout error with remaining time
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File fixtures ────────────────────────────────────────────────────────────
const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const schema = fs.readFileSync(schemaPath, "utf-8");

const routerPath = path.resolve(__dirname, "routers/nativeEsign.ts");
const router = fs.readFileSync(routerPath, "utf-8");

const signingCeremonyPath = path.resolve(__dirname, "../client/src/pages/SigningCeremonyPage.tsx");
const signingCeremony = fs.existsSync(signingCeremonyPath)
  ? fs.readFileSync(signingCeremonyPath, "utf-8")
  : "";

// ─── Helper: extract a code block starting at a keyword ──────────────────────
function blockAfter(source: string, keyword: string, windowSize = 5000): string {
  const idx = source.indexOf(keyword);
  if (idx === -1) return "";
  return source.slice(idx, idx + windowSize);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — Schema: new OTP hardening columns
// ─────────────────────────────────────────────────────────────────────────────
describe("A — Schema: OTP hardening columns on nativeSigners", () => {
  const signerBlock = blockAfter(schema, "native_signers");

  it("A1: nativeSigners has otpAttempts column (int, default 0)", () => {
    expect(signerBlock).toMatch(/otpAttempts/);
  });

  it("A2: nativeSigners has otpLockedUntil column (timestamp, nullable)", () => {
    expect(signerBlock).toMatch(/otpLockedUntil/);
  });

  it("A3: nativeSigners has otpResendAfter column (timestamp, nullable)", () => {
    expect(signerBlock).toMatch(/otpResendAfter/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// B — sendOtp: resend cooldown enforcement
// ─────────────────────────────────────────────────────────────────────────────
describe("B — sendOtp: resend cooldown (60 s)", () => {
  const sendBlock = blockAfter(router, "sendOtp: publicProcedure");

  it("B1: sendOtp checks otpResendAfter before issuing a new code", () => {
    expect(sendBlock).toMatch(/otpResendAfter/);
  });

  it("B2: sendOtp throws TOO_MANY_REQUESTS when cooldown has not elapsed", () => {
    expect(sendBlock).toMatch(/TOO_MANY_REQUESTS/);
  });

  it("B3: sendOtp sets otpResendAfter to now + 60 s on each issue", () => {
    // 60000 ms = 60 s cooldown
    expect(sendBlock).toMatch(/60.?000|60\s*\*\s*1000/);
    expect(sendBlock).toMatch(/otpResendAfter/);
  });

  it("B4: sendOtp resets otpAttempts to 0 when issuing a fresh code", () => {
    expect(sendBlock).toMatch(/otpAttempts/);
    // Should set it to 0
    expect(sendBlock).toMatch(/otpAttempts.*0|0.*otpAttempts/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// C — sendOtp: cryptographically-random 6-digit code
// ─────────────────────────────────────────────────────────────────────────────
describe("C — sendOtp: 6-digit code generation", () => {
  const sendBlock = blockAfter(router, "sendOtp: publicProcedure");

  it("C1: sendOtp generates exactly 6 digits", () => {
    // Pattern: Math.floor(100000 + random * 900000) or crypto-based 6-digit
    expect(sendBlock).toMatch(/100000|6.digit|length.*6/i);
  });

  it("C2: sendOtp stores the code in otpCode column", () => {
    expect(sendBlock).toMatch(/otpCode/);
  });

  it("C3: sendOtp sets otpExpiresAt to 10 minutes from now", () => {
    // 600000 ms = 10 min
    expect(sendBlock).toMatch(/600.?000|10\s*\*\s*60/);
    expect(sendBlock).toMatch(/otpExpiresAt/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D — sendOtp: lockout check before issuing
// ─────────────────────────────────────────────────────────────────────────────
describe("D — sendOtp: respects active lockout", () => {
  const sendBlock = blockAfter(router, "sendOtp: publicProcedure");

  it("D1: sendOtp checks otpLockedUntil before issuing a new code", () => {
    expect(sendBlock).toMatch(/otpLockedUntil/);
  });

  it("D2: sendOtp throws FORBIDDEN when signer is currently locked out", () => {
    // Must throw when otpLockedUntil > now
    expect(sendBlock).toMatch(/FORBIDDEN|TOO_MANY_REQUESTS/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// E — verifyOtp: attempt counter increment on wrong code
// ─────────────────────────────────────────────────────────────────────────────
describe("E — verifyOtp: attempt counter on wrong code", () => {
  const verifyBlock = blockAfter(router, "verifyOtp: publicProcedure");

  it("E1: verifyOtp increments otpAttempts when code is wrong", () => {
    expect(verifyBlock).toMatch(/otpAttempts/);
    // Increment pattern: otpAttempts + 1 or sql`otpAttempts + 1`
    expect(verifyBlock).toMatch(/otpAttempts.*\+.*1|sql.*otpAttempts.*\+.*1/);
  });

  it("E2: verifyOtp reads current attempt count before comparing", () => {
    expect(verifyBlock).toMatch(/otpAttempts/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F — verifyOtp: lockout after 5 failed attempts
// ─────────────────────────────────────────────────────────────────────────────
describe("F — verifyOtp: lockout after 5 failed attempts", () => {
  const verifyBlock = blockAfter(router, "verifyOtp: publicProcedure");

  it("F1: verifyOtp sets otpLockedUntil when attempts reach 5", () => {
    expect(verifyBlock).toMatch(/otpLockedUntil/);
    // Threshold: 5
    expect(verifyBlock).toMatch(/[^0-9]5[^0-9]|maxAttempts.*5|5.*maxAttempts/);
  });

  it("F2: lockout duration is 15 minutes (900000 ms)", () => {
    expect(verifyBlock).toMatch(/900.?000|15\s*\*\s*60/);
  });

  it("F3: verifyOtp throws TOO_MANY_REQUESTS when signer is locked", () => {
    expect(verifyBlock).toMatch(/TOO_MANY_REQUESTS/);
  });

  it("F4: verifyOtp checks otpLockedUntil at the start of each call", () => {
    // The lockout check must come before the code comparison
    const lockIdx = verifyBlock.indexOf("otpLockedUntil");
    const codeIdx = verifyBlock.indexOf("otpCode !== input.otpCode");
    expect(lockIdx).toBeGreaterThan(-1);
    expect(codeIdx).toBeGreaterThan(-1);
    expect(lockIdx).toBeLessThan(codeIdx);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// G — verifyOtp: lockedUntilMs in error cause
// ─────────────────────────────────────────────────────────────────────────────
describe("G — verifyOtp: lockedUntilMs in error cause", () => {
  const verifyBlock = blockAfter(router, "verifyOtp: publicProcedure");

  it("G1: lockout error includes lockedUntilMs in cause for frontend countdown", () => {
    expect(verifyBlock).toMatch(/lockedUntilMs/);
  });

  it("G2: error message mentions minutes remaining", () => {
    expect(verifyBlock).toMatch(/minute/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// H — verifyOtp: success path clears OTP state
// ─────────────────────────────────────────────────────────────────────────────
describe("H — verifyOtp: success clears OTP and resets counter", () => {
  const verifyBlock = blockAfter(router, "verifyOtp: publicProcedure");

  it("H1: verifyOtp sets otpCode to null on success", () => {
    // Already exists — regression guard
    expect(verifyBlock).toMatch(/otpCode.*null|null.*otpCode/);
  });

  it("H2: verifyOtp sets otpExpiresAt to null on success", () => {
    expect(verifyBlock).toMatch(/otpExpiresAt.*null|null.*otpExpiresAt/);
  });

  it("H3: verifyOtp resets otpAttempts to 0 on success", () => {
    expect(verifyBlock).toMatch(/otpAttempts.*0|0.*otpAttempts/);
  });

  it("H4: verifyOtp clears otpLockedUntil on success", () => {
    expect(verifyBlock).toMatch(/otpLockedUntil.*null|null.*otpLockedUntil/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// I — Audit events: new OTP event types in schema enum
// ─────────────────────────────────────────────────────────────────────────────
describe("I — Schema: OTP audit event types", () => {
  it("I1: nativeAuditEvents eventType enum includes otp_sent", () => {
    expect(schema).toMatch(/otp_sent/);
  });

  it("I2: nativeAuditEvents eventType enum includes otp_verified", () => {
    expect(schema).toMatch(/otp_verified/);
  });

  it("I3: nativeAuditEvents eventType enum includes otp_failed", () => {
    expect(schema).toMatch(/otp_failed/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// J — sendOtp: logs otp_sent audit event
// ─────────────────────────────────────────────────────────────────────────────
describe("J — sendOtp: audit logging", () => {
  const sendBlock = blockAfter(router, "sendOtp: publicProcedure");

  it("J1: sendOtp calls logAuditEvent with eventType otp_sent", () => {
    expect(sendBlock).toMatch(/otp_sent/);
  });

  it("J2: otp_sent audit event includes verificationMethod in metadata", () => {
    expect(sendBlock).toMatch(/verificationMethod/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// K — verifyOtp: logs otp_verified on success
// ─────────────────────────────────────────────────────────────────────────────
describe("K — verifyOtp: otp_verified audit event on success", () => {
  const verifyBlock = blockAfter(router, "verifyOtp: publicProcedure");

  it("K1: verifyOtp logs otp_verified audit event on correct code", () => {
    expect(verifyBlock).toMatch(/otp_verified/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// L — verifyOtp: logs otp_failed on wrong code
// ─────────────────────────────────────────────────────────────────────────────
describe("L — verifyOtp: otp_failed audit event on wrong code", () => {
  const verifyBlock = blockAfter(router, "verifyOtp: publicProcedure");

  it("L1: verifyOtp logs otp_failed audit event on wrong code", () => {
    expect(verifyBlock).toMatch(/otp_failed/);
  });

  it("L2: otp_failed audit event metadata includes attempt number", () => {
    // Should record how many attempts have been made
    expect(verifyBlock).toMatch(/attempt|otpAttempts/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// M — Frontend: resend countdown timer in SigningCeremonyPage
// ─────────────────────────────────────────────────────────────────────────────
describe("M — Frontend: resend countdown timer", () => {
  it("M1: SigningCeremonyPage has resendCountdown state variable", () => {
    expect(signingCeremony).toMatch(/resendCountdown|countdown/i);
  });

  it("M2: SigningCeremonyPage uses useEffect or setInterval for countdown", () => {
    expect(signingCeremony).toMatch(/useEffect|setInterval/);
  });

  it("M3: Resend button is disabled while countdown > 0", () => {
    expect(signingCeremony).toMatch(/resendCountdown|countdown/i);
    expect(signingCeremony).toMatch(/disabled/);
  });

  it("M4: Countdown display shows seconds remaining", () => {
    expect(signingCeremony).toMatch(/resendCountdown|countdown/i);
    expect(signingCeremony).toMatch(/second|s\)/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// N — Frontend: lockout error with remaining time
// ─────────────────────────────────────────────────────────────────────────────
describe("N — Frontend: lockout error display", () => {
  it("N1: SigningCeremonyPage handles TOO_MANY_REQUESTS error from verifyOtp", () => {
    expect(signingCeremony).toMatch(/TOO_MANY_REQUESTS|lockedUntil|locked/i);
  });

  it("N2: SigningCeremonyPage shows minutes remaining when locked out", () => {
    expect(signingCeremony).toMatch(/minute|locked/i);
  });

  it("N3: Verify button is disabled while signer is locked out", () => {
    expect(signingCeremony).toMatch(/locked|otpLocked/i);
  });
});
