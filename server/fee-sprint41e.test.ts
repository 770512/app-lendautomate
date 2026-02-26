/**
 * Sprint 41e tests — Fee Analytics preset UX: copy-link, Apply & Stay, JSON export/import
 */

import { describe, it, expect } from "vitest";

// ── Shared helpers (mirror client-side logic) ─────────────────────────────────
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
  filters: PresetFilters;
}

function validateImportedPresets(parsed: unknown): SavedPreset[] {
  if (!Array.isArray(parsed)) throw new Error("Expected a JSON array");
  const valid: SavedPreset[] = (parsed as unknown[]).filter((p: unknown) => {
    if (typeof p !== "object" || p === null) return false;
    const obj = p as Record<string, unknown>;
    return (
      typeof obj.id === "string" &&
      typeof obj.name === "string" &&
      typeof obj.savedAt === "number" &&
      typeof obj.filters === "object"
    );
  }) as SavedPreset[];
  if (valid.length === 0) throw new Error("No valid presets found in file");
  return valid;
}

function mergePresets(existing: SavedPreset[], imported: SavedPreset[]): SavedPreset[] {
  const existingIds = new Set(existing.map(p => p.id));
  return [
    ...imported.filter(p => !existingIds.has(p.id)),
    ...existing.map(p => imported.find(v => v.id === p.id) ?? p),
  ].slice(0, 10);
}

const samplePreset: SavedPreset = {
  id: "abc123",
  name: "Q1 Overdue",
  savedAt: 1700000000000,
  filters: {
    activeTab: "history", startDate: "2026-01-01", endDate: "2026-03-31",
    appliedStart: "2026-01-01", appliedEnd: "2026-03-31",
    receiptSearch: "", receiptStatusFilter: "failed",
    receiptDateFrom: "", receiptDateTo: "",
    reminderSearch: "", reminderStatusFilter: "all",
    reminderDateFrom: "", reminderDateTo: "",
  },
};

// ── 1. Copy-link button ───────────────────────────────────────────────────────
describe("Sprint 41e — copy-link button", () => {
  it("FeeAnalytics.tsx imports Link2 and Check from lucide-react", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Link2");
    expect(src).toContain("Check");
  });

  it("FeeAnalytics.tsx contains copyShareableLink function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("copyShareableLink");
  });

  it("FeeAnalytics.tsx has linkCopied state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("linkCopied");
  });

  it("FeeAnalytics.tsx renders Link2 icon when not copied", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("<Link2 className");
  });

  it("FeeAnalytics.tsx renders Check icon when copied (linkCopied is true)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("linkCopied ? <Check");
  });

  it("FeeAnalytics.tsx has a tooltip that shows 'Copy shareable link'", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Copy shareable link");
  });

  it("FeeAnalytics.tsx tooltip changes to 'Copied!' when linkCopied is true", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("linkCopied ? \"Copied!\"");
  });

  it("FeeAnalytics.tsx uses navigator.clipboard.writeText", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("navigator.clipboard.writeText");
  });

  it("FeeAnalytics.tsx has a clipboard fallback using execCommand", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("execCommand");
    expect(src).toContain("copy");
  });

  it("FeeAnalytics.tsx resets linkCopied after 2 seconds", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("setLinkCopied(false)");
    expect(src).toContain("2000");
  });
});

// ── 2. Apply & Stay ───────────────────────────────────────────────────────────
describe("Sprint 41e — Apply & Stay preset action", () => {
  it("FeeAnalytics.tsx contains applyPresetFiltersCore helper", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("applyPresetFiltersCore");
  });

  it("FeeAnalytics.tsx contains applyPresetFiltersAndStay function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("applyPresetFiltersAndStay");
  });

  it("applyPresetFilters calls setPresetPanelOpen(false) but applyPresetFiltersAndStay does not", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // applyPresetFilters should close the panel
    const applyIdx = src.indexOf("function applyPresetFilters(preset");
    const applyAndStayIdx = src.indexOf("function applyPresetFiltersAndStay(preset");
    const closePanelIdx = src.indexOf("setPresetPanelOpen(false)", applyIdx);
    // The close call should be in applyPresetFilters, before applyPresetFiltersAndStay
    expect(closePanelIdx).toBeGreaterThan(applyIdx);
    expect(closePanelIdx).toBeLessThan(applyAndStayIdx);
  });

  it("FeeAnalytics.tsx renders 'Apply & Close' button on preset card", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Apply &amp; Close");
  });

  it("FeeAnalytics.tsx renders 'Apply & Stay' button on preset card", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Apply &amp; Stay");
  });

  it("Apply & Stay button calls applyPresetFiltersAndStay", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("applyPresetFiltersAndStay(preset)");
  });

  it("Apply & Stay button has a tooltip explaining the behavior", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Apply preset and keep panel open");
  });
});

