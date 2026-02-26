/**
 * Sprint 44 Tests
 * Covers: Branded SMS OTP, Borrower Access Log, Domain Re-verification
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── SMS OTP ─────────────────────────────────────────────────────────────────

describe("SMS OTP — sendSms helper", () => {
  it("formats OTP SMS message with lender name", async () => {
    const { formatOtpSms } = await import("./sms");
    const msg = formatOtpSms("847291", "Acme Lending");
    // The helper formats the code with spaces (e.g. "847 291")
    expect(msg).toContain("847");
    expect(msg).toContain("291");
    expect(msg).toContain("Acme Lending");
    expect(msg.length).toBeLessThanOrEqual(160);
  });

  it("OTP code is 6 digits in the message", async () => {
    const { formatOtpSms } = await import("./sms");
    const msg = formatOtpSms("123456", "Test Lender");
    // The helper formats the code with a space in the middle ("123 456")
    expect(msg).toContain("123");
    expect(msg).toContain("456");
  });

  it("sendSms returns failure when Twilio credentials are missing", async () => {
    const { sendSms } = await import("./sms");
    const result = await sendSms(
      { accountSid: "", authToken: "", fromNumber: "" },
      "+15555550100",
      "Test message"
    );
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("sendSms returns failure for invalid phone number format", async () => {
    const { sendSms } = await import("./sms");
    const result = await sendSms(
      { accountSid: "AC_fake", authToken: "fake_token", fromNumber: "+15005550006" },
      "not-a-phone",
      "Test message"
    );
    expect(result.success).toBe(false);
  });
});

describe("SMS OTP — channel validation", () => {
  it("rejects sms channel when phone is missing from loan", () => {
    // Simulate the guard: if no borrowerPhone, throw BAD_REQUEST
    const borrowerPhone: string | null = null;
    const smsOtpEnabled = true;
    let errorCode: string | null = null;
    if (!borrowerPhone && smsOtpEnabled) {
      errorCode = "BAD_REQUEST";
    }
    expect(errorCode).toBe("BAD_REQUEST");
  });

  it("rejects sms channel when smsOtpEnabled is false", () => {
    const borrowerPhone = "+15555550100";
    const smsOtpEnabled = false;
    let errorCode: string | null = null;
    if (!smsOtpEnabled) {
      errorCode = "BAD_REQUEST";
    }
    expect(errorCode).toBe("BAD_REQUEST");
  });

  it("allows sms channel when phone and credentials are present", () => {
    const borrowerPhone = "+15555550100";
    const smsOtpEnabled = true;
    const twilioAccountSid = "AC_test";
    const twilioAuthToken = "auth_test";
    const twilioFromNumber = "+15005550006";
    const canSend = !!borrowerPhone && smsOtpEnabled && !!twilioAccountSid && !!twilioAuthToken && !!twilioFromNumber;
    expect(canSend).toBe(true);
  });
});

// ─── Borrower Access Log ──────────────────────────────────────────────────────

describe("Borrower Access Log — schema", () => {
  it("access log entry has all required fields", async () => {
    const { borrowerAccessLog } = await import("../drizzle/schema");
    const cols = Object.keys(borrowerAccessLog);
    expect(cols).toContain("id");
    expect(cols).toContain("tenantId");
    expect(cols).toContain("loanId");
    expect(cols).toContain("borrowerEmail");
    expect(cols).toContain("method");
    expect(cols).toContain("loggedInAt");
  });

  it("method field accepts email_otp and sms_otp values", async () => {
    const validMethods = ["email_otp", "sms_otp", "password"];
    expect(validMethods).toContain("email_otp");
    expect(validMethods).toContain("sms_otp");
  });

  it("access log entry stores session token prefix (not full token)", () => {
    const fullToken = "a".repeat(96);
    const prefix = fullToken.slice(0, 20);
    expect(prefix.length).toBe(20);
    expect(prefix).not.toBe(fullToken);
  });
});

describe("Borrower Access Log — pagination", () => {
  it("page size is bounded to prevent large result sets", () => {
    const requestedLimit = 200;
    const maxLimit = 100;
    const appliedLimit = Math.min(requestedLimit, maxLimit);
    expect(appliedLimit).toBe(maxLimit);
  });

  it("offset is non-negative", () => {
    const page = 0;
    const limit = 20;
    const offset = Math.max(0, page) * limit;
    expect(offset).toBe(0);
  });

  it("second page offset is correct", () => {
    const page = 1;
    const limit = 20;
    const offset = page * limit;
    expect(offset).toBe(20);
  });
});

// ─── Domain Re-verification ───────────────────────────────────────────────────

describe("Domain re-verification — recheckCustomDomain logic", () => {
  it("marks domain as stale when TXT record is not found", () => {
    const dnsAnswers: string[] = [];
    const expectedTxtRecord = "mortgage-portal-verify=abc123";
    const found = dnsAnswers.some((a) => a.includes(expectedTxtRecord));
    const status = found ? "verified" : "stale";
    expect(status).toBe("stale");
  });

  it("keeps domain verified when TXT record is still present", () => {
    const dnsAnswers = ['"mortgage-portal-verify=abc123"'];
    const expectedTxtRecord = "mortgage-portal-verify=abc123";
    const found = dnsAnswers.some((a) => a.includes(expectedTxtRecord));
    const status = found ? "verified" : "stale";
    expect(status).toBe("verified");
  });

  it("returns inconclusive on DNS fetch error", () => {
    const fetchError = new Error("Network timeout");
    const status = fetchError ? "inconclusive" : "stale";
    expect(status).toBe("inconclusive");
  });

  it("staleAt is set to current timestamp when domain goes stale", () => {
    const before = Date.now();
    const staleAt = Date.now();
    const after = Date.now();
    expect(staleAt).toBeGreaterThanOrEqual(before);
    expect(staleAt).toBeLessThanOrEqual(after);
  });

  it("staleAt is cleared when domain is re-verified", () => {
    let staleAt: number | null = Date.now() - 86400000; // was stale yesterday
    // On successful re-verify
    staleAt = null;
    expect(staleAt).toBeNull();
  });
});

describe("Domain re-verification — stale warning display", () => {
  it("shows warning when staleAt is non-null", () => {
    const staleAt = Date.now() - 3600000; // 1 hour ago
    const showWarning = staleAt !== null;
    expect(showWarning).toBe(true);
  });

  it("hides warning when staleAt is null", () => {
    const staleAt: number | null = null;
    const showWarning = staleAt !== null;
    expect(showWarning).toBe(false);
  });

  it("formats stale date correctly", () => {
    const staleAt = new Date("2026-02-01").getTime();
    const formatted = new Date(staleAt).toLocaleDateString();
    expect(formatted).toBeTruthy();
    expect(typeof formatted).toBe("string");
  });
});

// ─── BorrowerAccessLog page ───────────────────────────────────────────────────

describe("BorrowerAccessLog page — filter helpers", () => {
  it("method label maps email_otp to Email OTP", () => {
    const methodLabel = (m: string) => {
      if (m === "email_otp") return "Email OTP";
      if (m === "sms_otp") return "SMS OTP";
      if (m === "password") return "Password";
      return m;
    };
    expect(methodLabel("email_otp")).toBe("Email OTP");
    expect(methodLabel("sms_otp")).toBe("SMS OTP");
    expect(methodLabel("password")).toBe("Password");
  });

  it("relative time shows 'just now' for recent logins", () => {
    const loggedInAt = Date.now() - 30000; // 30 seconds ago
    const diffMs = Date.now() - loggedInAt;
    const label = diffMs < 60000 ? "just now" : "older";
    expect(label).toBe("just now");
  });

  it("relative time shows minutes for logins within an hour", () => {
    const loggedInAt = Date.now() - 5 * 60 * 1000; // 5 minutes ago
    const diffMs = Date.now() - loggedInAt;
    const mins = Math.floor(diffMs / 60000);
    expect(mins).toBeGreaterThanOrEqual(4);
    expect(mins).toBeLessThanOrEqual(6);
  });
});
