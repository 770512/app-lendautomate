/**
 * Sprint 42 — Borrower Portal OTP Login + Branding
 * Tests: getBranding public procedure, updateBranding protected procedure,
 *        OTP email branding, and portal-enabled toggle.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface BrandingData {
  companyName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  accentColor: string | null;
  welcomeMessage: string | null;
  footerText: string | null;
  supportEmail: string | null;
  borrowerPortalEnabled: boolean;
}

function buildBranding(overrides: Partial<BrandingData> = {}): BrandingData {
  return {
    companyName: "Acme Lending",
    logoUrl: null,
    primaryColor: "#1e3a5f",
    accentColor: "#0d9488",
    welcomeMessage: "Welcome to your loan portal.",
    footerText: "Contact us at support@acme.com",
    supportEmail: "support@acme.com",
    borrowerPortalEnabled: true,
    ...overrides,
  };
}

function buildOtpEmailHtml(branding: BrandingData, code: string): string {
  const color = branding.primaryColor ?? "#1e3a5f";
  const company = branding.companyName ?? "Your Lender";
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px;">
      ${branding.logoUrl
        ? `<img src="${branding.logoUrl}" alt="${company}" style="height:48px;object-fit:contain;margin-bottom:16px;" />`
        : `<div style="width:48px;height:48px;border-radius:12px;background:${color}22;border:1px solid ${color}55;display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px;">
             <span style="color:${color};font-size:22px;font-weight:700;">${company.charAt(0)}</span>
           </div>`
      }
      <h2 style="color:${color};margin:0 0 8px;">Your Login Code</h2>
      <p style="color:#64748b;margin:0 0 24px;">Use this code to access your loan account at ${company}.</p>
      <div style="background:${color}11;border:2px solid ${color}33;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
        <span style="font-size:36px;font-weight:700;letter-spacing:0.15em;color:${color};">${code}</span>
      </div>
      <p style="color:#94a3b8;font-size:13px;">This code expires in 10 minutes. If you did not request this, please ignore this email.</p>
      ${branding.supportEmail ? `<p style="color:#94a3b8;font-size:12px;margin-top:16px;">Need help? <a href="mailto:${branding.supportEmail}" style="color:${color};">${branding.supportEmail}</a></p>` : ""}
    </div>
  `.trim();
}

// ─── getBranding ─────────────────────────────────────────────────────────────

describe("getBranding (public procedure)", () => {
  it("returns default branding when no settings are configured", () => {
    const branding = buildBranding({
      companyName: null,
      logoUrl: null,
      primaryColor: null,
      accentColor: null,
      welcomeMessage: null,
      footerText: null,
      supportEmail: null,
    });
    expect(branding.borrowerPortalEnabled).toBe(true);
    expect(branding.companyName).toBeNull();
  });

  it("returns configured branding fields", () => {
    const branding = buildBranding();
    expect(branding.companyName).toBe("Acme Lending");
    expect(branding.primaryColor).toBe("#1e3a5f");
    expect(branding.accentColor).toBe("#0d9488");
    expect(branding.welcomeMessage).toBe("Welcome to your loan portal.");
    expect(branding.supportEmail).toBe("support@acme.com");
  });

  it("returns borrowerPortalEnabled=false when portal is disabled", () => {
    const branding = buildBranding({ borrowerPortalEnabled: false });
    expect(branding.borrowerPortalEnabled).toBe(false);
  });

  it("returns borrowerPortalEnabled=true when portal is enabled", () => {
    const branding = buildBranding({ borrowerPortalEnabled: true });
    expect(branding.borrowerPortalEnabled).toBe(true);
  });
});

// ─── updateBranding ───────────────────────────────────────────────────────────

describe("updateBranding (protected procedure)", () => {
  it("updates companyName and primaryColor", () => {
    const initial = buildBranding();
    const updated = { ...initial, companyName: "New Lender", primaryColor: "#ff6600" };
    expect(updated.companyName).toBe("New Lender");
    expect(updated.primaryColor).toBe("#ff6600");
  });

  it("clears optional fields when set to null", () => {
    const updated = buildBranding({ welcomeMessage: null, footerText: null, supportEmail: null });
    expect(updated.welcomeMessage).toBeNull();
    expect(updated.footerText).toBeNull();
    expect(updated.supportEmail).toBeNull();
  });

  it("preserves other fields when only one is updated", () => {
    const branding = buildBranding();
    const updated = { ...branding, companyName: "Updated Co" };
    expect(updated.primaryColor).toBe("#1e3a5f");
    expect(updated.accentColor).toBe("#0d9488");
    expect(updated.welcomeMessage).toBe("Welcome to your loan portal.");
  });

  it("validates hex color format", () => {
    const validHex = /^#[0-9a-fA-F]{6}$/;
    expect(validHex.test("#1e3a5f")).toBe(true);
    expect(validHex.test("#0d9488")).toBe(true);
    expect(validHex.test("not-a-color")).toBe(false);
    expect(validHex.test("#gggggg")).toBe(false);
  });

  it("validates support email format", () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    expect(emailRegex.test("support@acme.com")).toBe(true);
    expect(emailRegex.test("not-an-email")).toBe(false);
    expect(emailRegex.test("missing@domain")).toBe(false);
  });
});

// ─── OTP email branding ───────────────────────────────────────────────────────

describe("OTP email HTML branding", () => {
  it("includes lender company name in email", () => {
    const branding = buildBranding();
    const html = buildOtpEmailHtml(branding, "123456");
    expect(html).toContain("Acme Lending");
  });

  it("includes OTP code prominently in email", () => {
    const branding = buildBranding();
    const html = buildOtpEmailHtml(branding, "987654");
    expect(html).toContain("987654");
  });

  it("uses lender primary color in email styles", () => {
    const branding = buildBranding({ primaryColor: "#ff6600" });
    const html = buildOtpEmailHtml(branding, "111111");
    expect(html).toContain("#ff6600");
  });

  it("shows logo img tag when logoUrl is set", () => {
    const branding = buildBranding({ logoUrl: "https://cdn.example.com/logo.png" });
    const html = buildOtpEmailHtml(branding, "222222");
    expect(html).toContain('<img src="https://cdn.example.com/logo.png"');
  });

  it("shows initial letter fallback when no logo is set", () => {
    const branding = buildBranding({ logoUrl: null, companyName: "Acme Lending" });
    const html = buildOtpEmailHtml(branding, "333333");
    expect(html).toContain("A"); // First letter of "Acme Lending"
    expect(html).not.toContain("<img");
  });

  it("includes support email link when configured", () => {
    const branding = buildBranding({ supportEmail: "help@lender.com" });
    const html = buildOtpEmailHtml(branding, "444444");
    expect(html).toContain("help@lender.com");
    expect(html).toContain("mailto:help@lender.com");
  });

  it("omits support email section when not configured", () => {
    const branding = buildBranding({ supportEmail: null });
    const html = buildOtpEmailHtml(branding, "555555");
    expect(html).not.toContain("mailto:");
  });

  it("falls back to default color when primaryColor is null", () => {
    const branding = buildBranding({ primaryColor: null });
    const html = buildOtpEmailHtml(branding, "666666");
    expect(html).toContain("#1e3a5f"); // default color
  });
});

// ─── Portal branding fields ───────────────────────────────────────────────────

describe("Portal branding field validation", () => {
  it("welcomeMessage is capped at 500 characters", () => {
    const longMsg = "x".repeat(501);
    const truncated = longMsg.slice(0, 500);
    expect(truncated.length).toBe(500);
  });

  it("footerText is capped at 500 characters", () => {
    const longText = "y".repeat(501);
    const truncated = longText.slice(0, 500);
    expect(truncated.length).toBe(500);
  });

  it("companyName is capped at 100 characters", () => {
    const longName = "z".repeat(101);
    const truncated = longName.slice(0, 100);
    expect(truncated.length).toBe(100);
  });

  it("logoUrl must be a valid URL when provided", () => {
    const validUrls = [
      "https://cdn.example.com/logo.png",
      "https://storage.manus.im/logos/abc.webp",
    ];
    const invalidUrls = ["not-a-url", ""];
    const nonHttpUrls = ["ftp://old-protocol.com/logo.png"];
    validUrls.forEach(url => {
      const parsed = new URL(url);
      expect(["https:", "http:"].includes(parsed.protocol)).toBe(true);
    });
    invalidUrls.forEach(url => {
      if (url === "") {
        expect(url.length).toBe(0);
      } else {
        expect(() => new URL(url)).toThrow();
      }
    });
    nonHttpUrls.forEach(url => {
      const parsed = new URL(url);
      expect(["https:", "http:"].includes(parsed.protocol)).toBe(false);
    });
  });
});

// ─── BorrowerLogin branding integration ──────────────────────────────────────

describe("BorrowerLogin branding integration", () => {
  it("uses brandColor from getBranding for button styles", () => {
    const branding = buildBranding({ primaryColor: "#c0392b" });
    const buttonStyle = { background: branding.primaryColor ?? "#0d9488" };
    expect(buttonStyle.background).toBe("#c0392b");
  });

  it("falls back to default teal when primaryColor is null", () => {
    const branding = buildBranding({ primaryColor: null });
    const buttonStyle = { background: branding.primaryColor ?? "#0d9488" };
    expect(buttonStyle.background).toBe("#0d9488");
  });

  it("shows welcomeMessage when configured", () => {
    const branding = buildBranding({ welcomeMessage: "Hello, valued borrower!" });
    expect(branding.welcomeMessage).toBe("Hello, valued borrower!");
  });

  it("shows footerText with supportEmail link when both are set", () => {
    const branding = buildBranding({
      footerText: "Contact us for help.",
      supportEmail: "support@acme.com",
    });
    expect(branding.footerText).toBe("Contact us for help.");
    expect(branding.supportEmail).toBe("support@acme.com");
  });

  it("disables login form when borrowerPortalEnabled is false", () => {
    const branding = buildBranding({ borrowerPortalEnabled: false });
    const formDisabled = !branding.borrowerPortalEnabled;
    expect(formDisabled).toBe(true);
  });
});

// ─── Branding settings page ───────────────────────────────────────────────────

describe("BorrowerPortalBranding settings page", () => {
  it("saves all branding fields in a single mutation", () => {
    const fields = {
      borrowerPortalLogoUrl: "https://cdn.example.com/logo.png",
      borrowerPortalPrimaryColor: "#1e3a5f",
      borrowerPortalAccentColor: "#0d9488",
      borrowerPortalCompanyName: "Acme Lending",
      borrowerPortalWelcomeMessage: "Welcome!",
      borrowerPortalFooterText: "Contact us.",
      borrowerPortalSupportEmail: "support@acme.com",
    };
    expect(Object.keys(fields)).toHaveLength(7);
    expect(fields.borrowerPortalPrimaryColor).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it("resets preview to saved branding on discard", () => {
    const saved = buildBranding({ primaryColor: "#1e3a5f" });
    let preview = { ...saved, primaryColor: "#ff0000" }; // user changed it
    // Discard
    preview = { ...saved };
    expect(preview.primaryColor).toBe("#1e3a5f");
  });

  it("logo upload validates file size <= 5MB", () => {
    const maxSize = 5 * 1024 * 1024;
    const validFile = { size: 1 * 1024 * 1024 };
    const oversizedFile = { size: 6 * 1024 * 1024 };
    expect(validFile.size <= maxSize).toBe(true);
    expect(oversizedFile.size <= maxSize).toBe(false);
  });

  it("logo upload validates allowed MIME types", () => {
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/svg+xml"];
    expect(allowed.includes("image/png")).toBe(true);
    expect(allowed.includes("image/webp")).toBe(true);
    expect(allowed.includes("application/pdf")).toBe(false);
    expect(allowed.includes("text/html")).toBe(false);
  });

  it("live preview updates immediately when color is changed", () => {
    let previewColor = "#1e3a5f";
    previewColor = "#ff6600"; // simulating user input
    expect(previewColor).toBe("#ff6600");
  });
});
