/**
 * Sprint 41h tests — Fee Analytics "Sort by most used" toggle
 */

import { describe, it, expect } from "vitest";

interface SavedPreset {
  id: string;
  name: string;
  savedAt: number;
  useCount?: number;
  pinned?: boolean;
  filters: Record<string, string>;
}

function makePreset(id: string, overrides: Partial<SavedPreset> = {}): SavedPreset {
  return { id, name: `Preset ${id}`, savedAt: 1700000000000, filters: {}, ...overrides };
}

// Mirror the sortedPresets logic from FeeAnalytics.tsx
function computeSortedPresets(presets: SavedPreset[], sortByUsage: boolean): SavedPreset[] {
  const pinned = presets.filter(p => p.pinned);
  const unpinned = presets.filter(p => !p.pinned);
  const sortedUnpinned = sortByUsage
    ? [...unpinned].sort((a, b) => (b.useCount ?? 0) - (a.useCount ?? 0))
    : unpinned;
  return [...pinned, ...sortedUnpinned];
}

describe("Sprint 41h — Sort by most used toggle", () => {
  // ── Source-level checks ──────────────────────────────────────────────────
  it("FeeAnalytics.tsx has sortByUsage state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("sortByUsage");
    expect(src).toContain("setSortByUsage");
  });

  it("FeeAnalytics.tsx sorts unpinned by useCount descending when sortByUsage is true", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("(b.useCount ?? 0) - (a.useCount ?? 0)");
  });

  it("FeeAnalytics.tsx renders the Sort toggle button in the preset list header", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Sort: manual");
    expect(src).toContain("Most used");
  });

  it("FeeAnalytics.tsx applies active styling when sortByUsage is true", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("bg-primary/10 text-primary border-primary/30");
  });

  it("FeeAnalytics.tsx keeps pinned presets at top regardless of sortByUsage", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // The sort only applies to unpinned group
    expect(src).toContain("const pinned = savedPresets.filter(p => p.pinned)");
    expect(src).toContain("const unpinned = savedPresets.filter(p => !p.pinned)");
  });

  // ── Logic unit tests ─────────────────────────────────────────────────────
  const presets = [
    makePreset("a", { useCount: 2 }),
    makePreset("b", { useCount: 10 }),
    makePreset("c", { useCount: 5 }),
    makePreset("d", { useCount: 0 }),
  ];

  it("sortByUsage=false preserves insertion order", () => {
    const result = computeSortedPresets(presets, false);
    expect(result.map(p => p.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("sortByUsage=true orders unpinned by useCount descending", () => {
    const result = computeSortedPresets(presets, true);
    expect(result.map(p => p.id)).toEqual(["b", "c", "a", "d"]);
  });

  it("sortByUsage=true treats undefined useCount as 0", () => {
    const p = [makePreset("x", { useCount: 3 }), makePreset("y")]; // y has no useCount
    const result = computeSortedPresets(p, true);
    expect(result[0].id).toBe("x");
    expect(result[1].id).toBe("y");
  });

  it("sortByUsage=true keeps pinned presets at the top", () => {
    const p = [
      makePreset("a", { useCount: 1 }),
      makePreset("b", { useCount: 99, pinned: true }),
      makePreset("c", { useCount: 50 }),
    ];
    const result = computeSortedPresets(p, true);
    expect(result[0].id).toBe("b"); // pinned always first
    expect(result[1].id).toBe("c"); // highest unpinned useCount
    expect(result[2].id).toBe("a");
  });

  it("sortByUsage=false keeps pinned presets at the top", () => {
    const p = [
      makePreset("a"),
      makePreset("b", { pinned: true }),
      makePreset("c"),
    ];
    const result = computeSortedPresets(p, false);
    expect(result[0].id).toBe("b");
  });

  it("sortByUsage=true is stable for equal useCount values", () => {
    const p = [
      makePreset("a", { useCount: 5 }),
      makePreset("b", { useCount: 5 }),
    ];
    const result = computeSortedPresets(p, true);
    // Both have same count — order should be preserved (stable sort)
    expect(result.map(p => p.id)).toEqual(["a", "b"]);
  });

  it("toggle does not mutate the original savedPresets array", () => {
    const original = [makePreset("a", { useCount: 1 }), makePreset("b", { useCount: 9 })];
    const originalIds = original.map(p => p.id);
    computeSortedPresets(original, true);
    expect(original.map(p => p.id)).toEqual(originalIds); // original unchanged
  });

  // ── Regression checks ─────────────────────────────────────────────────────
  it("FeeAnalytics.tsx still contains togglePin (Sprint 41g)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("function togglePin");
  });

  it("FeeAnalytics.tsx still contains PRESET_COLOURS (Sprint 41g)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("PRESET_COLOURS");
  });

  it("FeeAnalytics.tsx still contains useCount increment (Sprint 41g)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("useCount: (p.useCount ?? 0) + 1");
  });
});
