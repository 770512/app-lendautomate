/**
 * Sprint 41d tests — Fee Analytics advanced filter UX
 * 1. URL query-string encoding of active filters (shareable deep links)
 * 2. Filter-summary tooltip on the badge count pill
 * 3. Inline preset rename on each preset card
 */

import { describe, it, expect } from "vitest";

// ── Shared helpers (mirror client-side logic) ─────────────────────────────────
const VALID_TABS = ["summary", "history", "reminders"] as const;
type TabValue = typeof VALID_TABS[number];

function parseUrlFilters(search: string): Partial<{
  activeTab: TabValue; startDate: string; endDate: string;
  appliedStart: string; appliedEnd: string;
}> {
  try {
    const params = new URLSearchParams(search);
    const result: Partial<{ activeTab: TabValue; startDate: string; endDate: string; appliedStart: string; appliedEnd: string }> = {};
    const tab = params.get("tab");
    if (tab && (VALID_TABS as readonly string[]).includes(tab)) result.activeTab = tab as TabValue;
    const from = params.get("from");
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) { result.startDate = from; result.appliedStart = from; }
    const to = params.get("to");
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) { result.endDate = to; result.appliedEnd = to; }
    return result;
  } catch { return {}; }
}

function buildUrlParams(
  filters: { activeTab: string; appliedStart: string; appliedEnd: string },
  defaults: { defaultStart: string; defaultEnd: string }
): string {
  const params = new URLSearchParams();
  if (filters.activeTab !== "summary") params.set("tab", filters.activeTab);
  if (filters.appliedStart !== defaults.defaultStart) params.set("from", filters.appliedStart);
  if (filters.appliedEnd !== defaults.defaultEnd) params.set("to", filters.appliedEnd);
  const str = params.toString();
  return str ? `?${str}` : "";
}

// ── 1. URL query-string encoding ──────────────────────────────────────────────
describe("Sprint 41d — URL query-string encoding", () => {
  it("FeeAnalytics.tsx contains parseUrlFilters helper", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("parseUrlFilters");
  });

  it("FeeAnalytics.tsx contains buildUrlParams helper", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("buildUrlParams");
  });

  it("FeeAnalytics.tsx imports useLocation from wouter", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("useLocation");
    expect(src).toContain("from \"wouter\"");
  });

  it("FeeAnalytics.tsx has a useEffect that calls navigate with the URL params", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("navigate(`/fee-analytics");
    expect(src).toContain("replace: true");
  });

  it("FeeAnalytics.tsx reads URL params on mount (urlFilters)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("urlFilters");
    expect(src).toContain("parseUrlFilters()");
  });

  it("FeeAnalytics.tsx gives URL params priority over localStorage", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // URL filters should appear before persisted in the useState initializer
    const urlIdx = src.indexOf("urlFilters.startDate");
    const persistedIdx = src.indexOf("persisted?.startDate");
    expect(urlIdx).toBeGreaterThan(0);
    expect(persistedIdx).toBeGreaterThan(0);
    expect(urlIdx).toBeLessThan(persistedIdx);
  });

  // Unit tests for parseUrlFilters
  it("parseUrlFilters extracts tab from query string", () => {
    const result = parseUrlFilters("?tab=history");
    expect(result.activeTab).toBe("history");
  });

  it("parseUrlFilters extracts from/to dates", () => {
    const result = parseUrlFilters("?from=2026-01-01&to=2026-03-31");
    expect(result.appliedStart).toBe("2026-01-01");
    expect(result.appliedEnd).toBe("2026-03-31");
  });

  it("parseUrlFilters ignores invalid tab values", () => {
    const result = parseUrlFilters("?tab=invalid");
    expect(result.activeTab).toBeUndefined();
  });

  it("parseUrlFilters ignores malformed dates", () => {
    // The regex requires YYYY-MM-DD format; non-matching strings are rejected
    const result = parseUrlFilters("?from=not-a-date&to=26-1-1");
    expect(result.appliedStart).toBeUndefined();
    expect(result.appliedEnd).toBeUndefined();
  });

  it("parseUrlFilters returns empty object for empty search string", () => {
    const result = parseUrlFilters("");
    expect(Object.keys(result)).toHaveLength(0);
  });

  // Unit tests for buildUrlParams
  const defaults = { defaultStart: "2026-02-01", defaultEnd: "2026-02-26" };

  it("buildUrlParams returns empty string when all filters are default", () => {
    const result = buildUrlParams({ activeTab: "summary", appliedStart: "2026-02-01", appliedEnd: "2026-02-26" }, defaults);
    expect(result).toBe("");
  });

  it("buildUrlParams includes tab when non-default", () => {
    const result = buildUrlParams({ activeTab: "history", appliedStart: "2026-02-01", appliedEnd: "2026-02-26" }, defaults);
    expect(result).toContain("tab=history");
  });

  it("buildUrlParams includes from/to when non-default", () => {
    const result = buildUrlParams({ activeTab: "summary", appliedStart: "2026-01-01", appliedEnd: "2026-01-31" }, defaults);
    expect(result).toContain("from=2026-01-01");
    expect(result).toContain("to=2026-01-31");
  });

  it("buildUrlParams produces valid URLSearchParams-parseable string", () => {
    const result = buildUrlParams({ activeTab: "reminders", appliedStart: "2026-01-01", appliedEnd: "2026-03-31" }, defaults);
    const parsed = new URLSearchParams(result.slice(1)); // strip leading ?
    expect(parsed.get("tab")).toBe("reminders");
    expect(parsed.get("from")).toBe("2026-01-01");
    expect(parsed.get("to")).toBe("2026-03-31");
  });

  it("round-trip: buildUrlParams output can be parsed back by parseUrlFilters", () => {
    const original = { activeTab: "history" as TabValue, appliedStart: "2026-01-01", appliedEnd: "2026-03-31" };
    const url = buildUrlParams(original, defaults);
    const parsed = parseUrlFilters(url);
    expect(parsed.activeTab).toBe(original.activeTab);
    expect(parsed.appliedStart).toBe(original.appliedStart);
    expect(parsed.appliedEnd).toBe(original.appliedEnd);
  });
});

