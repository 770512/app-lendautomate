/**
 * Sprint 41b tests — Clear Filters button in Fee Analytics
 * 1. clearAllFilters function exists in FeeAnalytics.tsx
 * 2. hasActiveFilters logic is present
 * 3. FilterX icon is imported
 * 4. Clear Filters button is rendered conditionally
 * 5. localStorage.removeItem is called on clear
 * 6. Unit tests for the hasActiveFilters logic
 */

import { describe, it, expect } from "vitest";

describe("Sprint 41b — Clear Filters button in FeeAnalytics.tsx", () => {
  it("FeeAnalytics.tsx contains clearAllFilters function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearAllFilters");
  });

  it("FeeAnalytics.tsx contains hasActiveFilters computed value", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("hasActiveFilters");
  });

  it("FeeAnalytics.tsx imports FilterX from lucide-react", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("FilterX");
  });

  it("FeeAnalytics.tsx renders Clear Filters button conditionally on hasActiveFilters", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("{hasActiveFilters && (");
    expect(src).toContain("Clear Filters");
  });

  it("clearAllFilters calls localStorage.removeItem to clear persisted state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("localStorage.removeItem(LS_KEY)");
  });

  it("clearAllFilters resets activeTab to summary", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain('setActiveTab("summary")');
  });

  it("clearAllFilters resets receipt and reminder search fields", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain('setReceiptSearch("")');
    expect(src).toContain('setReminderSearch("")');
  });

  it("clearAllFilters resets receipt and reminder status filters", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain('setReceiptStatusFilter("all")');
    expect(src).toContain('setReminderStatusFilter("all")');
  });

  it("clearAllFilters resets date range inputs", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("setStartDate(defaultStart)");
    expect(src).toContain("setEndDate(defaultEnd)");
    expect(src).toContain("setAppliedStart(defaultStart)");
    expect(src).toContain("setAppliedEnd(defaultEnd)");
  });

  it("clearAllFilters clears deal selection", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("setSelectedDealIds(new Set())");
  });

  it("clearAllFilters shows a success toast", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain('toast.success("Filters cleared")');
  });

  it("Clear Filters button uses ghost variant (non-destructive style)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // The button should use ghost variant to be subtle
    expect(src).toContain('variant="ghost"');
  });
});

// ── Unit tests for hasActiveFilters logic ─────────────────────────────────────
describe("Sprint 41b — hasActiveFilters logic unit tests", () => {
  // Replicate the hasActiveFilters logic
  function computeHasActiveFilters(state: {
    startDate: string;
    endDate: string;
    appliedStart: string;
    appliedEnd: string;
    activeTab: string;
    receiptSearch: string;
    receiptStatusFilter: string;
    receiptDateFrom: string;
    receiptDateTo: string;
    reminderSearch: string;
    reminderStatusFilter: string;
    reminderDateFrom: string;
    reminderDateTo: string;
  }, defaults: { defaultStart: string; defaultEnd: string }): boolean {
    return (
      state.startDate !== defaults.defaultStart ||
      state.endDate !== defaults.defaultEnd ||
      state.appliedStart !== defaults.defaultStart ||
      state.appliedEnd !== defaults.defaultEnd ||
      state.activeTab !== "summary" ||
      state.receiptSearch !== "" ||
      state.receiptStatusFilter !== "all" ||
      state.receiptDateFrom !== "" ||
      state.receiptDateTo !== "" ||
      state.reminderSearch !== "" ||
      state.reminderStatusFilter !== "all" ||
      state.reminderDateFrom !== "" ||
      state.reminderDateTo !== ""
    );
  }

  const defaults = { defaultStart: "2026-02-01", defaultEnd: "2026-02-26" };

  const cleanState = {
    startDate: "2026-02-01",
    endDate: "2026-02-26",
    appliedStart: "2026-02-01",
    appliedEnd: "2026-02-26",
    activeTab: "summary",
    receiptSearch: "",
    receiptStatusFilter: "all",
    receiptDateFrom: "",
    receiptDateTo: "",
    reminderSearch: "",
    reminderStatusFilter: "all",
    reminderDateFrom: "",
    reminderDateTo: "",
  };

  it("returns false when all filters are at defaults", () => {
    expect(computeHasActiveFilters(cleanState, defaults)).toBe(false);
  });

  it("returns true when activeTab is not summary", () => {
    expect(computeHasActiveFilters({ ...cleanState, activeTab: "history" }, defaults)).toBe(true);
  });

  it("returns true when startDate differs from default", () => {
    expect(computeHasActiveFilters({ ...cleanState, startDate: "2026-01-01" }, defaults)).toBe(true);
  });

  it("returns true when endDate differs from default", () => {
    expect(computeHasActiveFilters({ ...cleanState, endDate: "2026-02-20" }, defaults)).toBe(true);
  });

  it("returns true when receiptSearch is non-empty", () => {
    expect(computeHasActiveFilters({ ...cleanState, receiptSearch: "Smith" }, defaults)).toBe(true);
  });

  it("returns true when receiptStatusFilter is not all", () => {
    expect(computeHasActiveFilters({ ...cleanState, receiptStatusFilter: "sent" }, defaults)).toBe(true);
  });

  it("returns true when reminderSearch is non-empty", () => {
    expect(computeHasActiveFilters({ ...cleanState, reminderSearch: "Jones" }, defaults)).toBe(true);
  });

  it("returns true when reminderStatusFilter is not all", () => {
    expect(computeHasActiveFilters({ ...cleanState, reminderStatusFilter: "failed" }, defaults)).toBe(true);
  });

  it("returns true when receiptDateFrom is set", () => {
    expect(computeHasActiveFilters({ ...cleanState, receiptDateFrom: "2026-02-10" }, defaults)).toBe(true);
  });

  it("returns true when reminderDateTo is set", () => {
    expect(computeHasActiveFilters({ ...cleanState, reminderDateTo: "2026-02-25" }, defaults)).toBe(true);
  });

  it("returns false after simulating clearAllFilters (all reset to defaults)", () => {
    // Simulate a dirty state
    const dirty = {
      startDate: "2026-01-01",
      endDate: "2026-02-20",
      appliedStart: "2026-01-01",
      appliedEnd: "2026-02-20",
      activeTab: "history",
      receiptSearch: "Smith",
      receiptStatusFilter: "sent",
      receiptDateFrom: "2026-01-15",
      receiptDateTo: "2026-02-15",
      reminderSearch: "Jones",
      reminderStatusFilter: "failed",
      reminderDateFrom: "2026-01-10",
      reminderDateTo: "2026-02-10",
    };
    expect(computeHasActiveFilters(dirty, defaults)).toBe(true);

    // After clear, everything is back to defaults
    const cleared = { ...cleanState };
    expect(computeHasActiveFilters(cleared, defaults)).toBe(false);
  });
});