// ── 3. Preset JSON export / import ───────────────────────────────────────────
describe("Sprint 41e — preset JSON export/import", () => {
  it("FeeAnalytics.tsx imports Upload from lucide-react", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Upload");
  });

  it("FeeAnalytics.tsx contains exportPresetsAsJson function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("exportPresetsAsJson");
  });

  it("FeeAnalytics.tsx contains handleImportPresets function", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("handleImportPresets");
  });

  it("FeeAnalytics.tsx has importError state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("importError");
  });

  it("FeeAnalytics.tsx renders Export JSON button in the Sheet footer", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Export JSON");
  });

  it("FeeAnalytics.tsx renders Import JSON button in the Sheet footer", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Import JSON");
  });

  it("FeeAnalytics.tsx has a hidden file input accepting .json files", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("accept=\".json,application/json\"");
    expect(src).toContain("type=\"file\"");
  });

  it("FeeAnalytics.tsx uses FileReader to read the imported file", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("FileReader");
    expect(src).toContain("readAsText");
  });

  it("FeeAnalytics.tsx creates a download link for export", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("createObjectURL");
    expect(src).toContain("revokeObjectURL");
    expect(src).toContain("fee-analytics-presets-");
  });

  it("FeeAnalytics.tsx disables Export JSON button when no presets exist", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("disabled={savedPresets.length === 0}");
  });

  // Unit tests for validateImportedPresets
  it("validateImportedPresets accepts valid preset array", () => {
    const result = validateImportedPresets([samplePreset]);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Q1 Overdue");
  });

  it("validateImportedPresets throws when input is not an array", () => {
    expect(() => validateImportedPresets({ id: "1" })).toThrow("Expected a JSON array");
  });

  it("validateImportedPresets throws when no valid presets found", () => {
    expect(() => validateImportedPresets([{ foo: "bar" }])).toThrow("No valid presets found in file");
  });

  it("validateImportedPresets filters out invalid entries", () => {
    const result = validateImportedPresets([samplePreset, { foo: "bar" }, null]);
    expect(result).toHaveLength(1);
  });

  it("validateImportedPresets requires id, name, savedAt, and filters fields", () => {
    const missingName = { id: "1", savedAt: 1000, filters: {} };
    expect(() => validateImportedPresets([missingName])).toThrow();
  });

  // Unit tests for mergePresets
  it("mergePresets prepends new presets from import", () => {
    const existing: SavedPreset[] = [{ ...samplePreset, id: "existing1" }];
    const imported: SavedPreset[] = [{ ...samplePreset, id: "new1" }];
    const result = mergePresets(existing, imported);
    expect(result[0].id).toBe("new1");
    expect(result[1].id).toBe("existing1");
  });

  it("mergePresets replaces existing preset when ids match", () => {
    const existing: SavedPreset[] = [{ ...samplePreset, name: "Old Name" }];
    const imported: SavedPreset[] = [{ ...samplePreset, name: "New Name" }];
    const result = mergePresets(existing, imported);
    expect(result[0].name).toBe("New Name");
  });

  it("mergePresets caps merged result at 10 presets", () => {
    const existing: SavedPreset[] = Array.from({ length: 8 }, (_, i) => ({ ...samplePreset, id: `e${i}` }));
    const imported: SavedPreset[] = Array.from({ length: 5 }, (_, i) => ({ ...samplePreset, id: `i${i}` }));
    const result = mergePresets(existing, imported);
    expect(result.length).toBeLessThanOrEqual(10);
  });

  it("mergePresets preserves existing presets not in import", () => {
    const existing: SavedPreset[] = [
      { ...samplePreset, id: "e1", name: "Existing" },
    ];
    const imported: SavedPreset[] = [
      { ...samplePreset, id: "i1", name: "Imported" },
    ];
    const result = mergePresets(existing, imported);
    const names = result.map(p => p.name);
    expect(names).toContain("Existing");
    expect(names).toContain("Imported");
  });
});

// ── 4. Regression checks ──────────────────────────────────────────────────────
describe("Sprint 41e — regression checks", () => {
  it("FeeAnalytics.tsx still contains parseUrlFilters (Sprint 41d)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("parseUrlFilters");
  });

  it("FeeAnalytics.tsx still contains renamingPresetId (Sprint 41d)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("renamingPresetId");
  });

  it("FeeAnalytics.tsx still contains clearAllFilters (Sprint 41b)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("clearAllFilters");
  });

  it("FeeAnalytics.tsx still contains print-only-header (Sprint 41)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("print-only-header");
  });
});
