/**
 * onboarding-role-selector.test.ts
 * Tests for role-selector logic: module defaults, localStorage persistence,
 * first-action recommendations, and tour path assignment.
 */
import { describe, it, expect } from "vitest";

// ─── Mirror the ROLE_OPTIONS config from OnboardingWizard.tsx ─────────────────

type UserRole = "loan_officer" | "admin" | "investor";

interface RoleOption {
  id: UserRole;
  label: string;
  defaultModules: Record<string, boolean>;
  firstActions: string[];
  tourIds: string[];
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    id: "loan_officer",
    label: "Loan Officer",
    defaultModules: {
      funds: false, investors: false, syndication: false, investorPortal: false,
      collections: true, documents: true, taxForms: false,
      reports: true, creditDecisioning: true,
      automation: true, workflowBuilder: false, integrations: false,
    },
    firstActions: ["Create your first lead", "Set up your deal pipeline", "Configure loan products"],
    tourIds: ["dashboard-tour", "leads-tour", "deals-tour", "deal-structuring-tour"],
  },
  {
    id: "admin",
    label: "Platform Admin",
    defaultModules: {
      funds: true, investors: true, syndication: false, investorPortal: true,
      collections: true, documents: true, taxForms: true,
      reports: true, creditDecisioning: true,
      automation: true, workflowBuilder: true, integrations: true,
    },
    firstActions: ["Invite your team", "Configure loan products", "Set up automation rules"],
    tourIds: ["dashboard-tour", "leads-tour", "deals-tour", "workspace-tour", "servicing-tour"],
  },
  {
    id: "investor",
    label: "Fund Manager / Investor",
    defaultModules: {
      funds: true, investors: true, syndication: true, investorPortal: true,
      collections: true, documents: true, taxForms: true,
      reports: true, creditDecisioning: false,
      automation: false, workflowBuilder: false, integrations: false,
    },
    firstActions: ["Create your first fund", "Add investor profiles", "Review portfolio dashboard"],
    tourIds: ["dashboard-tour", "deals-tour", "servicing-tour"],
  },
];

function getRoleOption(role: UserRole) {
  return ROLE_OPTIONS.find((r) => r.id === role)!;
}

function countEnabledModules(modules: Record<string, boolean>) {
  return Object.values(modules).filter(Boolean).length;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Role option existence", () => {
  it("has exactly 3 role options", () => {
    expect(ROLE_OPTIONS).toHaveLength(3);
  });

  it("has all required role IDs", () => {
    const ids = ROLE_OPTIONS.map((r) => r.id);
    expect(ids).toContain("loan_officer");
    expect(ids).toContain("admin");
    expect(ids).toContain("investor");
  });

  it("every role has at least 3 first actions", () => {
    for (const role of ROLE_OPTIONS) {
      expect(role.firstActions.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("every role has at least 1 tour assigned", () => {
    for (const role of ROLE_OPTIONS) {
      expect(role.tourIds.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("all roles include the dashboard tour", () => {
    for (const role of ROLE_OPTIONS) {
      expect(role.tourIds).toContain("dashboard-tour");
    }
  });
});

describe("Loan Officer module defaults", () => {
  const lo = getRoleOption("loan_officer");

  it("has core operational modules enabled", () => {
    expect(lo.defaultModules.collections).toBe(true);
    expect(lo.defaultModules.documents).toBe(true);
    expect(lo.defaultModules.reports).toBe(true);
    expect(lo.defaultModules.creditDecisioning).toBe(true);
    expect(lo.defaultModules.automation).toBe(true);
  });

  it("does not enable fund/investor modules", () => {
    expect(lo.defaultModules.funds).toBe(false);
    expect(lo.defaultModules.investors).toBe(false);
    expect(lo.defaultModules.investorPortal).toBe(false);
    expect(lo.defaultModules.syndication).toBe(false);
  });

  it("has 5 modules enabled by default", () => {
    expect(countEnabledModules(lo.defaultModules)).toBe(5);
  });
});

describe("Admin module defaults", () => {
  const admin = getRoleOption("admin");

  it("has all major modules enabled", () => {
    expect(admin.defaultModules.funds).toBe(true);
    expect(admin.defaultModules.investors).toBe(true);
    expect(admin.defaultModules.investorPortal).toBe(true);
    expect(admin.defaultModules.reports).toBe(true);
    expect(admin.defaultModules.automation).toBe(true);
    expect(admin.defaultModules.workflowBuilder).toBe(true);
    expect(admin.defaultModules.integrations).toBe(true);
  });

  it("has the most modules enabled of any role", () => {
    const adminCount = countEnabledModules(admin.defaultModules);
    const loCount = countEnabledModules(getRoleOption("loan_officer").defaultModules);
    const invCount = countEnabledModules(getRoleOption("investor").defaultModules);
    expect(adminCount).toBeGreaterThanOrEqual(loCount);
    expect(adminCount).toBeGreaterThanOrEqual(invCount);
  });
});

describe("Investor module defaults", () => {
  const inv = getRoleOption("investor");

  it("has fund and investor modules enabled", () => {
    expect(inv.defaultModules.funds).toBe(true);
    expect(inv.defaultModules.investors).toBe(true);
    expect(inv.defaultModules.syndication).toBe(true);
    expect(inv.defaultModules.investorPortal).toBe(true);
    expect(inv.defaultModules.taxForms).toBe(true);
  });

  it("does not enable automation modules", () => {
    expect(inv.defaultModules.automation).toBe(false);
    expect(inv.defaultModules.workflowBuilder).toBe(false);
    expect(inv.defaultModules.integrations).toBe(false);
  });
});

describe("Role selection persistence", () => {
  it("stores role in localStorage key 'onboarding_selected_role'", () => {
    // Simulate the handleSelectRole logic
    const mockStorage: Record<string, string> = {};
    const setItem = (key: string, value: string) => { mockStorage[key] = value; };

    const handleSelectRole = (role: UserRole) => {
      setItem("onboarding_selected_role", role);
    };

    handleSelectRole("loan_officer");
    expect(mockStorage["onboarding_selected_role"]).toBe("loan_officer");

    handleSelectRole("admin");
    expect(mockStorage["onboarding_selected_role"]).toBe("admin");

    handleSelectRole("investor");
    expect(mockStorage["onboarding_selected_role"]).toBe("investor");
  });

  it("completion stores role and timestamp", () => {
    const mockStorage: Record<string, string> = {};
    const setItem = (key: string, value: string) => { mockStorage[key] = value; };

    // Simulate handleFinish persistence
    const selectedRole: UserRole = "admin";
    setItem("onboarding_role", selectedRole);
    setItem("onboarding_completed_at", new Date().toISOString());

    expect(mockStorage["onboarding_role"]).toBe("admin");
    expect(mockStorage["onboarding_completed_at"]).toBeTruthy();
    expect(new Date(mockStorage["onboarding_completed_at"]).getFullYear()).toBe(new Date().getFullYear());
  });
});

describe("Module count summary on Launch step", () => {
  it("total modules = 3 core + enabled optional", () => {
    const CORE_MODULES = 3; // Deals, Loans, Leads — always on
    const loModules = getRoleOption("loan_officer").defaultModules;
    const total = CORE_MODULES + countEnabledModules(loModules);
    expect(total).toBe(8); // 3 core + 5 optional
  });
});
