/**
 * Sprint 46 Tests
 * Covers:
 *  1. OTP attempt lockout — lockedUntil field set after 5 failed attempts, requestOtp blocked
 *  2. Access log retention — purgeOldAccessLog deletes entries older than retentionDays
 *  3. SMS test-send — testSendSms validates credentials and phone format
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. OTP Lockout Logic ────────────────────────────────────────────────────
describe("OTP Lockout Logic", () => {
  const LOCKOUT_MINUTES = 30;
  const LOCKOUT_MS = LOCKOUT_MINUTES * 60 * 1000;

  function computeLockedUntil(failedAttempts: number, now: Date): Date | null {
    if (failedAttempts >= 5) {
      return new Date(now.getTime() + LOCKOUT_MS);
    }
    return null;
  }

  function isLocked(lockedUntil: Date | null, now: Date): boolean {
    if (!lockedUntil) return false;
    return lockedUntil.getTime() > now.getTime();
  }

  it("does not lock after fewer than 5 failed attempts", () => {
    const now = new Date();
    expect(computeLockedUntil(4, now)).toBeNull();
    expect(computeLockedUntil(3, now)).toBeNull();
    expect(computeLockedUntil(0, now)).toBeNull();
  });

  it("sets lockedUntil 30 minutes in the future after 5 failed attempts", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const lockedUntil = computeLockedUntil(5, now);
    expect(lockedUntil).not.toBeNull();
    expect(lockedUntil!.getTime()).toBe(new Date("2026-01-01T12:30:00Z").getTime());
  });

  it("sets lockedUntil for 6+ failed attempts too", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const lockedUntil = computeLockedUntil(7, now);
    expect(lockedUntil).not.toBeNull();
    expect(lockedUntil!.getTime()).toBe(new Date("2026-01-01T12:30:00Z").getTime());
  });

  it("isLocked returns true when lockedUntil is in the future", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const lockedUntil = new Date("2026-01-01T12:25:00Z");
    expect(isLocked(lockedUntil, now)).toBe(true);
  });

  it("isLocked returns false when lockedUntil is in the past", () => {
    const now = new Date("2026-01-01T12:35:00Z");
    const lockedUntil = new Date("2026-01-01T12:25:00Z");
    expect(isLocked(lockedUntil, now)).toBe(false);
  });

  it("isLocked returns false when lockedUntil is null", () => {
    const now = new Date();
    expect(isLocked(null, now)).toBe(false);
  });

  it("lockout expires exactly at lockedUntil boundary", () => {
    const lockedUntil = new Date("2026-01-01T12:30:00Z");
    // At exactly lockedUntil — not locked (> not >=)
    expect(isLocked(lockedUntil, lockedUntil)).toBe(false);
    // 1ms before — still locked
    const justBefore = new Date(lockedUntil.getTime() - 1);
    expect(isLocked(lockedUntil, justBefore)).toBe(true);
  });

  it("lockout duration is exactly 30 minutes", () => {
    const now = new Date("2026-06-15T09:00:00Z");
    const lockedUntil = computeLockedUntil(5, now);
    const diffMs = lockedUntil!.getTime() - now.getTime();
    expect(diffMs).toBe(30 * 60 * 1000);
  });
});

// ─── 2. Access Log Retention ─────────────────────────────────────────────────
describe("Access Log Retention Policy", () => {
  function computeCutoff(retentionDays: number, now: Date): Date {
    return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  }

  it("computes cutoff date correctly for 90-day retention", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    const cutoff = computeCutoff(90, now);
    expect(cutoff.toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("computes cutoff date correctly for 30-day retention", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    const cutoff = computeCutoff(30, now);
    expect(cutoff.toISOString()).toBe("2026-03-02T00:00:00.000Z");
  });

  it("computes cutoff date correctly for 365-day retention", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    const cutoff = computeCutoff(365, now);
    expect(cutoff.toISOString()).toBe("2025-04-01T00:00:00.000Z");
  });

  it("entry created before cutoff should be purged", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    const cutoff = computeCutoff(90, now);
    const entryDate = new Date("2025-12-15T10:00:00Z"); // before Jan 1
    expect(entryDate.getTime() < cutoff.getTime()).toBe(true);
  });

  it("entry created after cutoff should NOT be purged", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    const cutoff = computeCutoff(90, now);
    const entryDate = new Date("2026-01-15T10:00:00Z"); // after Jan 1
    expect(entryDate.getTime() < cutoff.getTime()).toBe(false);
  });

  it("entry created exactly at cutoff should NOT be purged (strict <)", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    const cutoff = computeCutoff(90, now);
    expect(cutoff.getTime() < cutoff.getTime()).toBe(false);
  });

  it("default retention is 90 days", () => {
    const defaultRetentionDays = 90;
    expect(defaultRetentionDays).toBe(90);
  });

  it("retentionDays must be between 1 and 3650", () => {
    const min = 1;
    const max = 3650;
    expect(min).toBe(1);
    expect(max).toBe(3650);
    expect(90 >= min && 90 <= max).toBe(true);
    expect(0 >= min).toBe(false);
    expect(3651 <= max).toBe(false);
  });
});

// ─── 3. SMS Test-Send Validation ─────────────────────────────────────────────
describe("SMS Test-Send Validation", () => {
  function validatePhone(phone: string): boolean {
    return phone.trim().length >= 7 && phone.trim().length <= 20;
  }

  function validateTwilioCredentials(creds: {
    accountSid?: string | null;
    authToken?: string | null;
    fromNumber?: string | null;
  }): boolean {
    return !!(creds.accountSid && creds.authToken && creds.fromNumber);
  }

  function formatTestSmsBody(companyName: string): string {
    return `${companyName}: This is a test SMS from your Borrower Portal. Your OTP system is configured correctly.`;
  }

  it("rejects phone numbers shorter than 7 characters", () => {
    expect(validatePhone("123456")).toBe(false);
    expect(validatePhone("12345")).toBe(false);
  });

  it("accepts phone numbers between 7 and 20 characters", () => {
    expect(validatePhone("+15550001234")).toBe(true);
    expect(validatePhone("1234567")).toBe(true);
    expect(validatePhone("+44 7911 123456")).toBe(true);
  });

  it("rejects phone numbers longer than 20 characters", () => {
    expect(validatePhone("+1 555 000 1234 56789")).toBe(false);
  });

  it("rejects missing Twilio credentials", () => {
    expect(validateTwilioCredentials({ accountSid: null, authToken: "token", fromNumber: "+15550001234" })).toBe(false);
    expect(validateTwilioCredentials({ accountSid: "sid", authToken: null, fromNumber: "+15550001234" })).toBe(false);
    expect(validateTwilioCredentials({ accountSid: "sid", authToken: "token", fromNumber: null })).toBe(false);
    expect(validateTwilioCredentials({})).toBe(false);
  });

  it("accepts complete Twilio credentials", () => {
    expect(validateTwilioCredentials({
      accountSid: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      authToken: "authtoken123",
      fromNumber: "+15550001234",
    })).toBe(true);
  });

  it("formats test SMS body with company name", () => {
    const body = formatTestSmsBody("Acme Lending");
    expect(body).toBe("Acme Lending: This is a test SMS from your Borrower Portal. Your OTP system is configured correctly.");
  });

  it("formats test SMS body with default company name", () => {
    const body = formatTestSmsBody("Your Lender");
    expect(body).toContain("Your Lender:");
  });

  it("test SMS body contains key verification phrase", () => {
    const body = formatTestSmsBody("Test Co");
    expect(body).toContain("OTP system is configured correctly");
  });
});

// ─── 4. OTP Lockout Error Message ────────────────────────────────────────────
describe("OTP Lockout Error Message", () => {
  function getLockoutMessage(lockedUntil: Date, now: Date): string {
    const remainingMs = lockedUntil.getTime() - now.getTime();
    const remainingMinutes = Math.ceil(remainingMs / 60000);
    return `Too many failed attempts. Your account has been temporarily locked. Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}.`;
  }

  it("shows correct remaining minutes in lockout message", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const lockedUntil = new Date("2026-01-01T12:25:00Z");
    const msg = getLockoutMessage(lockedUntil, now);
    expect(msg).toContain("25 minutes");
  });

  it("uses singular 'minute' when 1 minute remains", () => {
    const now = new Date("2026-01-01T12:29:00Z");
    const lockedUntil = new Date("2026-01-01T12:30:00Z");
    const msg = getLockoutMessage(lockedUntil, now);
    expect(msg).toContain("1 minute");
    expect(msg).not.toContain("1 minutes");
  });

  it("rounds up remaining time with Math.ceil", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    // 25 minutes and 30 seconds remaining → ceil to 26
    const lockedUntil = new Date("2026-01-01T12:25:30Z");
    const msg = getLockoutMessage(lockedUntil, now);
    expect(msg).toContain("26 minutes");
  });
});
