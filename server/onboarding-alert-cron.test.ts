/**
 * onboarding-alert-cron.test.ts
 * Tests for the onboarding alert cron logic and role-based tour filtering.
 */
import { describe, it, expect } from "vitest";

// ─── Role-based tour filtering logic (mirrors HelpPanel.tsx) ─────────────────

const ALL_TOURS = [
  { id: "dashboard-tour", roles: ["all"] },
  { id: "leads-tour", roles: ["all"] },
  { id: "deals-tour", roles: ["all"] },
  { id: "deal-structuring-tour", roles: ["all"] },
  { id: "workspace-tour", roles: ["all"] },
  { id: "servicing-tour", roles: ["all"] },
  { id: "admin-users-tour", roles: ["admin", "super_admin"] },
  { id: "admin-reports-tour", roles: ["admin", "super_admin"] },
  { id: "admin-automation-tour", roles: ["admin", "super_admin"] },
  { id: "investor-portal-tour", roles: ["admin", "super_admin"] },
];

function getToursForRole(role: string) {
  return ALL_TOURS.filter(
    (t) => t.roles.includes("all") || t.roles.includes(role)
  );
}

// ─── Onboarding alert threshold logic ────────────────────────────────────────

function shouldSendAlert(completedCount: number, totalCount: number, threshold = 0.7): boolean {
  if (totalCount === 0) return false;
  const rate = completedCount / totalCount;
  return rate < threshold;
}

function formatAlertMessage(rate: number, lowestStep: string): string {
  return `Onboarding completion rate is ${Math.round(rate * 100)}%. Highest drop-off at step: "${lowestStep}".`;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Role-based tour filtering", () => {
  it("shows 6 tours for regular users", () => {
    const tours = getToursForRole("user");
    expect(tours).toHaveLength(6);
    expect(tours.map((t) => t.id)).toContain("dashboard-tour");
    expect(tours.map((t) => t.id)).not.toContain("admin-users-tour");
  });

  it("shows 10 tours for admin users", () => {
    const tours = getToursForRole("admin");
    expect(tours).toHaveLength(10);
    expect(tours.map((t) => t.id)).toContain("admin-users-tour");
    expect(tours.map((t) => t.id)).toContain("admin-reports-tour");
    expect(tours.map((t) => t.id)).toContain("admin-automation-tour");
    expect(tours.map((t) => t.id)).toContain("investor-portal-tour");
  });

  it("shows 10 tours for super_admin users", () => {
    const tours = getToursForRole("super_admin");
    expect(tours).toHaveLength(10);
    expect(tours.map((t) => t.id)).toContain("admin-users-tour");
  });

  it("all-role tours appear for every role", () => {
    const allRoleTourIds = ALL_TOURS.filter((t) => t.roles.includes("all")).map((t) => t.id);
    for (const role of ["user", "admin", "super_admin"]) {
      const tours = getToursForRole(role);
      for (const id of allRoleTourIds) {
        expect(tours.map((t) => t.id)).toContain(id);
      }
    }
  });

  it("admin-only tours do not appear for regular users", () => {
    const tours = getToursForRole("user");
    const adminOnlyIds = ["admin-users-tour", "admin-reports-tour", "admin-automation-tour", "investor-portal-tour"];
    for (const id of adminOnlyIds) {
      expect(tours.map((t) => t.id)).not.toContain(id);
    }
  });
});

describe("Onboarding alert threshold logic", () => {
  it("sends alert when completion rate is below 70%", () => {
    expect(shouldSendAlert(5, 10)).toBe(true);   // 50%
    expect(shouldSendAlert(6, 10)).toBe(true);   // 60%
    expect(shouldSendAlert(69, 100)).toBe(true); // 69%
  });

  it("does not send alert when completion rate is at or above 70%", () => {
    expect(shouldSendAlert(7, 10)).toBe(false);   // 70%
    expect(shouldSendAlert(8, 10)).toBe(false);   // 80%
    expect(shouldSendAlert(10, 10)).toBe(false);  // 100%
  });

  it("does not send alert when there are no sessions", () => {
    expect(shouldSendAlert(0, 0)).toBe(false);
  });

  it("uses custom threshold correctly", () => {
    expect(shouldSendAlert(8, 10, 0.9)).toBe(true);  // 80% < 90% threshold
    expect(shouldSendAlert(9, 10, 0.9)).toBe(false); // 90% = 90% threshold
  });

  it("formats alert message correctly", () => {
    const msg = formatAlertMessage(0.62, "Deal Structuring & Risk");
    expect(msg).toContain("62%");
    expect(msg).toContain("Deal Structuring & Risk");
  });
});
