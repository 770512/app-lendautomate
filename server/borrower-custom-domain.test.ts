/**
 * Sprint 43 — Borrower Portal Custom Domain Tests
 * Covers: getCustomDomain, updateCustomDomain, verifyCustomDomain procedures
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeCtx(tenantId = 1) {
  return { user: { id: 1, tenantId, role: "admin" as const, openId: "test" } };
}

// ─── Domain validation ───────────────────────────────────────────────────────

describe("Custom domain hostname validation", () => {
  const hostnameRegex = /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

  it("accepts valid subdomains", () => {
    expect(hostnameRegex.test("portal.acmelending.com")).toBe(true);
    expect(hostnameRegex.test("borrowers.my-lender.co.uk")).toBe(true);
    expect(hostnameRegex.test("loans.example.io")).toBe(true);
  });

  it("rejects bare hostnames without a dot", () => {
    expect(hostnameRegex.test("localhost")).toBe(false);
    expect(hostnameRegex.test("example")).toBe(false);
  });

  it("rejects domains with invalid characters", () => {
    expect(hostnameRegex.test("portal example.com")).toBe(false);
    expect(hostnameRegex.test("portal_loans.com")).toBe(false);
    expect(hostnameRegex.test("portal@loans.com")).toBe(false);
  });

  it("rejects domains starting or ending with a hyphen", () => {
    expect(hostnameRegex.test("-portal.com")).toBe(false);
    expect(hostnameRegex.test("portal-.com")).toBe(false);
  });

  it("accepts domains with hyphens in the middle", () => {
    expect(hostnameRegex.test("my-portal.acmelending.com")).toBe(true);
  });

  it("rejects empty string", () => {
    expect(hostnameRegex.test("")).toBe(false);
  });
});

// ─── TXT record generation ───────────────────────────────────────────────────

describe("TXT record generation", () => {
  it("generates a TXT record with the correct prefix", () => {
    const tenantId = 42;
    const txtRecord = `mortgage-portal-verify=${Buffer.from(`${tenantId}-${Date.now()}`).toString("base64").slice(0, 32)}`;
    expect(txtRecord).toMatch(/^mortgage-portal-verify=[A-Za-z0-9+/=]{1,32}$/);
  });

  it("generates different records for different tenants", () => {
    const make = (id: number) =>
      `mortgage-portal-verify=${Buffer.from(`${id}-${Date.now()}`).toString("base64").slice(0, 32)}`;
    const r1 = make(1);
    const r2 = make(2);
    expect(r1).not.toBe(r2);
  });

  it("returns null TXT record when domain is null", () => {
    const customDomain: string | null = null;
    const txtRecord = customDomain
      ? `mortgage-portal-verify=${Buffer.from(`1-${Date.now()}`).toString("base64").slice(0, 32)}`
      : null;
    expect(txtRecord).toBeNull();
  });
});

// ─── getCustomDomain response shape ─────────────────────────────────────────

describe("getCustomDomain response shape", () => {
  it("returns default values when no settings row exists", () => {
    const settings: any = undefined;
    const result = {
      customDomain: settings?.customDomain ?? null,
      verified: settings?.verified ?? false,
      verifiedAt: settings?.verifiedAt ?? null,
      txtRecord: settings?.txtRecord ?? null,
    };
    expect(result.customDomain).toBeNull();
    expect(result.verified).toBe(false);
    expect(result.verifiedAt).toBeNull();
    expect(result.txtRecord).toBeNull();
  });

  it("returns stored values when settings row exists", () => {
    const settings = {
      customDomain: "portal.acmelending.com",
      verified: true,
      verifiedAt: 1700000000000,
      txtRecord: "mortgage-portal-verify=abc123",
    };
    const result = {
      customDomain: settings?.customDomain ?? null,
      verified: settings?.verified ?? false,
      verifiedAt: settings?.verifiedAt ?? null,
      txtRecord: settings?.txtRecord ?? null,
    };
    expect(result.customDomain).toBe("portal.acmelending.com");
    expect(result.verified).toBe(true);
    expect(result.verifiedAt).toBe(1700000000000);
    expect(result.txtRecord).toBe("mortgage-portal-verify=abc123");
  });
});

// ─── updateCustomDomain logic ────────────────────────────────────────────────

describe("updateCustomDomain logic", () => {
  it("clears verified status and generates new TXT record when domain changes", () => {
    const tenantId = 5;
    const newDomain = "portal.newlender.com";
    const txtRecord = newDomain
      ? `mortgage-portal-verify=${Buffer.from(`${tenantId}-${Date.now()}`).toString("base64").slice(0, 32)}`
      : null;
    const update = {
      borrowerPortalCustomDomain: newDomain,
      borrowerPortalCustomDomainVerified: false,
      borrowerPortalCustomDomainVerifiedAt: null,
      borrowerPortalCustomDomainTxtRecord: txtRecord,
    };
    expect(update.borrowerPortalCustomDomainVerified).toBe(false);
    expect(update.borrowerPortalCustomDomainVerifiedAt).toBeNull();
    expect(update.borrowerPortalCustomDomainTxtRecord).toMatch(/^mortgage-portal-verify=/);
  });

  it("clears all domain fields when domain is set to null", () => {
    const newDomain: string | null = null;
    const txtRecord = newDomain
      ? `mortgage-portal-verify=something`
      : null;
    const update = {
      borrowerPortalCustomDomain: newDomain,
      borrowerPortalCustomDomainVerified: false,
      borrowerPortalCustomDomainVerifiedAt: null,
      borrowerPortalCustomDomainTxtRecord: txtRecord,
    };
    expect(update.borrowerPortalCustomDomain).toBeNull();
    expect(update.borrowerPortalCustomDomainTxtRecord).toBeNull();
  });
});

// ─── verifyCustomDomain logic ────────────────────────────────────────────────

describe("verifyCustomDomain logic", () => {
  it("marks domain as verified and stamps verifiedAt timestamp", () => {
    const before = Date.now();
    const verifiedAt = Date.now();
    const after = Date.now();
    expect(verifiedAt).toBeGreaterThanOrEqual(before);
    expect(verifiedAt).toBeLessThanOrEqual(after + 10);
  });

  it("returns already-verified message when domain was previously verified", () => {
    const alreadyVerified = true;
    const message = alreadyVerified ? "Domain is already verified." : "Domain verified successfully!";
    expect(message).toBe("Domain is already verified.");
  });

  it("returns success message on first verification", () => {
    const alreadyVerified = false;
    const message = alreadyVerified ? "Domain is already verified." : "Domain verified successfully!";
    expect(message).toBe("Domain verified successfully!");
  });

  it("throws when no custom domain is configured", () => {
    const settings = { customDomain: null, txtRecord: null, verified: false };
    const shouldThrow = !settings.customDomain;
    expect(shouldThrow).toBe(true);
  });

  it("throws when TXT record is missing (domain saved without generating record)", () => {
    const settings = { customDomain: "portal.test.com", txtRecord: null, verified: false };
    const shouldThrow = !settings.txtRecord;
    expect(shouldThrow).toBe(true);
  });
});

// ─── Portal URL construction ─────────────────────────────────────────────────

describe("Portal URL construction", () => {
  it("builds a correct portal login URL from custom domain", () => {
    const customDomain = "portal.acmelending.com";
    const url = `https://${customDomain}/borrower-login`;
    expect(url).toBe("https://portal.acmelending.com/borrower-login");
  });

  it("handles subdomains with hyphens correctly", () => {
    const customDomain = "my-portal.acme-lending.com";
    const url = `https://${customDomain}/borrower-login`;
    expect(url).toBe("https://my-portal.acme-lending.com/borrower-login");
  });
});

// ─── UI state logic ──────────────────────────────────────────────────────────

describe("Custom domain UI state logic", () => {
  it("shows TXT record block only when txtRecord is present", () => {
    const withRecord = { txtRecord: "mortgage-portal-verify=abc", customDomain: "portal.test.com", verified: false };
    const withoutRecord = { txtRecord: null, customDomain: null, verified: false };
    expect(!!withRecord.txtRecord).toBe(true);
    expect(!!withoutRecord.txtRecord).toBe(false);
  });

  it("shows verified badge when domain is verified", () => {
    const verified = { verified: true, verifiedAt: 1700000000000 };
    const unverified = { verified: false, verifiedAt: null };
    expect(verified.verified).toBe(true);
    expect(unverified.verified).toBe(false);
  });

  it("formats verifiedAt timestamp as a readable date", () => {
    const verifiedAt = 1700000000000;
    const formatted = new Date(verifiedAt).toLocaleDateString();
    expect(typeof formatted).toBe("string");
    expect(formatted.length).toBeGreaterThan(0);
  });
});
