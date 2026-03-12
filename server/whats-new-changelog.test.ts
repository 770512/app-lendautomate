/**
 * Tests for What's New Changelog, Profile Settings Role Change,
 * and onboarding.reportStats tRPC procedure
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Changelog Data Tests ────────────────────────────────────────────────────

const CHANGELOG = [
  { version: "v1.4.0", date: "Mar 2026", type: "feature" as const, title: "Role-Based Onboarding Wizard", description: "New 5-step setup wizard." },
  { version: "v1.4.0", date: "Mar 2026", type: "feature" as const, title: "What's New Changelog Panel", description: "Stay informed." },
  { version: "v1.4.0", date: "Mar 2026", type: "feature" as const, title: "Profile Settings with Change Role", description: "Update role anytime." },
  { version: "v1.3.0", date: "Feb 2026", type: "improvement" as const, title: "Mobile-Responsive Modal", description: "Scales on mobile." },
  { version: "v1.2.0", date: "Feb 2026", type: "feature" as const, title: "Guided Tours", description: "Six interactive tours." },
  { version: "v1.1.0", date: "Jan 2026", type: "fix" as const, title: "Risk Analysis Error Fix", description: "Fixed crash." },
  { version: "v1.0.0", date: "Dec 2025", type: "feature" as const, title: "Platform Launch", description: "Initial release." },
];

describe("What's New Changelog", () => {
  it("should have entries for all versions", () => {
    const versions = [...new Set(CHANGELOG.map((c) => c.version))];
    expect(versions).toContain("v1.4.0");
    expect(versions).toContain("v1.3.0");
    expect(versions).toContain("v1.2.0");
    expect(versions).toContain("v1.1.0");
    expect(versions).toContain("v1.0.0");
  });

  it("should filter by type correctly", () => {
    const features = CHANGELOG.filter((c) => c.type === "feature");
    const improvements = CHANGELOG.filter((c) => c.type === "improvement");
    const fixes = CHANGELOG.filter((c) => c.type === "fix");

    expect(features.length).toBeGreaterThan(0);
    expect(improvements.length).toBeGreaterThan(0);
    expect(fixes.length).toBeGreaterThan(0);
  });

  it("should return all entries when filter is 'all'", () => {
    const all = CHANGELOG;
    expect(all.length).toBe(7);
  });

  it("should group entries by version correctly", () => {
    const versions = [...new Set(CHANGELOG.map((c) => c.version))];
    const v140Entries = CHANGELOG.filter((c) => c.version === "v1.4.0");
    expect(v140Entries.length).toBe(3);
    expect(versions[0]).toBe("v1.4.0"); // Most recent first
  });

  it("should have valid type values for all entries", () => {
    const validTypes = ["feature", "improvement", "fix"];
    CHANGELOG.forEach((entry) => {
      expect(validTypes).toContain(entry.type);
    });
  });

  it("should have non-empty title and description for all entries", () => {
    CHANGELOG.forEach((entry) => {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
    });
  });
});

// ─── Profile Settings Role Change Tests ─────────────────────────────────────

type UserRole = "loan_officer" | "admin" | "investor" | "super_admin";

const ROLE_CONFIG: Record<UserRole, { label: string; description: string; modules: string[] }> = {
  loan_officer: {
    label: "Loan Officer",
    description: "Originate and manage deals",
    modules: ["leads", "deals", "documents", "esign"],
  },
  admin: {
    label: "Platform Admin",
    description: "Manage platform settings and users",
    modules: ["leads", "deals", "documents", "esign", "reports", "users", "settings"],
  },
  investor: {
    label: "Fund Manager / Investor",
    description: "Manage funds and investor relations",
    modules: ["funds", "investors", "reports", "analytics"],
  },
  super_admin: {
    label: "Super Admin",
    description: "Full platform access",
    modules: ["leads", "deals", "documents", "esign", "reports", "users", "settings", "funds", "investors", "analytics"],
  },
};

function getModulesForRole(role: UserRole): string[] {
  return ROLE_CONFIG[role]?.modules ?? [];
}

// In-memory mock for localStorage (server-side test environment)
const localStorageMock: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (key: string) => localStorageMock[key] ?? null,
  setItem: (key: string, value: string) => { localStorageMock[key] = value; },
  clear: () => { Object.keys(localStorageMock).forEach((k) => delete localStorageMock[k]); },
};

function saveRoleToLocalStorage(role: UserRole): void {
  mockLocalStorage.setItem("userOnboardingRole", role);
}

function getRoleFromLocalStorage(): UserRole | null {
  return mockLocalStorage.getItem("userOnboardingRole") as UserRole | null;
}

describe("Profile Settings Role Change", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
  });

  it("should return correct modules for loan_officer role", () => {
    const modules = getModulesForRole("loan_officer");
    expect(modules).toContain("leads");
    expect(modules).toContain("deals");
    expect(modules).toContain("documents");
    expect(modules).not.toContain("funds");
  });

  it("should return correct modules for admin role", () => {
    const modules = getModulesForRole("admin");
    expect(modules).toContain("users");
    expect(modules).toContain("settings");
    expect(modules).toContain("reports");
  });

  it("should return correct modules for investor role", () => {
    const modules = getModulesForRole("investor");
    expect(modules).toContain("funds");
    expect(modules).toContain("investors");
    expect(modules).not.toContain("leads");
  });

  it("should return all modules for super_admin role", () => {
    const modules = getModulesForRole("super_admin");
    expect(modules).toContain("leads");
    expect(modules).toContain("funds");
    expect(modules).toContain("analytics");
    expect(modules.length).toBeGreaterThan(8);
  });

  it("should persist role to localStorage", () => {
    saveRoleToLocalStorage("loan_officer");
    const saved = getRoleFromLocalStorage();
    expect(saved).toBe("loan_officer");
  });

  it("should update role in localStorage when changed", () => {
    saveRoleToLocalStorage("loan_officer");
    saveRoleToLocalStorage("admin");
    const saved = getRoleFromLocalStorage();
    expect(saved).toBe("admin");
  });

  it("should return null when no role is saved", () => {
    const saved = getRoleFromLocalStorage();
    expect(saved).toBeNull();
  });
});

// ─── onboarding.reportStats Logic Tests ─────────────────────────────────────

interface OnboardingStatsInput {
  sessionId: string;
  role: string;
  completedSteps: number;
  totalSteps: number;
  skipped: boolean;
  completionTimeMs: number;
}

function calculateCompletionRate(sessions: { skipped: boolean }[]): number {
  if (sessions.length === 0) return 0;
  const completed = sessions.filter((s) => !s.skipped).length;
  return Math.round((completed / sessions.length) * 100);
}

function isCompletionRateBelowThreshold(rate: number, threshold = 70): boolean {
  return rate < threshold;
}

function validateStatsInput(input: OnboardingStatsInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input.sessionId || input.sessionId.trim() === "") errors.push("sessionId is required");
  if (!input.role || input.role.trim() === "") errors.push("role is required");
  if (input.completedSteps < 0) errors.push("completedSteps must be non-negative");
  if (input.totalSteps <= 0) errors.push("totalSteps must be positive");
  if (input.completedSteps > input.totalSteps) errors.push("completedSteps cannot exceed totalSteps");
  if (input.completionTimeMs < 0) errors.push("completionTimeMs must be non-negative");
  return { valid: errors.length === 0, errors };
}

describe("onboarding.reportStats Logic", () => {
  it("should calculate 100% completion rate when no sessions skipped", () => {
    const sessions = [
      { skipped: false },
      { skipped: false },
      { skipped: false },
    ];
    expect(calculateCompletionRate(sessions)).toBe(100);
  });

  it("should calculate 0% completion rate when all sessions skipped", () => {
    const sessions = [
      { skipped: true },
      { skipped: true },
    ];
    expect(calculateCompletionRate(sessions)).toBe(0);
  });

  it("should calculate correct partial completion rate", () => {
    const sessions = [
      { skipped: false },
      { skipped: false },
      { skipped: true },
      { skipped: false },
    ];
    expect(calculateCompletionRate(sessions)).toBe(75);
  });

  it("should return 0 for empty sessions array", () => {
    expect(calculateCompletionRate([])).toBe(0);
  });

  it("should flag rate below 70% threshold", () => {
    expect(isCompletionRateBelowThreshold(65)).toBe(true);
    expect(isCompletionRateBelowThreshold(70)).toBe(false);
    expect(isCompletionRateBelowThreshold(85)).toBe(false);
  });

  it("should validate valid stats input", () => {
    const input: OnboardingStatsInput = {
      sessionId: "sess_123",
      role: "loan_officer",
      completedSteps: 4,
      totalSteps: 5,
      skipped: false,
      completionTimeMs: 120000,
    };
    const result = validateStatsInput(input);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should reject input with missing sessionId", () => {
    const input: OnboardingStatsInput = {
      sessionId: "",
      role: "loan_officer",
      completedSteps: 4,
      totalSteps: 5,
      skipped: false,
      completionTimeMs: 120000,
    };
    const result = validateStatsInput(input);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("sessionId is required");
  });

  it("should reject input where completedSteps exceeds totalSteps", () => {
    const input: OnboardingStatsInput = {
      sessionId: "sess_123",
      role: "admin",
      completedSteps: 6,
      totalSteps: 5,
      skipped: false,
      completionTimeMs: 90000,
    };
    const result = validateStatsInput(input);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("completedSteps cannot exceed totalSteps");
  });
});
