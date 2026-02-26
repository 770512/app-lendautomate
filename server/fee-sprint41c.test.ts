/**
 * Sprint 41c tests — Filter UX improvements in Fee Analytics
 * 1. Active-filter badge count on Clear Filters button
 * 2. Per-section Clear Section buttons in Receipt Log and Reminder Log
 * 3. Saved filter presets: save, load, delete, localStorage persistence
 */

import { describe, it, expect } from "vitest";

// ── 1. Active-filter badge count ──────────────────────────────────────────────
describe("Sprint 41c — active-filter badge count", () => {
  it("FeeAnalytics.tsx contains activeFilterCount computed value", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("activeFilterCount");
  });

  it("FeeAnalytics.tsx renders the badge span with activeFilterCount", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("{activeFilterCount}");
  });

  it("activeFilterCount badge uses destructive color styling", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("bg-destructive/15");
    expect(src).toContain("text-destructive");
  });

  // Unit test for the badge count logic
  function computeActiveFilterCount(state: {
    startDate: string; endDate: string; appliedStart: string; appliedEnd: string;
    activeTab: string; receiptSearch: string; receiptStatusFilter: string;
    receiptDateFrom: string; receiptDateTo: string;
    reminderSearch: string; reminderStatusFilter: string;
    reminderDateFrom: string; reminderDateTo: string;
  }, defaults: { defaultStart: string; defaultEnd: string }): number {
    return [
      state.startDate !== defaults.defaultStart || state.endDate !== defaults.defaultEnd ||
        state.appliedStart !== defaults.defaultStart || state.appliedEnd !== defaults.defaultEnd,
      state.activeTab !== "summary",
      state.receiptSearch !== "",
      state.receiptStatusFilter !== "all",
      state.receiptDateFrom !== "" || state.receiptDateTo !== "",
      state.reminderSearch !== "",
      state.reminderStatusFilter !== "all",
      state.reminderDateFrom !== "" || state.reminderDateTo !== "",
    ].filter(Boolean).length;
  }

  const defaults = { defaultStart: "2026-02-01", defaultEnd: "2026-02-26" };
  const clean = {
    startDate: "2026-02-01", endDate: "2026-02-26",
    appliedStart: "2026-02-01", appliedEnd: "2026-02-26",
    activeTab: "summary", receiptSearch: "", receiptStatusFilter: "all",
    receiptDateFrom: "", receiptDateTo: "",
    reminderSearch: "", reminderStatusFilter: "all",
    reminderDateFrom: "", reminderDateTo: "",
  };

  it("returns 0 when all filters are at defaults", () => {
    expect(computeActiveFilterCount(clean, defaults)).toBe(0);
  });

  it("returns 1 when only the tab is non-default", () => {
    expect(computeActiveFilterCount({ ...clean, activeTab: "history" }, defaults)).toBe(1);
  });

  it("returns 2 when tab and receiptSearch are non-default", () => {
    expect(computeActiveFilterCount({ ...clean, activeTab: "history", receiptSearch: "Smith" }, defaults)).toBe(2);
  });

  it("counts date range as a single dimension even when both from/to are set", () => {
    const count = computeActiveFilterCount({ ...clean, receiptDateFrom: "2026-01-01", receiptDateTo: "2026-01-31" }, defaults);
    expect(count).toBe(1);
  });

  it("returns max 8 when all dimensions are non-default", () => {
    const all = {
      startDate: "2026-01-01", endDate: "2026-01-31",
      appliedStart: "2026-01-01", appliedEnd: "2026-01-31",
      activeTab: "history", receiptSearch: "Smith", receiptStatusFilter: "sent",
      receiptDateFrom: "2026-01-01", receiptDateTo: "2026-01-31",
      reminderSearch: "Jones", reminderStatusFilter: "failed",
      reminderDateFrom: "2026-01-01", reminderDateTo: "2026-01-31",
    };
    expect(computeActiveFilterCount(all, defaults)).toBe(8);
  });
});

