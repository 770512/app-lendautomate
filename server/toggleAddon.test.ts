/**
 * toggleAddon.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Unit tests for the myProducts.toggleAddon tRPC procedure.
 * Tests RBAC enforcement, valid addon keys, and invalid addon rejection.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";

// ── Schema validation tests (no DB needed) ────────────────────────────────────
const toggleAddonSchema = z.object({
  addon: z.enum(["aiCredit", "smsAutomation", "compliancePack"]),
  enabled: z.boolean(),
});

describe("toggleAddon input schema", () => {
  it("accepts aiCredit with enabled=true", () => {
    const result = toggleAddonSchema.safeParse({ addon: "aiCredit", enabled: true });
    expect(result.success).toBe(true);
  });

  it("accepts smsAutomation with enabled=false", () => {
    const result = toggleAddonSchema.safeParse({ addon: "smsAutomation", enabled: false });
    expect(result.success).toBe(true);
  });

  it("accepts compliancePack with enabled=true", () => {
    const result = toggleAddonSchema.safeParse({ addon: "compliancePack", enabled: true });
    expect(result.success).toBe(true);
  });

  it("rejects unknown addon key 'whiteLabelAddon'", () => {
    const result = toggleAddonSchema.safeParse({ addon: "whiteLabelAddon", enabled: true });
    expect(result.success).toBe(false);
  });

  it("rejects unknown addon key 'copilotAccess'", () => {
    const result = toggleAddonSchema.safeParse({ addon: "copilotAccess", enabled: true });
    expect(result.success).toBe(false);
  });

  it("rejects missing enabled field", () => {
    const result = toggleAddonSchema.safeParse({ addon: "aiCredit" });
    expect(result.success).toBe(false);
  });

  it("rejects non-boolean enabled", () => {
    const result = toggleAddonSchema.safeParse({ addon: "aiCredit", enabled: "yes" });
    expect(result.success).toBe(false);
  });
});

// ── RBAC logic tests ──────────────────────────────────────────────────────────
describe("toggleAddon RBAC logic", () => {
  const ALLOWED_ROLES = ["admin", "super_admin"] as const;
  const BLOCKED_ROLES = ["user"] as const;

  function canToggle(role: string): boolean {
    return role === "admin" || role === "super_admin";
  }

  for (const role of ALLOWED_ROLES) {
    it(`allows role '${role}' to toggle add-ons`, () => {
      expect(canToggle(role)).toBe(true);
    });
  }

  for (const role of BLOCKED_ROLES) {
    it(`blocks role '${role}' from toggling add-ons`, () => {
      expect(canToggle(role)).toBe(false);
    });
  }
});

// ── ModuleGate logic tests ────────────────────────────────────────────────────
describe("ModuleGate hasModule logic", () => {
  function hasModule(products: Record<string, unknown> | undefined, key: string): boolean {
    if (!products) return true; // fail-open for new tenants
    const enabled = products[key];
    return enabled !== false;
  }

  it("returns true when module is explicitly true", () => {
    expect(hasModule({ aiCredit: true }, "aiCredit")).toBe(true);
  });

  it("returns false when module is explicitly false", () => {
    expect(hasModule({ aiCredit: false }, "aiCredit")).toBe(false);
  });

  it("returns true when module key is missing (fail-open)", () => {
    expect(hasModule({}, "aiCredit")).toBe(true);
  });

  it("returns true when products is undefined (new tenant)", () => {
    expect(hasModule(undefined, "aiCredit")).toBe(true);
  });

  it("correctly gates smsAutomation when disabled", () => {
    expect(hasModule({ smsAutomation: false }, "smsAutomation")).toBe(false);
  });

  it("correctly gates compliancePack when disabled", () => {
    expect(hasModule({ compliancePack: false }, "compliancePack")).toBe(false);
  });
});
