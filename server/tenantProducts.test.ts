import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Unit tests for tenant product configuration logic ───────────────────────

describe("tenantProducts defaults", () => {
  const ALL_MODULES = [
    "deals", "loans", "leads", "funds", "investors", "syndication",
    "collections", "documents", "reports", "automation", "workflowBuilder",
    "integrations", "taxForms", "investorPortal", "creditDecisioning",
    "userManagement", "rolesPermissions", "auditLog",
  ];

  const defaultProducts = Object.fromEntries(ALL_MODULES.map((k) => [k, true]));

  it("returns all modules enabled by default", () => {
    expect(Object.keys(defaultProducts)).toHaveLength(18);
    for (const key of ALL_MODULES) {
      expect(defaultProducts[key]).toBe(true);
    }
  });

  it("can disable a specific module", () => {
    const updated = { ...defaultProducts, syndication: false };
    expect(updated.syndication).toBe(false);
    // All other modules remain enabled
    const others = ALL_MODULES.filter((k) => k !== "syndication");
    for (const key of others) {
      expect(updated[key]).toBe(true);
    }
  });

  it("core modules are always present in the module list", () => {
    const coreModules = ["deals", "loans", "leads"];
    for (const mod of coreModules) {
      expect(ALL_MODULES).toContain(mod);
    }
  });

  it("sidebar filtering hides disabled modules", () => {
    const products: Record<string, boolean> = { ...defaultProducts, syndication: false, investorPortal: false };
    const navItems = [
      { label: "Syndication", href: "/syndication", productKey: "syndication" },
      { label: "Investor Portal", href: "/investor-portal", productKey: "investorPortal" },
      { label: "Funds", href: "/funds", productKey: "funds" },
      { label: "Dashboard", href: "/dashboard" }, // no productKey — always visible
    ];

    const visibleItems = navItems.filter((item) => {
      if (item.productKey && products[item.productKey] === false) return false;
      return true;
    });

    expect(visibleItems).toHaveLength(2); // Funds + Dashboard
    expect(visibleItems.map((i) => i.label)).toContain("Funds");
    expect(visibleItems.map((i) => i.label)).toContain("Dashboard");
    expect(visibleItems.map((i) => i.label)).not.toContain("Syndication");
    expect(visibleItems.map((i) => i.label)).not.toContain("Investor Portal");
  });

  it("sidebar shows all items when products data is not yet loaded (undefined)", () => {
    const products: Record<string, boolean> | undefined = undefined;
    const navItems = [
      { label: "Syndication", href: "/syndication", productKey: "syndication" },
      { label: "Funds", href: "/funds", productKey: "funds" },
    ];

    const visibleItems = navItems.filter((item) => {
      if (item.productKey && products && products[item.productKey] === false) return false;
      return true;
    });

    // When products is undefined, all items should be visible (graceful fallback)
    expect(visibleItems).toHaveLength(2);
  });
});