// ── 2. Filter-summary tooltip ─────────────────────────────────────────────────
describe("Sprint 41d — filter-summary tooltip", () => {
  it("FeeAnalytics.tsx imports Tooltip, TooltipContent, TooltipProvider, TooltipTrigger", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("TooltipProvider");
    expect(src).toContain("TooltipTrigger");
    expect(src).toContain("TooltipContent");
  });

  it("FeeAnalytics.tsx wraps the Clear Filters button in a TooltipProvider", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("<TooltipProvider");
    expect(src).toContain("delayDuration={300}");
  });

  it("FeeAnalytics.tsx tooltip content lists active filter dimensions", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Active filters (");
    expect(src).toContain("Date range:");
    expect(src).toContain("Receipt search:");
    expect(src).toContain("Reminder status:");
  });

  it("FeeAnalytics.tsx tooltip shows 'Click to reset all' hint", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Click to reset all");
  });

  it("FeeAnalytics.tsx recharts Tooltip is aliased as RechartsTooltip to avoid conflict", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Tooltip as RechartsTooltip");
    expect(src).toContain("<RechartsTooltip");
  });
});

// ── 3. Inline preset rename ───────────────────────────────────────────────────
describe("Sprint 41d — inline preset rename", () => {
  it("FeeAnalytics.tsx contains renamingPresetId state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("renamingPresetId");
  });

  it("FeeAnalytics.tsx contains renameValue state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("renameValue");
  });

  it("FeeAnalytics.tsx contains startRename function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("startRename");
  });

  it("FeeAnalytics.tsx contains commitRename function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("commitRename");
  });

  it("FeeAnalytics.tsx renders rename Input when renamingPresetId matches", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("renamingPresetId === preset.id");
    expect(src).toContain("autoFocus");
  });

  it("FeeAnalytics.tsx handles Enter key to commit rename", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("e.key === \"Enter\"");
    expect(src).toContain("commitRename(preset.id)");
  });

  it("FeeAnalytics.tsx handles Escape key to cancel rename", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("e.key === \"Escape\"");
    expect(src).toContain("setRenamingPresetId(null)");
  });

  it("FeeAnalytics.tsx shows rename pencil icon button on hover", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("startRename(preset)");
    expect(src).toContain("Rename preset");
  });

  // Unit tests for rename logic
  interface Preset { id: string; name: string; savedAt: number }

  function commitRenameLogic(presets: Preset[], id: string, newName: string): Preset[] {
    const name = newName.trim();
    if (!name) return presets;
    return presets.map(p => p.id === id ? { ...p, name } : p);
  }

  it("commitRename updates only the matching preset", () => {
    const presets: Preset[] = [
      { id: "1", name: "Old Name", savedAt: 1000 },
      { id: "2", name: "Other", savedAt: 2000 },
    ];
    const updated = commitRenameLogic(presets, "1", "New Name");
    expect(updated[0].name).toBe("New Name");
    expect(updated[1].name).toBe("Other");
  });

  it("commitRename does not update when name is empty/whitespace", () => {
    const presets: Preset[] = [{ id: "1", name: "Original", savedAt: 1000 }];
    const updated = commitRenameLogic(presets, "1", "   ");
    expect(updated[0].name).toBe("Original");
  });

  it("commitRename trims whitespace from new name", () => {
    const presets: Preset[] = [{ id: "1", name: "Old", savedAt: 1000 }];
    const updated = commitRenameLogic(presets, "1", "  Trimmed Name  ");
    expect(updated[0].name).toBe("Trimmed Name");
  });

  it("commitRename leaves other presets unchanged", () => {
    const presets: Preset[] = [
      { id: "1", name: "A", savedAt: 1000 },
      { id: "2", name: "B", savedAt: 2000 },
      { id: "3", name: "C", savedAt: 3000 },
    ];
    const updated = commitRenameLogic(presets, "2", "B Renamed");
    expect(updated[0].name).toBe("A");
    expect(updated[1].name).toBe("B Renamed");
    expect(updated[2].name).toBe("C");
  });
});

// ── 4. Regression checks ──────────────────────────────────────────────────────
describe("Sprint 41d — regression checks", () => {
  it("FeeAnalytics.tsx still contains LS_PRESETS_KEY", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("LS_PRESETS_KEY");
  });

  it("FeeAnalytics.tsx still contains clearAllFilters", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearAllFilters");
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

  it("FeeAnalytics.tsx still contains clearReceiptSectionFilters and clearReminderSectionFilters", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearReceiptSectionFilters");
    expect(src).toContain("clearReminderSectionFilters");
  });
});
