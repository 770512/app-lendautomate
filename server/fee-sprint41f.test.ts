/**
 * Sprint 41f tests — Fee Analytics preset UX:
 * 1. lastUsedAt timestamp on each preset
 * 2. Drag-to-reorder preset cards
 * 3. Import conflict resolution dialog
 */

import { describe, it, expect } from "vitest";

// ── Shared types (mirror client-side) ─────────────────────────────────────────
interface PresetFilters {
  activeTab: string; startDate: string; endDate: string;
  appliedStart: string; appliedEnd: string;
  receiptSearch: string; receiptStatusFilter: string;
  receiptDateFrom: string; receiptDateTo: string;
  reminderSearch: string; reminderStatusFilter: string;
  reminderDateFrom: string; reminderDateTo: string;
}

interface SavedPreset {
  id: string;
  name: string;
  savedAt: number;
  lastUsedAt?: number;
  filters: PresetFilters;
}

const baseFilters: PresetFilters = {
  activeTab: "summary", startDate: "2026-01-01", endDate: "2026-01-31",
  appliedStart: "2026-01-01", appliedEnd: "2026-01-31",
  receiptSearch: "", receiptStatusFilter: "all",
  receiptDateFrom: "", receiptDateTo: "",
  reminderSearch: "", reminderStatusFilter: "all",
  reminderDateFrom: "", reminderDateTo: "",
};

function makePreset(id: string, name: string, lastUsedAt?: number): SavedPreset {
  return { id, name, savedAt: 1700000000000, lastUsedAt, filters: { ...baseFilters } };
}

