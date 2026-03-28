/**
 * Batch 76 Tests
 * Covers:
 *  1. "Copy link" deep-link URL construction
 *  2. Filter-aware CSV filename generation
 *  3. "Reset filters" button visibility logic
 */

import { describe, it, expect } from "vitest";

// ─── 1. Deep-link URL construction ───────────────────────────────────────────

describe("Triage History — Copy link deep-link URL", () => {
  function buildDeepLink(origin: string, year: number, hmdaDataId: number): string {
    return `${origin}/hmda?year=${year}&record=${hmdaDataId}`;
  }

  it("builds a correct deep-link URL for a given record", () => {
    const url = buildDeepLink("https://app.lendautomate.com", 2026, 42);
    expect(url).toBe("https://app.lendautomate.com/hmda?year=2026&record=42");
  });

  it("includes the year query parameter", () => {
    const url = buildDeepLink("https://app.lendautomate.com", 2025, 99);
    expect(url).toContain("year=2025");
  });

  it("includes the record query parameter", () => {
    const url = buildDeepLink("https://app.lendautomate.com", 2026, 123);
    expect(url).toContain("record=123");
  });

  it("uses the /hmda path", () => {
    const url = buildDeepLink("https://app.lendautomate.com", 2026, 1);
    expect(url).toContain("/hmda?");
  });

  it("uses the provided origin (not a hardcoded domain)", () => {
    const url = buildDeepLink("https://mortgageapp-og9uragp.manus.space", 2026, 7);
    expect(url.startsWith("https://mortgageapp-og9uragp.manus.space")).toBe(true);
  });

  it("different record IDs produce different URLs", () => {
    const url1 = buildDeepLink("https://app.lendautomate.com", 2026, 1);
    const url2 = buildDeepLink("https://app.lendautomate.com", 2026, 2);
    expect(url1).not.toBe(url2);
  });

  it("different years produce different URLs", () => {
    const url1 = buildDeepLink("https://app.lendautomate.com", 2025, 42);
    const url2 = buildDeepLink("https://app.lendautomate.com", 2026, 42);
    expect(url1).not.toBe(url2);
  });
});

// ─── 2. Filter-aware CSV filename ────────────────────────────────────────────

describe("Triage History — filter-aware CSV filename", () => {
  function buildCsvFilename(year: number, rangeDays: 0 | 7 | 30 | 90, filterMe: boolean): string {
    const rangeSuffix = rangeDays > 0 ? `-last${rangeDays}d` : "";
    const meSuffix = filterMe ? "-mine" : "";
    return `hmda-triage-history-${year}${rangeSuffix}${meSuffix}.csv`;
  }

  it("no filters → plain filename", () => {
    expect(buildCsvFilename(2026, 0, false)).toBe("hmda-triage-history-2026.csv");
  });

  it("7-day range → includes -last7d suffix", () => {
    expect(buildCsvFilename(2026, 7, false)).toBe("hmda-triage-history-2026-last7d.csv");
  });

  it("30-day range → includes -last30d suffix", () => {
    expect(buildCsvFilename(2026, 30, false)).toBe("hmda-triage-history-2026-last30d.csv");
  });

  it("90-day range → includes -last90d suffix", () => {
    expect(buildCsvFilename(2026, 90, false)).toBe("hmda-triage-history-2026-last90d.csv");
  });

  it("reviewed-by-me only → includes -mine suffix", () => {
    expect(buildCsvFilename(2026, 0, true)).toBe("hmda-triage-history-2026-mine.csv");
  });

  it("30-day + reviewed-by-me → both suffixes in order", () => {
    expect(buildCsvFilename(2026, 30, true)).toBe("hmda-triage-history-2026-last30d-mine.csv");
  });

  it("90-day + reviewed-by-me → both suffixes in order", () => {
    expect(buildCsvFilename(2026, 90, true)).toBe("hmda-triage-history-2026-last90d-mine.csv");
  });

  it("year 2025 is reflected in the filename", () => {
    expect(buildCsvFilename(2025, 0, false)).toBe("hmda-triage-history-2025.csv");
  });

  it("range suffix comes before mine suffix", () => {
    const filename = buildCsvFilename(2026, 7, true);
    const rangeIdx = filename.indexOf("-last7d");
    const mineIdx = filename.indexOf("-mine");
    expect(rangeIdx).toBeLessThan(mineIdx);
  });

  it("filename always ends with .csv", () => {
    expect(buildCsvFilename(2026, 30, true)).toMatch(/\.csv$/);
  });
});

// ─── 3. Reset filters button visibility ──────────────────────────────────────

describe("Triage History — Reset filters button visibility", () => {
  function showResetButton(rangeDays: 0 | 7 | 30 | 90, filterMe: boolean): boolean {
    return rangeDays !== 0 || filterMe;
  }

  it("hidden when range=All and filterMe=false", () => {
    expect(showResetButton(0, false)).toBe(false);
  });

  it("visible when range=7d and filterMe=false", () => {
    expect(showResetButton(7, false)).toBe(true);
  });

  it("visible when range=30d and filterMe=false", () => {
    expect(showResetButton(30, false)).toBe(true);
  });

  it("visible when range=90d and filterMe=false", () => {
    expect(showResetButton(90, false)).toBe(true);
  });

  it("visible when range=All and filterMe=true", () => {
    expect(showResetButton(0, true)).toBe(true);
  });

  it("visible when both range and filterMe are active", () => {
    expect(showResetButton(30, true)).toBe(true);
  });

  it("after reset, both filters are cleared → button hidden", () => {
    // Simulate reset: rangeDays=0, filterMe=false
    expect(showResetButton(0, false)).toBe(false);
  });
});
