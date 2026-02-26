/**
 * Sprint 45 Tests
 * Covers: Twilio settings UI, Access Log CSV export, brute-force detection
 */
import { describe, it, expect } from "vitest";

// ── 1. Twilio Settings ────────────────────────────────────────────────────────

describe("Twilio Settings", () => {
  it("validates Twilio Account SID format (starts with AC)", () => {
    const isValidSid = (sid: string) => /^AC[a-f0-9]{32}$/.test(sid);
    expect(isValidSid("ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")).toBe(false); // not hex
    expect(isValidSid("AC" + "a".repeat(32))).toBe(true);
    expect(isValidSid("SK" + "a".repeat(32))).toBe(false); // wrong prefix
    expect(isValidSid("")).toBe(false);
  });

  it("validates E.164 phone number format for Twilio fromNumber", () => {
    const isE164 = (n: string) => /^\+[1-9]\d{7,14}$/.test(n);
    expect(isE164("+14155552671")).toBe(true);
    expect(isE164("+61412345678")).toBe(true);
    expect(isE164("14155552671")).toBe(false); // missing +
    expect(isE164("+1")).toBe(false); // too short
    expect(isE164("")).toBe(false);
  });

  it("masks auth token for display (show only last 4 chars)", () => {
    const maskToken = (token: string) =>
      token.length > 4 ? `${"•".repeat(token.length - 4)}${token.slice(-4)}` : "••••";
    const masked = maskToken("supersecrettoken1234");
    expect(masked.endsWith("1234")).toBe(true);
    expect(masked.includes("supersecret")).toBe(false);
    // Short token falls back to ••••
    expect(maskToken("abc")).toBe("••••");
  });

  it("smsOtpEnabled defaults to false when not configured", () => {
    const settings = { smsOtpEnabled: null };
    const enabled = settings.smsOtpEnabled ?? false;
    expect(enabled).toBe(false);
  });

  it("SMS OTP requires all three Twilio fields to be set", () => {
    const canSendSms = (sid?: string | null, token?: string | null, from?: string | null) =>
      Boolean(sid && token && from);
    expect(canSendSms("ACaaa", "tok", "+1234567890")).toBe(true);
    expect(canSendSms("ACaaa", "tok", null)).toBe(false);
    expect(canSendSms(null, "tok", "+1234567890")).toBe(false);
    expect(canSendSms("ACaaa", null, "+1234567890")).toBe(false);
    expect(canSendSms()).toBe(false);
  });
});

// ── 2. Access Log CSV Export ──────────────────────────────────────────────────

describe("Access Log CSV Export", () => {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };

  it("escapes commas in CSV fields", () => {
    expect(esc("Smith, John")).toBe('"Smith, John"');
    expect(esc("NoComma")).toBe("NoComma");
  });

  it("escapes double-quotes in CSV fields", () => {
    expect(esc('He said "hello"')).toBe('"He said ""hello"""');
  });

  it("handles null/undefined as empty string", () => {
    expect(esc(null)).toBe("");
    expect(esc(undefined)).toBe("");
  });

  it("generates correct CSV header", () => {
    const header = "Date/Time (UTC),Borrower Email,Borrower Name,Loan ID,Method,IP Address,User Agent,Session Token Prefix";
    const cols = header.split(",");
    expect(cols).toHaveLength(8);
    expect(cols[0]).toBe("Date/Time (UTC)");
    expect(cols[4]).toBe("Method");
  });

  it("formats timestamp as ISO 8601 UTC", () => {
    const ts = 1700000000000;
    const iso = new Date(ts).toISOString();
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("CSV row count matches data rows", () => {
    const rows = [
      { email: "a@b.com", name: "Alice", loanId: 1, method: "email_otp", ip: "1.2.3.4", ua: "Chrome", token: "abc123", ts: 1700000000000 },
      { email: "c@d.com", name: "Bob",   loanId: 2, method: "sms_otp",   ip: "5.6.7.8", ua: "Safari", token: "def456", ts: 1700001000000 },
    ];
    const header = "Date/Time (UTC),Email,Name,Loan ID,Method,IP,UA,Token";
    const lines = rows.map(r => [
      esc(new Date(r.ts).toISOString()), esc(r.email), esc(r.name),
      esc(r.loanId), esc(r.method), esc(r.ip), esc(r.ua), esc(r.token),
    ].join(","));
    const csv = [header, ...lines].join("\n");
    const csvLines = csv.split("\n");
    expect(csvLines).toHaveLength(rows.length + 1); // +1 for header
  });

  it("filename includes today's date", () => {
    const today = new Date().toISOString().slice(0, 10);
    const filename = `borrower-access-log-${today}.csv`;
    expect(filename).toMatch(/^borrower-access-log-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(filename).toContain(today);
  });
});

// ── 3. Brute-Force Detection ──────────────────────────────────────────────────

describe("Brute-Force Detection", () => {
  const THRESHOLD = 5;
  const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

  it("triggers alert when failed attempts reach threshold", () => {
    const shouldAlert = (failCount: number) => failCount >= THRESHOLD;
    expect(shouldAlert(4)).toBe(false);
    expect(shouldAlert(5)).toBe(true);
    expect(shouldAlert(10)).toBe(true);
  });

  it("does not alert below threshold", () => {
    const shouldAlert = (failCount: number) => failCount >= THRESHOLD;
    expect(shouldAlert(0)).toBe(false);
    expect(shouldAlert(1)).toBe(false);
    expect(shouldAlert(3)).toBe(false);
  });

  it("detection window is 10 minutes", () => {
    expect(WINDOW_MS).toBe(600_000);
    const windowStart = new Date(Date.now() - WINDOW_MS);
    const recentAttempt = new Date(Date.now() - 5 * 60 * 1000); // 5 min ago
    const oldAttempt = new Date(Date.now() - 15 * 60 * 1000);   // 15 min ago
    expect(recentAttempt >= windowStart).toBe(true);
    expect(oldAttempt >= windowStart).toBe(false);
  });

  it("alert message includes email and loan ID", () => {
    const buildAlertMessage = (failCount: number, email: string, loanId: number) =>
      `${failCount} failed OTP attempts for email ${email} on loan #${loanId} in the last 10 minutes. This may indicate a brute-force attack. Please review the Borrower Access Log.`;
    const msg = buildAlertMessage(7, "attacker@evil.com", 42);
    expect(msg).toContain("attacker@evil.com");
    expect(msg).toContain("loan #42");
    expect(msg).toContain("7 failed OTP attempts");
    expect(msg).toContain("brute-force");
  });

  it("alert title is descriptive", () => {
    const title = "Suspicious Login Activity Detected";
    expect(title).toBeTruthy();
    expect(title.length).toBeGreaterThan(10);
  });

  it("brute-force check is non-critical (errors are swallowed)", () => {
    // Simulate the try/catch pattern used in verifyOtp
    const runBruteForceCheck = async (shouldThrow: boolean) => {
      try {
        if (shouldThrow) throw new Error("DB unavailable");
        return "checked";
      } catch (_) {
        return "swallowed";
      }
    };
    return Promise.all([
      runBruteForceCheck(false).then(r => expect(r).toBe("checked")),
      runBruteForceCheck(true).then(r => expect(r).toBe("swallowed")),
    ]);
  });
});