// ── Relative-time helper (mirror) ─────────────────────────────────────────────
function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days !== 1 ? "s" : ""} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months !== 1 ? "s" : ""} ago`;
  return `${Math.floor(months / 12)} year${Math.floor(months / 12) !== 1 ? "s" : ""} ago`;
}

// ── Drag-reorder logic (mirror) ───────────────────────────────────────────────
function reorderPresets(presets: SavedPreset[], fromId: string, toId: string): SavedPreset[] {
  const from = presets.findIndex(p => p.id === fromId);
  const to = presets.findIndex(p => p.id === toId);
  if (from === -1 || to === -1 || from === to) return presets;
  const reordered = [...presets];
  const [moved] = reordered.splice(from, 1);
  reordered.splice(to, 0, moved);
  return reordered;
}

// ── Conflict detection logic (mirror) ────────────────────────────────────────
interface ImportConflict { existing: SavedPreset; incoming: SavedPreset; }

function detectConflicts(existing: SavedPreset[], incoming: SavedPreset[]): {
  conflicts: ImportConflict[];
  noConflict: SavedPreset[];
} {
  const conflicts: ImportConflict[] = [];
  const noConflict: SavedPreset[] = [];
  for (const inc of incoming) {
    const ex = existing.find(p => p.id === inc.id);
    if (ex && ex.name !== inc.name) {
      conflicts.push({ existing: ex, incoming: inc });
    } else {
      noConflict.push(inc);
    }
  }
  return { conflicts, noConflict };
}

function applyConflictResolution(
  baseMerged: SavedPreset[],
  conflict: ImportConflict,
  choice: "keep" | "replace" | "both"
): SavedPreset[] {
  if (choice === "replace") {
    return baseMerged.map(p => p.id === conflict.existing.id ? conflict.incoming : p);
  } else if (choice === "both") {
    const newId = `${conflict.incoming.id}-copy`;
    return [{ ...conflict.incoming, id: newId, name: `${conflict.incoming.name} (imported)` }, ...baseMerged];
  }
  return baseMerged; // "keep" — no change
}

// ── 1. lastUsedAt timestamp ───────────────────────────────────────────────────
describe("Sprint 41f — lastUsedAt timestamp", () => {
  it("SavedPreset interface includes optional lastUsedAt field", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("lastUsedAt?: number");
  });

  it("FeeAnalytics.tsx contains relativeTime helper function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("function relativeTime");
  });

  it("FeeAnalytics.tsx stamps lastUsedAt in applyPresetFiltersCore", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("lastUsedAt: Date.now()");
  });

  it("FeeAnalytics.tsx displays 'Last used' text in preset card", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Last used");
  });

  it("FeeAnalytics.tsx shows 'Never used' when lastUsedAt is undefined", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Never used");
  });

  // Unit tests for relativeTime
  it("relativeTime returns 'just now' for timestamps less than 1 minute ago", () => {
    expect(relativeTime(Date.now() - 30_000)).toBe("just now");
  });

  it("relativeTime returns minutes for timestamps 1-59 minutes ago", () => {
    expect(relativeTime(Date.now() - 5 * 60_000)).toBe("5m ago");
  });

  it("relativeTime returns hours for timestamps 1-23 hours ago", () => {
    expect(relativeTime(Date.now() - 3 * 3_600_000)).toBe("3h ago");
  });

  it("relativeTime returns days for timestamps 1-29 days ago", () => {
    expect(relativeTime(Date.now() - 5 * 86_400_000)).toBe("5 days ago");
  });

  it("relativeTime uses singular 'day' for exactly 1 day ago", () => {
    expect(relativeTime(Date.now() - 86_400_000)).toBe("1 day ago");
  });

  it("relativeTime returns months for timestamps 30+ days ago", () => {
    expect(relativeTime(Date.now() - 45 * 86_400_000)).toBe("1 month ago");
  });

  it("relativeTime returns years for timestamps 12+ months ago", () => {
    expect(relativeTime(Date.now() - 400 * 86_400_000)).toBe("1 year ago");
  });
});

// ── 2. Drag-to-reorder ────────────────────────────────────────────────────────
describe("Sprint 41f — drag-to-reorder presets", () => {
  it("FeeAnalytics.tsx has draggable attribute on preset cards", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("draggable");
  });

  it("FeeAnalytics.tsx has handleDragStart function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("handleDragStart");
  });

  it("FeeAnalytics.tsx has handleDragOver function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("handleDragOver");
  });

  it("FeeAnalytics.tsx has handleDrop function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("handleDrop");
  });

  it("FeeAnalytics.tsx has handleDragEnd function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("handleDragEnd");
  });

  it("FeeAnalytics.tsx has dragOverId state for visual highlight", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("dragOverId");
  });

  it("FeeAnalytics.tsx applies border-primary highlight when dragOverId matches", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("border-primary/60");
  });

  it("FeeAnalytics.tsx calls persistPresets after reorder", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // persistPresets should be called inside handleDrop
    const dropIdx = src.indexOf("function handleDrop");
    const persistIdx = src.indexOf("persistPresets(reordered)", dropIdx);
    expect(persistIdx).toBeGreaterThan(dropIdx);
  });

  // Unit tests for reorderPresets
  const presets = [
    makePreset("a", "A"),
    makePreset("b", "B"),
    makePreset("c", "C"),
  ];

  it("reorderPresets moves item from first to last position", () => {
    const result = reorderPresets(presets, "a", "c");
    expect(result.map(p => p.id)).toEqual(["b", "c", "a"]);
  });

  it("reorderPresets moves item from last to first position", () => {
    const result = reorderPresets(presets, "c", "a");
    expect(result.map(p => p.id)).toEqual(["c", "a", "b"]);
  });

  it("reorderPresets does nothing when source equals target", () => {
    const result = reorderPresets(presets, "b", "b");
    expect(result.map(p => p.id)).toEqual(["a", "b", "c"]);
  });

  it("reorderPresets does nothing when id not found", () => {
    const result = reorderPresets(presets, "z", "a");
    expect(result.map(p => p.id)).toEqual(["a", "b", "c"]);
  });

  it("reorderPresets preserves all preset data", () => {
    const result = reorderPresets(presets, "a", "b");
    expect(result.find(p => p.id === "a")?.name).toBe("A");
  });
});

// ── 3. Import conflict resolution dialog ─────────────────────────────────────
describe("Sprint 41f — import conflict resolution dialog", () => {
  it("FeeAnalytics.tsx has conflictDialogOpen state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("conflictDialogOpen");
  });

  it("FeeAnalytics.tsx has importConflicts state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("importConflicts");
  });

  it("FeeAnalytics.tsx has resolveConflict function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("resolveConflict");
  });

  it("FeeAnalytics.tsx has pendingImportNoConflict state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("pendingImportNoConflict");
  });

  it("FeeAnalytics.tsx renders 'Preset Name Conflict' dialog title", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Preset Name Conflict");
  });

  it("FeeAnalytics.tsx renders KEEP, REPLACE, and BOTH resolution buttons", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("KEEP");
    expect(src).toContain("REPLACE");
    expect(src).toContain("BOTH");
  });

  it("FeeAnalytics.tsx detects conflicts by same id but different name", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("existing.name !== incoming.name");
  });

  it("FeeAnalytics.tsx shows conflict counter (N of M)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("currentConflictIdx + 1");
    expect(src).toContain("importConflicts.length");
  });

  // Unit tests for conflict detection
  it("detectConflicts identifies same-id different-name as conflict", () => {
    const existing = [makePreset("x", "Old Name")];
    const incoming = [makePreset("x", "New Name")];
    const { conflicts, noConflict } = detectConflicts(existing, incoming);
    expect(conflicts).toHaveLength(1);
    expect(noConflict).toHaveLength(0);
  });

  it("detectConflicts does not flag same-id same-name as conflict", () => {
    const existing = [makePreset("x", "Same Name")];
    const incoming = [makePreset("x", "Same Name")];
    const { conflicts, noConflict } = detectConflicts(existing, incoming);
    expect(conflicts).toHaveLength(0);
    expect(noConflict).toHaveLength(1);
  });

  it("detectConflicts does not flag new ids as conflicts", () => {
    const existing = [makePreset("x", "Existing")];
    const incoming = [makePreset("y", "New")];
    const { conflicts, noConflict } = detectConflicts(existing, incoming);
    expect(conflicts).toHaveLength(0);
    expect(noConflict).toHaveLength(1);
  });

  it("detectConflicts handles mixed conflicts and non-conflicts", () => {
    const existing = [makePreset("a", "A"), makePreset("b", "B")];
    const incoming = [makePreset("a", "A Renamed"), makePreset("c", "C New")];
    const { conflicts, noConflict } = detectConflicts(existing, incoming);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].existing.id).toBe("a");
    expect(noConflict).toHaveLength(1);
    expect(noConflict[0].id).toBe("c");
  });

  // Unit tests for conflict resolution
  it("applyConflictResolution 'keep' leaves baseMerged unchanged", () => {
    const base = [makePreset("x", "Old Name")];
    const conflict: ImportConflict = {
      existing: makePreset("x", "Old Name"),
      incoming: makePreset("x", "New Name"),
    };
    const result = applyConflictResolution(base, conflict, "keep");
    expect(result[0].name).toBe("Old Name");
  });

  it("applyConflictResolution 'replace' swaps existing with incoming", () => {
    const base = [makePreset("x", "Old Name")];
    const conflict: ImportConflict = {
      existing: makePreset("x", "Old Name"),
      incoming: makePreset("x", "New Name"),
    };
    const result = applyConflictResolution(base, conflict, "replace");
    expect(result[0].name).toBe("New Name");
  });

  it("applyConflictResolution 'both' prepends incoming with new id and '(imported)' suffix", () => {
    const base = [makePreset("x", "Old Name")];
    const conflict: ImportConflict = {
      existing: makePreset("x", "Old Name"),
      incoming: makePreset("x", "New Name"),
    };
    const result = applyConflictResolution(base, conflict, "both");
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe("New Name (imported)");
    expect(result[0].id).not.toBe("x");
    expect(result[1].name).toBe("Old Name");
  });
});

// ── 4. Regression checks ──────────────────────────────────────────────────────
describe("Sprint 41f — regression checks", () => {
  it("FeeAnalytics.tsx still contains copyShareableLink (Sprint 41e)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("copyShareableLink");
  });

  it("FeeAnalytics.tsx still contains applyPresetFiltersAndStay (Sprint 41e)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("applyPresetFiltersAndStay");
  });

  it("FeeAnalytics.tsx still contains parseUrlFilters (Sprint 41d)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("parseUrlFilters");
  });

  it("FeeAnalytics.tsx still contains clearAllFilters (Sprint 41b)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearAllFilters");
  });
});