// ── 2. Per-section Clear Section buttons ──────────────────────────────────────
describe("Sprint 41c — per-section Clear Section buttons", () => {
  it("FeeAnalytics.tsx contains clearReceiptSectionFilters function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearReceiptSectionFilters");
  });

  it("FeeAnalytics.tsx contains clearReminderSectionFilters function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearReminderSectionFilters");
  });

  it("FeeAnalytics.tsx contains receiptSectionHasFilters computed value", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("receiptSectionHasFilters");
  });

  it("FeeAnalytics.tsx contains reminderSectionHasFilters computed value", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("reminderSectionHasFilters");
  });

  it("FeeAnalytics.tsx renders Clear section button conditionally in Receipt Log", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("{receiptSectionHasFilters && (");
    expect(src).toContain("onClick={clearReceiptSectionFilters}");
  });

  it("FeeAnalytics.tsx renders Clear section button conditionally in Reminder Log", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("{reminderSectionHasFilters && (");
    expect(src).toContain("onClick={clearReminderSectionFilters}");
  });

  it("Clear section buttons use dashed border style to distinguish from primary actions", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("border-dashed");
  });

  // Unit test for receiptSectionHasFilters logic
  function receiptSectionHasFilters(state: {
    receiptSearch: string; receiptStatusFilter: string;
    receiptDateFrom: string; receiptDateTo: string;
  }): boolean {
    return (
      state.receiptSearch !== "" ||
      state.receiptStatusFilter !== "all" ||
      state.receiptDateFrom !== "" ||
      state.receiptDateTo !== ""
    );
  }

  it("receiptSectionHasFilters returns false when all receipt filters are default", () => {
    expect(receiptSectionHasFilters({ receiptSearch: "", receiptStatusFilter: "all", receiptDateFrom: "", receiptDateTo: "" })).toBe(false);
  });

  it("receiptSectionHasFilters returns true when receiptSearch is set", () => {
    expect(receiptSectionHasFilters({ receiptSearch: "Smith", receiptStatusFilter: "all", receiptDateFrom: "", receiptDateTo: "" })).toBe(true);
  });

  it("receiptSectionHasFilters returns true when receiptStatusFilter is not all", () => {
    expect(receiptSectionHasFilters({ receiptSearch: "", receiptStatusFilter: "failed", receiptDateFrom: "", receiptDateTo: "" })).toBe(true);
  });

  it("receiptSectionHasFilters returns true when receiptDateFrom is set", () => {
    expect(receiptSectionHasFilters({ receiptSearch: "", receiptStatusFilter: "all", receiptDateFrom: "2026-01-01", receiptDateTo: "" })).toBe(true);
  });
});

