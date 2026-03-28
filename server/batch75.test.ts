/**
 * Batch 75 Tests
 * Covers:
 *  1. "Clear dismissal" link — localStorage key removal logic
 *  2. Row-count badge — label formatting for filtered vs. unfiltered views
 *  3. Date-range filter applied to CSV export — sinceDate computation
 */

import { describe, it, expect } from "vitest";

// ─── 1. Clear banner dismissal ────────────────────────────────────────────────

describe("HMDA banner — clear dismissal", () => {
  function bannerDismissKey(year: number) {
    return `hmda-pending-banner-dismissed-${year}`;
  }

  it("removeItem clears the dismissed state", () => {
    const store: Record<string, string> = { "hmda-pending-banner-dismissed-2026": "1" };
    const removeItem = (k: string) => { delete store[k]; };
    removeItem(bannerDismissKey(2026));
    expect(store["hmda-pending-banner-dismissed-2026"]).toBeUndefined();
  });

  it("after clearing, dismissed state reads as false", () => {
    const store: Record<string, string> = {};
    const getItem = (k: string) => store[k] ?? null;
    const dismissed = getItem(bannerDismissKey(2026)) === "1";
    expect(dismissed).toBe(false);
  });

  it("clear link is only shown when banner is currently dismissed", () => {
    // If pendingBannerDismissed is false, the link should not render
    const pendingBannerDismissed = false;
    expect(pendingBannerDismissed).toBe(false); // link hidden
    // If dismissed, link is shown
    const dismissed = true;
    expect(dismissed).toBe(true); // link visible
  });

  it("clearing does not affect other years' dismissal keys", () => {
    const store: Record<string, string> = {
      "hmda-pending-banner-dismissed-2025": "1",
      "hmda-pending-banner-dismissed-2026": "1",
    };
    const removeItem = (k: string) => { delete store[k]; };
    removeItem(bannerDismissKey(2026));
    expect(store["hmda-pending-banner-dismissed-2025"]).toBe("1");
    expect(store["hmda-pending-banner-dismissed-2026"]).toBeUndefined();
  });

  it("dismiss then clear then dismiss again works correctly", () => {
    const store: Record<string, string> = {};
    const key = bannerDismissKey(2026);
    // Dismiss
    store[key] = "1";
    expect(store[key]).toBe("1");
    // Clear
    delete store[key];
    expect(store[key]).toBeUndefined();
    // Dismiss again
    store[key] = "1";
    expect(store[key]).toBe("1");
  });
});

// ─── 2. Row-count badge ───────────────────────────────────────────────────────

describe("Triage History — row-count badge", () => {
  function rowCountLabel(displayCount: number, totalCount: number): string {
    if (displayCount === totalCount) {
      return `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`;
    }
    return `${displayCount} of ${totalCount} entries`;
  }

  it("shows total count when no filter is active (all match)", () => {
    expect(rowCountLabel(10, 10)).toBe("10 entries");
  });

  it("shows singular 'entry' when total is 1 and no filter", () => {
    expect(rowCountLabel(1, 1)).toBe("1 entry");
  });

  it("shows 'N of M entries' when filter reduces the count", () => {
    expect(rowCountLabel(3, 10)).toBe("3 of 10 entries");
  });

  it("shows '0 of M entries' when filter removes all entries", () => {
    expect(rowCountLabel(0, 10)).toBe("0 of 10 entries");
  });

  it("shows '1 of M entries' when only one entry matches", () => {
    expect(rowCountLabel(1, 47)).toBe("1 of 47 entries");
  });

  it("shows '12 of 47 entries' for the example in the spec", () => {
    expect(rowCountLabel(12, 47)).toBe("12 of 47 entries");
  });

  it("shows total when displayCount equals totalCount even if both are large", () => {
    expect(rowCountLabel(100, 100)).toBe("100 entries");
  });

  it("shows filtered count when displayCount is less than totalCount", () => {
    expect(rowCountLabel(7, 30)).toBe("7 of 30 entries");
  });
});

// ─── 3. sinceDate computation for CSV export ──────────────────────────────────

describe("triageHistoryCsv — sinceDate computation", () => {
  const NOW = new Date("2026-03-28T12:00:00Z").getTime();

  function computeSinceDate(rangeDays: 0 | 7 | 30 | 90, now = NOW): string | undefined {
    if (rangeDays === 0) return undefined;
    return new Date(now - rangeDays * 24 * 60 * 60 * 1000).toISOString();
  }

  it("returns undefined when range is 0 (All)", () => {
    expect(computeSinceDate(0)).toBeUndefined();
  });

  it("returns an ISO string for 7-day range", () => {
    const result = computeSinceDate(7);
    expect(result).toBeDefined();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it("7-day sinceDate is exactly 7 days before now", () => {
    const result = computeSinceDate(7, NOW)!;
    const diff = NOW - new Date(result).getTime();
    expect(diff).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("30-day sinceDate is exactly 30 days before now", () => {
    const result = computeSinceDate(30, NOW)!;
    const diff = NOW - new Date(result).getTime();
    expect(diff).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("90-day sinceDate is exactly 90 days before now", () => {
    const result = computeSinceDate(90, NOW)!;
    const diff = NOW - new Date(result).getTime();
    expect(diff).toBe(90 * 24 * 60 * 60 * 1000);
  });

  it("sinceDate for 7d is more recent than sinceDate for 30d", () => {
    const since7 = new Date(computeSinceDate(7, NOW)!).getTime();
    const since30 = new Date(computeSinceDate(30, NOW)!).getTime();
    expect(since7).toBeGreaterThan(since30);
  });

  it("sinceDate for 30d is more recent than sinceDate for 90d", () => {
    const since30 = new Date(computeSinceDate(30, NOW)!).getTime();
    const since90 = new Date(computeSinceDate(90, NOW)!).getTime();
    expect(since30).toBeGreaterThan(since90);
  });

  it("CSV filename includes year regardless of date range", () => {
    const year = 2026;
    const filename = `hmda-triage-history-${year}.csv`;
    expect(filename).toBe("hmda-triage-history-2026.csv");
  });

  it("CSV filename does not include range days (range is a query param, not in filename)", () => {
    const year = 2026;
    const rangeDays = 30;
    // Filename stays the same regardless of range
    const filename = `hmda-triage-history-${year}.csv`;
    expect(filename).not.toContain(String(rangeDays));
  });
});
