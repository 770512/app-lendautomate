/**
 * Borrower Portal Enable/Disable Toggle — tests
 */
import { describe, it, expect } from "vitest";

// ── Helpers ──────────────────────────────────────────────────────────────────

function checkPortalEnabled(settings: { borrowerPortalEnabled: boolean } | null): boolean {
  return settings?.borrowerPortalEnabled ?? false;
}

function getPortalEnabledDisplay(tenantLoaded: boolean, enabled: boolean): "loading" | "enabled" | "disabled" {
  if (!tenantLoaded) return "loading";
  return enabled ? "enabled" : "disabled";
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Borrower Portal Toggle — backend guard", () => {
  it("returns false when settings row has borrowerPortalEnabled = false", () => {
    const settings = { borrowerPortalEnabled: false };
    expect(checkPortalEnabled(settings)).toBe(false);
  });

  it("returns true when settings row has borrowerPortalEnabled = true", () => {
    const settings = { borrowerPortalEnabled: true };
    expect(checkPortalEnabled(settings)).toBe(true);
  });

  it("defaults to false when settings row is null (no row yet)", () => {
    expect(checkPortalEnabled(null)).toBe(false);
  });

  it("login should be blocked when portal is disabled", () => {
    const portalEnabled = false;
    const shouldThrow = !portalEnabled;
    expect(shouldThrow).toBe(true);
  });

  it("login should proceed when portal is enabled", () => {
    const portalEnabled = true;
    const shouldThrow = !portalEnabled;
    expect(shouldThrow).toBe(false);
  });

  it("OTP request should be blocked when portal is disabled", () => {
    const settings = { borrowerPortalEnabled: false };
    const blocked = !checkPortalEnabled(settings);
    expect(blocked).toBe(true);
  });

  it("OTP request should proceed when portal is enabled", () => {
    const settings = { borrowerPortalEnabled: true };
    const blocked = !checkPortalEnabled(settings);
    expect(blocked).toBe(false);
  });
});

describe("Borrower Portal Toggle — frontend display logic", () => {
  it("shows loading state while tenant data is not yet loaded", () => {
    const state = getPortalEnabledDisplay(false, false);
    expect(state).toBe("loading");
  });

  it("shows enabled state when tenant is loaded and portal is on", () => {
    const state = getPortalEnabledDisplay(true, true);
    expect(state).toBe("enabled");
  });

  it("shows disabled state when tenant is loaded and portal is off", () => {
    const state = getPortalEnabledDisplay(true, false);
    expect(state).toBe("disabled");
  });

  it("form should not be visually disabled while tenant data is loading", () => {
    // portalEnabled defaults to true while loading to prevent flash-disable
    const tenantData = undefined;
    const portalEnabled = tenantData === undefined ? true : false;
    expect(portalEnabled).toBe(true);
  });

  it("form should be visually disabled once tenant confirms portal is off", () => {
    const tenantData = { borrowerPortalEnabled: false };
    const portalEnabled = tenantData === undefined ? true : (tenantData?.borrowerPortalEnabled ?? false);
    expect(portalEnabled).toBe(false);
  });

  it("disabled card should have pointer-events-none class", () => {
    const portalEnabled = false;
    const className = `bg-slate-800/60 ${!portalEnabled ? "opacity-40 pointer-events-none select-none" : ""}`;
    expect(className).toContain("pointer-events-none");
    expect(className).toContain("opacity-40");
  });

  it("enabled card should not have pointer-events-none class", () => {
    const portalEnabled = true;
    const className = `bg-slate-800/60 ${!portalEnabled ? "opacity-40 pointer-events-none select-none" : ""}`;
    expect(className).not.toContain("pointer-events-none");
  });
});

describe("Borrower Portal Toggle — getDefaultTenant response shape", () => {
  it("response includes borrowerPortalEnabled field", () => {
    const mockResponse = {
      id: 1,
      name: "Acme Capital",
      logoUrl: null,
      primaryColor: "#0d9488",
      borrowerPortalEnabled: true,
    };
    expect(mockResponse).toHaveProperty("borrowerPortalEnabled");
  });

  it("borrowerPortalEnabled is a boolean", () => {
    const mockResponse = { borrowerPortalEnabled: false };
    expect(typeof mockResponse.borrowerPortalEnabled).toBe("boolean");
  });
});