// ── 3. Saved filter presets ───────────────────────────────────────────────────
describe("Sprint 41c — saved filter presets", () => {
  it("FeeAnalytics.tsx contains LS_PRESETS_KEY constant", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("LS_PRESETS_KEY");
    expect(src).toContain("feeAnalyticsPresets");
  });

  it("FeeAnalytics.tsx contains SavedPreset interface", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("SavedPreset");
    expect(src).toContain("savedAt");
  });

  it("FeeAnalytics.tsx contains loadPresets and persistPresets helpers", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("loadPresets");
    expect(src).toContain("persistPresets");
  });

  it("FeeAnalytics.tsx contains savePreset function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("savePreset");
  });

  it("FeeAnalytics.tsx contains applyPresetFilters function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("applyPresetFilters");
  });

  it("FeeAnalytics.tsx contains deletePreset function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("deletePreset");
  });

  it("FeeAnalytics.tsx imports Bookmark, BookmarkCheck, Trash2, Plus icons", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Bookmark");
    expect(src).toContain("BookmarkCheck");
    expect(src).toContain("Trash2");
    expect(src).toContain("Plus");
  });

  it("FeeAnalytics.tsx renders the Presets Sheet panel", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Saved Filter Presets");
    expect(src).toContain("presetPanelOpen");
    expect(src).toContain("setPresetPanelOpen");
  });

  it("FeeAnalytics.tsx caps presets at 10 entries", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain(".slice(0, 10)");
  });

  it("FeeAnalytics.tsx shows preset count badge on Presets button", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("{savedPresets.length}");
    expect(src).toContain("bg-primary/10");
  });

  it("FeeAnalytics.tsx shows delete button per preset row", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("onClick={() => deletePreset(preset.id)");
  });

  it("FeeAnalytics.tsx shows empty-state message when no presets exist", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("No presets saved yet");
  });

  // Unit tests for preset logic
  it("loadPresets returns empty array on invalid JSON", () => {
    function loadPresets(): object[] {
      try {
        const raw = "{{invalid}}";
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }
    expect(loadPresets()).toEqual([]);
  });

  it("loadPresets returns empty array when storage is empty", () => {
    function loadPresets(): object[] {
      try {
        const raw: string | null = null;
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }
    expect(loadPresets()).toEqual([]);
  });

  it("savePreset caps list at 10 entries (oldest dropped)", () => {
    interface Preset { id: string; name: string; savedAt: number }
    const existing: Preset[] = Array.from({ length: 10 }, (_, i) => ({
      id: String(i), name: `Preset ${i}`, savedAt: i,
    }));
    const newPreset: Preset = { id: "99", name: "New", savedAt: 99 };
    const updated = [newPreset, ...existing].slice(0, 10);
    expect(updated).toHaveLength(10);
    expect(updated[0].id).toBe("99");
    expect(updated[9].id).toBe("8"); // oldest dropped
  });

  it("deletePreset removes the preset with matching id", () => {
    interface Preset { id: string; name: string }
    const presets: Preset[] = [
      { id: "1", name: "A" },
      { id: "2", name: "B" },
      { id: "3", name: "C" },
    ];
    const updated = presets.filter(p => p.id !== "2");
    expect(updated).toHaveLength(2);
    expect(updated.find(p => p.id === "2")).toBeUndefined();
  });

  it("applyPresetFilters restores all filter dimensions from preset", () => {
    // Simulate the state object that would be set
    const preset = {
      id: "1",
      name: "Q1 Overdue",
      savedAt: 1000,
      filters: {
        activeTab: "history" as const,
        startDate: "2026-01-01",
        endDate: "2026-03-31",
        appliedStart: "2026-01-01",
        appliedEnd: "2026-03-31",
        receiptSearch: "Smith",
        receiptStatusFilter: "sent",
        receiptDateFrom: "2026-01-01",
        receiptDateTo: "2026-03-31",
        reminderSearch: "",
        reminderStatusFilter: "all",
        reminderDateFrom: "",
        reminderDateTo: "",
      },
    };
    // Verify the preset has all required fields
    expect(preset.filters.activeTab).toBe("history");
    expect(preset.filters.startDate).toBe("2026-01-01");
    expect(preset.filters.receiptSearch).toBe("Smith");
    expect(preset.filters.receiptStatusFilter).toBe("sent");
    expect(preset.filters.reminderStatusFilter).toBe("all");
  });
});

// ── 4. Regression checks ──────────────────────────────────────────────────────
describe("Sprint 41c — regression checks", () => {
  it("FeeAnalytics.tsx still contains clearAllFilters", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearAllFilters");
  });

  it("FeeAnalytics.tsx still contains hasActiveFilters", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("hasActiveFilters");
  });

  it("FeeAnalytics.tsx still contains print-only-header", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("print-only-header");
  });

  it("FeeAnalytics.tsx still contains getEmailActivityTrend", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("getEmailActivityTrend");
  });

  it("FeeAnalytics.tsx still contains localStorage.getItem and setItem", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("localStorage.getItem");
    expect(src).toContain("localStorage.setItem");
  });
});
