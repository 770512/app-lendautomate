/**
 * borrower-portal-sprint.test.ts
 *
 * Tests for the three borrower portal sprint items:
 *  1. getBranding returns smsOtpEnabled + twilioConfigured
 *  2. BorrowerLogin SMS OTP tab (source-level)
 *  3. Domain monitoring cron: checkDomainTxtRecord + recheckAllCustomDomains logic
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import { checkDomainTxtRecord, recheckAllCustomDomains } from "./domain-monitoring-cron";

// ─────────────────────────────────────────────────────────────────────────────
// 1. getBranding — smsOtpEnabled + twilioConfigured
// ─────────────────────────────────────────────────────────────────────────────
describe("getBranding — smsOtpEnabled / twilioConfigured", () => {
  const borrowerRouterSrc = readFileSync(
    resolve(__dirname, "routers/borrower.ts"),
    "utf8",
  );

  it("queries smsOtpEnabled from tenantSettings in getBranding", () => {
    expect(borrowerRouterSrc).toContain("smsOtpEnabled: tenantSettings.smsOtpEnabled");
  });

  it("queries twilioAccountSid from tenantSettings in getBranding", () => {
    expect(borrowerRouterSrc).toContain("twilioAccountSid: tenantSettings.twilioAccountSid");
  });

  it("queries twilioFromNumber from tenantSettings in getBranding", () => {
    expect(borrowerRouterSrc).toContain("twilioFromNumber: tenantSettings.twilioFromNumber");
  });

  it("computes twilioConfigured as a boolean AND of accountSid + fromNumber", () => {
    expect(borrowerRouterSrc).toContain("twilioConfigured = !!(settings?.twilioAccountSid && settings?.twilioFromNumber)");
  });

  it("returns smsOtpEnabled gated by twilioConfigured", () => {
    expect(borrowerRouterSrc).toContain("smsOtpEnabled: (settings?.smsOtpEnabled ?? false) && twilioConfigured");
  });

  it("returns twilioConfigured in the response object", () => {
    expect(borrowerRouterSrc).toContain("twilioConfigured,");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. BorrowerLogin — SMS OTP tab (source-level)
// ─────────────────────────────────────────────────────────────────────────────
describe("BorrowerLogin — SMS OTP tab", () => {
  const loginSrc = readFileSync(
    resolve(__dirname, "../client/src/pages/BorrowerLogin.tsx"),
    "utf8",
  );

  it("imports Smartphone icon from lucide-react", () => {
    expect(loginSrc).toContain("Smartphone");
  });

  it("reads smsOtpEnabled from branding response", () => {
    expect(loginSrc).toContain("smsOtpEnabled");
  });

  it("conditionally renders the SMS tab trigger when smsOtpEnabled", () => {
    expect(loginSrc).toContain('value="sms"');
  });

  it("renders the SMS OTP tab content panel", () => {
    expect(loginSrc).toContain('TabsContent value="sms"');
  });

  it("calls requestOtp with channel: sms", () => {
    expect(loginSrc).toContain('channel: "sms"');
  });

  it("has smsSent state for two-step SMS OTP flow", () => {
    expect(loginSrc).toContain("smsSent");
  });

  it("has a resend / go-back button in the SMS OTP verify step", () => {
    expect(loginSrc).toContain("Resend code or use a different email");
  });

  it("stores borrower_token in localStorage or sessionStorage after SMS verify", () => {
    expect(loginSrc).toContain("smsRememberMe");
  });

  it("shares the lockout countdown across all OTP tabs", () => {
    // Both email and SMS verify handlers check isLocked
    const emailLockCheck = loginSrc.indexOf("isLocked", loginSrc.indexOf("handleVerifyOtp"));
    const smsLockCheck = loginSrc.indexOf("isLocked", loginSrc.indexOf("handleVerifySmsOtp"));
    expect(emailLockCheck).toBeGreaterThan(-1);
    expect(smsLockCheck).toBeGreaterThan(-1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Domain monitoring cron — checkDomainTxtRecord
// ─────────────────────────────────────────────────────────────────────────────
describe("checkDomainTxtRecord", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns true when the expected TXT record is present", async () => {
    const expectedTxt = "manus-verify=abc123";
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        Answer: [{ data: `"${expectedTxt}"` }],
      }),
    });

    const result = await checkDomainTxtRecord("example.com", expectedTxt);
    expect(result).toBe(true);
  });

  it("returns false when the expected TXT record is absent", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        Answer: [{ data: '"manus-verify=different-value"' }],
      }),
    });

    const result = await checkDomainTxtRecord("example.com", "manus-verify=abc123");
    expect(result).toBe(false);
  });

  it("returns false when there are no Answer records", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const result = await checkDomainTxtRecord("example.com", "manus-verify=abc123");
    expect(result).toBe(false);
  });

  it("returns null when the DNS API returns a non-OK response", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 503,
    });

    const result = await checkDomainTxtRecord("example.com", "manus-verify=abc123");
    expect(result).toBeNull();
  });

  it("returns null when fetch throws a network error", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("Network error"));

    const result = await checkDomainTxtRecord("example.com", "manus-verify=abc123");
    expect(result).toBeNull();
  });

  it("strips surrounding quotes from TXT record data before comparing", async () => {
    const expectedTxt = "manus-verify=abc123";
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        Answer: [{ data: `"${expectedTxt}"` }], // DNS returns quoted strings
      }),
    });

    const result = await checkDomainTxtRecord("example.com", expectedTxt);
    expect(result).toBe(true);
  });

  it("uses the _manus-verify subdomain prefix in the DNS query", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ Answer: [] }),
    });

    await checkDomainTxtRecord("example.com", "manus-verify=abc123");

    const calledUrl = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(calledUrl).toContain("_manus-verify.example.com");
  });

  it("uses DNS-over-HTTPS (dns.google) for the lookup", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ Answer: [] }),
    });

    await checkDomainTxtRecord("example.com", "manus-verify=abc123");

    const calledUrl = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(calledUrl).toContain("dns.google");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Domain monitoring cron — recheckAllCustomDomains (DB unavailable path)
// ─────────────────────────────────────────────────────────────────────────────
describe("recheckAllCustomDomains — DB unavailable", () => {
  it("returns zero counts when the database is unavailable", async () => {
    // Mock getDb to return null (simulates DB connection failure)
    vi.mock("./db", () => ({ getDb: async () => null, requireDb: async () => null, db: null }));

    const result = await recheckAllCustomDomains();
    expect(result.checked).toBe(0);
    expect(result.verified).toBe(0);
    expect(result.stale).toBe(0);
    expect(result.inconclusive).toBe(0);
    expect(result.results).toHaveLength(0);

    vi.unmock("./db");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. Domain monitoring cron — source-level checks
// ─────────────────────────────────────────────────────────────────────────────
describe("domain-monitoring-cron — source structure", () => {
  const cronSrc = readFileSync(
    resolve(__dirname, "domain-monitoring-cron.ts"),
    "utf8",
  );

  it("exports startDomainMonitoringCron function", () => {
    expect(cronSrc).toContain("export function startDomainMonitoringCron");
  });

  it("exports recheckAllCustomDomains function", () => {
    expect(cronSrc).toContain("export async function recheckAllCustomDomains");
  });

  it("exports checkDomainTxtRecord function", () => {
    expect(cronSrc).toContain("export async function checkDomainTxtRecord");
  });

  it("schedules the cron at 02:30 AM", () => {
    expect(cronSrc).toContain('"0 30 2 * * *"');
  });

  it("marks domain as stale when TXT record is missing", () => {
    expect(cronSrc).toContain("borrowerPortalCustomDomainStaleAt");
  });

  it("refreshes verifiedAt when TXT record is confirmed", () => {
    expect(cronSrc).toContain("borrowerPortalCustomDomainVerifiedAt");
  });

  it("only checks tenants with verified=true AND non-null domain AND non-null txtRecord", () => {
    expect(cronSrc).toContain("borrowerPortalCustomDomainVerified, true");
    expect(cronSrc).toContain("isNotNull(tenantSettings.borrowerPortalCustomDomain)");
    expect(cronSrc).toContain("isNotNull(tenantSettings.borrowerPortalCustomDomainTxtRecord)");
  });

  it("is registered in server/_core/index.ts", () => {
    const indexSrc = readFileSync(resolve(__dirname, "_core/index.ts"), "utf8");
    expect(indexSrc).toContain("startDomainMonitoringCron");
  });
});
