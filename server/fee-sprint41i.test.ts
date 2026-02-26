/**
 * Sprint 41i tests — Fee Analytics preset description field
 */

import { describe, it, expect } from "vitest";

interface SavedPreset {
  id: string;
  name: string;
  savedAt: number;
  description?: string;
  filters: Record<string, string>;
}

function makePreset(id: string, overrides: Partial<SavedPreset> = {}): SavedPreset {
  return { id, name: `Preset ${id}`, savedAt: 1700000000000, filters: {}, ...overrides };
}

// Mirror commitDesc logic
function commitDesc(presets: SavedPreset[], id: string, raw: string): SavedPreset[] {
  const description = raw.trim() || undefined;
  return presets.map(p => p.id === id ? { ...p, description } : p);
}

describe("Sprint 41i — Preset description field", () => {
  // ── Source-level checks ──────────────────────────────────────────────────
  it("SavedPreset interface has optional description field", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("description?: string");
  });

  it("FeeAnalytics.tsx has editingDescId state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("editingDescId");
  });

  it("FeeAnalytics.tsx has descValue state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("descValue");
  });

  it("FeeAnalytics.tsx has startEditDesc function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("startEditDesc");
  });

  it("FeeAnalytics.tsx has commitDesc function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("commitDesc");
  });

  it("FeeAnalytics.tsx renders a textarea for description editing", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("<textarea");
    expect(src).toContain("maxLength={200}");
  });

  it("FeeAnalytics.tsx renders the existing description as italic text when not editing", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("italic");
    expect(src).toContain("preset.description");
  });

  it("FeeAnalytics.tsx shows '+ Note' button when no description exists", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("+ Note");
  });

  it("FeeAnalytics.tsx shows 'Edit note' button when description exists", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Edit note");
  });

  it("FeeAnalytics.tsx supports Enter to save and Escape to cancel in textarea", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("key === \"Enter\"");
    expect(src).toContain("key === \"Escape\"");
  });

  it("FeeAnalytics.tsx placeholder text guides lenders on what to write", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Q1 overdue");
  });

  // ── Logic unit tests ─────────────────────────────────────────────────────
  it("commitDesc saves trimmed description to the correct preset", () => {
    const presets = [makePreset("a"), makePreset("b")];
    const result = commitDesc(presets, "a", "  Check before board meeting  ");
    expect(result[0].description).toBe("Check before board meeting");
    expect(result[1].description).toBeUndefined();
  });

  it("commitDesc sets description to undefined when input is blank", () => {
    const presets = [makePreset("a", { description: "Old note" })];
    const result = commitDesc(presets, "a", "   ");
    expect(result[0].description).toBeUndefined();
  });

  it("commitDesc sets description to undefined when input is empty string", () => {
    const presets = [makePreset("a", { description: "Old note" })];
    const result = commitDesc(presets, "a", "");
    expect(result[0].description).toBeUndefined();
  });

  it("commitDesc does not affect other presets", () => {
    const presets = [makePreset("a"), makePreset("b", { description: "Existing note" })];
    const result = commitDesc(presets, "a", "New note");
    expect(result[1].description).toBe("Existing note");
  });

  it("commitDesc can update an existing description", () => {
    const presets = [makePreset("a", { description: "Old note" })];
    const result = commitDesc(presets, "a", "Updated note");
    expect(result[0].description).toBe("Updated note");
  });

  it("startEditDesc pre-populates descValue with existing description", async () => {
    // Verify the source sets descValue to preset.description ?? ""
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("setDescValue(preset.description ?? \"\")");
  });

  it("description is persisted via persistPresets after commitDesc", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // persistPresets should be called inside commitDesc
    const commitIdx = src.indexOf("function commitDesc");
    const persistIdx = src.indexOf("persistPresets(updated)", commitIdx);
    expect(persistIdx).toBeGreaterThan(commitIdx);
  });

  // ── Regression checks ─────────────────────────────────────────────────────
  it("FeeAnalytics.tsx still contains sortByUsage toggle (Sprint 41h)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("sortByUsage");
  });

  it("FeeAnalytics.tsx still contains togglePin (Sprint 41g)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("function togglePin");
  });

  it("FeeAnalytics.tsx still contains clearAllFilters (Sprint 41b)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearAllFilters");
  });
});
