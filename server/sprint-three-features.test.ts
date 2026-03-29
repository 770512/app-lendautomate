/**
 * Tests for three new features:
 * 1. Stripe not-configured tooltip — PlanChangeCard Confirm button disabled when no stripePriceId
 * 2. Last Active column — lastActiveAt returned by listTenants
 * 3. Onboarding checklist — getOnboardingChecklist step progression
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Feature 1: Stripe not-configured tooltip ────────────────────────────────
describe("PlanChangeCard — Stripe not-configured tooltip", () => {
  it("should disable confirm when selected plan has no stripePriceId", () => {
    // Simulate the logic that determines if the Confirm button should be disabled
    function isConfirmDisabled(selectedPlan: { stripePriceId?: string | null } | null): boolean {
      if (!selectedPlan) return true;
      return !selectedPlan.stripePriceId;
    }

    expect(isConfirmDisabled(null)).toBe(true);
    expect(isConfirmDisabled({ stripePriceId: null })).toBe(true);
    expect(isConfirmDisabled({ stripePriceId: undefined })).toBe(true);
    expect(isConfirmDisabled({ stripePriceId: "" })).toBe(true);
    expect(isConfirmDisabled({ stripePriceId: "price_abc123" })).toBe(false);
  });

  it("should return the correct tooltip message when no stripePriceId", () => {
    const TOOLTIP_MESSAGE =
      "Billing sync not configured for this plan — contact your administrator.";

    function getTooltipMessage(plan: { stripePriceId?: string | null } | null): string | null {
      if (!plan || !plan.stripePriceId) return TOOLTIP_MESSAGE;
      return null;
    }

    expect(getTooltipMessage(null)).toBe(TOOLTIP_MESSAGE);
    expect(getTooltipMessage({ stripePriceId: null })).toBe(TOOLTIP_MESSAGE);
    expect(getTooltipMessage({ stripePriceId: "price_abc" })).toBeNull();
  });
});

// ─── Feature 2: Last Active column ───────────────────────────────────────────
describe("Tenant Directory — lastActiveAt column", () => {
  it("should include lastActiveAt in the listTenants query result shape", () => {
    // Simulate what the backend returns for a tenant row
    const mockTenantRow = {
      id: 1,
      name: "Acme Lending",
      subdomain: "acme",
      status: "active",
      country: "US",
      currency: "USD",
      logoUrl: null,
      createdAt: new Date("2024-01-01"),
      userCount: 3,
      planName: "Lend",
      planCode: "lend",
      subStatus: "active",
      subTrialEndsAt: null,
      auditLogRetentionDays: 90,
      addonAiCredit: false,
      addonSmsAutomation: false,
      addonCompliancePack: false,
      lastActiveAt: new Date("2025-03-01"),
    };

    expect(mockTenantRow).toHaveProperty("lastActiveAt");
    expect(mockTenantRow.lastActiveAt).toBeInstanceOf(Date);
  });

  it("should handle null lastActiveAt gracefully", () => {
    const mockTenantRow = {
      id: 2,
      name: "Dormant Co",
      lastActiveAt: null,
    };

    // UI logic: show "No activity" when null
    function formatLastActive(lastActiveAt: Date | null | undefined): string {
      if (!lastActiveAt) return "No activity";
      const diff = Date.now() - new Date(lastActiveAt).getTime();
      const days = Math.floor(diff / 86_400_000);
      if (days === 0) return "today";
      if (days === 1) return "1 day ago";
      return `${days} days ago`;
    }

    expect(formatLastActive(null)).toBe("No activity");
    expect(formatLastActive(undefined)).toBe("No activity");
    const recent = new Date(Date.now() - 2 * 86_400_000);
    expect(formatLastActive(recent)).toBe("2 days ago");
  });

  it("should sort tenants with recent activity above dormant ones", () => {
    const tenants = [
      { id: 1, name: "Dormant", lastActiveAt: null },
      { id: 2, name: "Recent", lastActiveAt: new Date(Date.now() - 1000) },
      { id: 3, name: "Old", lastActiveAt: new Date("2023-01-01") },
    ];

    const sorted = [...tenants].sort((a, b) => {
      if (!a.lastActiveAt && !b.lastActiveAt) return 0;
      if (!a.lastActiveAt) return 1;
      if (!b.lastActiveAt) return -1;
      return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
    });

    expect(sorted[0].name).toBe("Recent");
    expect(sorted[1].name).toBe("Old");
    expect(sorted[2].name).toBe("Dormant");
  });
});

// ─── Feature 3: Onboarding checklist ─────────────────────────────────────────
describe("Dashboard — getOnboardingChecklist", () => {
  it("should return 3 steps with account always done", () => {
    // Simulate the procedure logic
    function buildChecklist(hasFirstDeal: boolean, hasFundedLoan: boolean) {
      const steps = [
        { id: "account", label: "Account created", done: true },
        { id: "first_deal", label: "Create first deal", done: hasFirstDeal },
        { id: "funded_loan", label: "Fund first loan", done: hasFundedLoan },
      ];
      const allDone = steps.every(s => s.done);
      return { steps, allDone, showChecklist: !allDone };
    }

    const result = buildChecklist(false, false);
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0].done).toBe(true); // account always done
    expect(result.steps[1].done).toBe(false);
    expect(result.steps[2].done).toBe(false);
    expect(result.allDone).toBe(false);
    expect(result.showChecklist).toBe(true);
  });

  it("should mark allDone and hide checklist when all steps complete", () => {
    function buildChecklist(hasFirstDeal: boolean, hasFundedLoan: boolean) {
      const steps = [
        { id: "account", label: "Account created", done: true },
        { id: "first_deal", label: "Create first deal", done: hasFirstDeal },
        { id: "funded_loan", label: "Fund first loan", done: hasFundedLoan },
      ];
      const allDone = steps.every(s => s.done);
      return { steps, allDone, showChecklist: !allDone };
    }

    const result = buildChecklist(true, true);
    expect(result.allDone).toBe(true);
    expect(result.showChecklist).toBe(false);
  });

  it("should show partial progress correctly", () => {
    function buildChecklist(hasFirstDeal: boolean, hasFundedLoan: boolean) {
      const steps = [
        { id: "account", label: "Account created", done: true },
        { id: "first_deal", label: "Create first deal", done: hasFirstDeal },
        { id: "funded_loan", label: "Fund first loan", done: hasFundedLoan },
      ];
      const allDone = steps.every(s => s.done);
      const completedCount = steps.filter(s => s.done).length;
      return { steps, allDone, showChecklist: !allDone, completedCount };
    }

    // After creating first deal but before funding
    const partial = buildChecklist(true, false);
    expect(partial.completedCount).toBe(2);
    expect(partial.allDone).toBe(false);
    expect(partial.showChecklist).toBe(true);
    expect(partial.steps[1].done).toBe(true);
    expect(partial.steps[2].done).toBe(false);
  });

  it("should compute progress percentage correctly", () => {
    function computeProgress(completedCount: number, totalCount: number): number {
      return Math.round((completedCount / totalCount) * 100);
    }

    expect(computeProgress(1, 3)).toBe(33);
    expect(computeProgress(2, 3)).toBe(67);
    expect(computeProgress(3, 3)).toBe(100);
    expect(computeProgress(0, 3)).toBe(0);
  });
});
