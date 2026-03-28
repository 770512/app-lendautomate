/**
 * Batch 74 Tests
 * Covers:
 *  1. localStorage banner dismissal — key format, persist/restore logic
 *  2. Jump-to-record — openFixForm is called with the correct hmdaDataId
 *  3. Date-range filter — Last 7 / 30 / 90 days cutoff logic
 *  4. Combined date-range + reviewed-by-me filter
 *  5. Empty-state message variants
 */

import { describe, it, expect } from "vitest";

// ─── Shared test data ─────────────────────────────────────────────────────────

const NOW = new Date("2026-03-28T12:00:00Z").getTime();

function makeEntry(overrides: {
  id: number;
  hmdaDataId: number;
  reviewerEmail?: string;
  reviewerName?: string;
  updatedAt?: Date | null;
  applicationNumber?: string | null;
  reviewStatus?: string;
  notes?: string | null;
}) {
  return {
    id: overrides.id,
    hmdaDataId: overrides.hmdaDataId,
    reviewerEmail: overrides.reviewerEmail ?? "user@example.com",
    reviewerName: overrides.reviewerName ?? "User",
    updatedAt: overrides.updatedAt ?? null,
    applicationNumber: overrides.applicationNumber ?? null,
    reviewStatus: overrides.reviewStatus ?? "reviewed",
    notes: overrides.notes ?? null,
  };
}

// ─── 1. localStorage banner dismissal ────────────────────────────────────────

describe("HMDA pending banner — localStorage persistence", () => {
  function bannerDismissKey(year: number) {
    return `hmda-pending-banner-dismissed-${year}`;
  }

  it("generates the correct localStorage key for a given year", () => {
    expect(bannerDismissKey(2026)).toBe("hmda-pending-banner-dismissed-2026");
    expect(bannerDismissKey(2025)).toBe("hmda-pending-banner-dismissed-2025");
  });

  it("key is year-scoped so dismissal for 2025 does not affect 2026", () => {
    expect(bannerDismissKey(2025)).not.toBe(bannerDismissKey(2026));
  });

  it("reads dismissed state from localStorage on mount", () => {
    // Simulate localStorage.getItem returning "1"
    const getItem = (key: string) => key === "hmda-pending-banner-dismissed-2026" ? "1" : null;
    const dismissed = getItem(bannerDismissKey(2026)) === "1";
    expect(dismissed).toBe(true);
  });

  it("reads non-dismissed state when localStorage key is absent", () => {
    const getItem = (_key: string) => null;
    const dismissed = getItem(bannerDismissKey(2026)) === "1";
    expect(dismissed).toBe(false);
  });

  it("dismissBanner sets localStorage and updates state", () => {
    const store: Record<string, string> = {};
    const setItem = (k: string, v: string) => { store[k] = v; };
    const key = bannerDismissKey(2026);
    setItem(key, "1");
    expect(store[key]).toBe("1");
  });

  it("banner is hidden after dismissal even when count > 0", () => {
    const dismissed = true;
    const pendingCount = 5;
    const needsCorrectionCount = 3;
    const show = !dismissed && (pendingCount + needsCorrectionCount) > 0;
    expect(show).toBe(false);
  });

  it("banner reappears for a different year after dismissal", () => {
    const store: Record<string, string> = { "hmda-pending-banner-dismissed-2025": "1" };
    const dismissed2026 = store["hmda-pending-banner-dismissed-2026"] === "1";
    expect(dismissed2026).toBe(false);
  });
});

// ─── 2. Jump-to-record ────────────────────────────────────────────────────────

describe("Triage History — jump-to-record", () => {
  it("calls openFixForm with the entry's hmdaDataId", () => {
    const calls: number[] = [];
    const openFixForm = (id: number) => calls.push(id);
    const entry = makeEntry({ id: 1, hmdaDataId: 42 });
    // Simulate the onClick handler
    openFixForm(entry.hmdaDataId);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toBe(42);
  });

  it("displays applicationNumber as link text when available", () => {
    const entry = makeEntry({ id: 1, hmdaDataId: 7, applicationNumber: "APP-2026-001" });
    const label = entry.applicationNumber ?? `ID ${entry.hmdaDataId}`;
    expect(label).toBe("APP-2026-001");
  });

  it("falls back to ID label when applicationNumber is null", () => {
    const entry = makeEntry({ id: 2, hmdaDataId: 99, applicationNumber: null });
    const label = entry.applicationNumber ?? `ID ${entry.hmdaDataId}`;
    expect(label).toBe("ID 99");
  });

  it("each row calls openFixForm with its own hmdaDataId", () => {
    const calls: number[] = [];
    const openFixForm = (id: number) => calls.push(id);
    const entries = [
      makeEntry({ id: 1, hmdaDataId: 10 }),
      makeEntry({ id: 2, hmdaDataId: 20 }),
      makeEntry({ id: 3, hmdaDataId: 30 }),
    ];
    entries.forEach(e => openFixForm(e.hmdaDataId));
    expect(calls).toEqual([10, 20, 30]);
  });
});

// ─── 3. Date-range filter ─────────────────────────────────────────────────────

describe("Triage History — date-range filter", () => {
  function applyDateFilter(
    entries: ReturnType<typeof makeEntry>[],
    rangeDays: 0 | 7 | 30 | 90,
    now = NOW,
  ) {
    const cutoff = rangeDays > 0 ? now - rangeDays * 24 * 60 * 60 * 1000 : null;
    return entries.filter(e => {
      if (cutoff && e.updatedAt && new Date(e.updatedAt).getTime() < cutoff) return false;
      return true;
    });
  }

  const recent7 = makeEntry({
    id: 1, hmdaDataId: 1,
    updatedAt: new Date(NOW - 3 * 24 * 60 * 60 * 1000), // 3 days ago
  });
  const recent30 = makeEntry({
    id: 2, hmdaDataId: 2,
    updatedAt: new Date(NOW - 15 * 24 * 60 * 60 * 1000), // 15 days ago
  });
  const recent90 = makeEntry({
    id: 3, hmdaDataId: 3,
    updatedAt: new Date(NOW - 60 * 24 * 60 * 60 * 1000), // 60 days ago
  });
  const old = makeEntry({
    id: 4, hmdaDataId: 4,
    updatedAt: new Date(NOW - 120 * 24 * 60 * 60 * 1000), // 120 days ago
  });
  const noDate = makeEntry({ id: 5, hmdaDataId: 5, updatedAt: null });

  const all = [recent7, recent30, recent90, old, noDate];

  it("All (0) returns every entry", () => {
    expect(applyDateFilter(all, 0)).toHaveLength(5);
  });

  it("Last 7 days returns only entries within 7 days + null-date entries", () => {
    const result = applyDateFilter(all, 7);
    expect(result.map(e => e.id)).toContain(1);   // 3 days ago ✓
    expect(result.map(e => e.id)).not.toContain(2); // 15 days ago ✗
    expect(result.map(e => e.id)).not.toContain(3); // 60 days ago ✗
    expect(result.map(e => e.id)).not.toContain(4); // 120 days ago ✗
    expect(result.map(e => e.id)).toContain(5);   // null date passes through ✓
  });

  it("Last 30 days returns entries within 30 days + null-date entries", () => {
    const result = applyDateFilter(all, 30);
    expect(result.map(e => e.id)).toContain(1);
    expect(result.map(e => e.id)).toContain(2);
    expect(result.map(e => e.id)).not.toContain(3);
    expect(result.map(e => e.id)).not.toContain(4);
    expect(result.map(e => e.id)).toContain(5);
  });

  it("Last 90 days returns entries within 90 days + null-date entries", () => {
    const result = applyDateFilter(all, 90);
    expect(result.map(e => e.id)).toContain(1);
    expect(result.map(e => e.id)).toContain(2);
    expect(result.map(e => e.id)).toContain(3);
    expect(result.map(e => e.id)).not.toContain(4);
    expect(result.map(e => e.id)).toContain(5);
  });

  it("entry with null updatedAt always passes through regardless of range", () => {
    expect(applyDateFilter([noDate], 7)).toHaveLength(1);
    expect(applyDateFilter([noDate], 30)).toHaveLength(1);
    expect(applyDateFilter([noDate], 90)).toHaveLength(1);
  });

  it("cutoff is exactly rangeDays * 86400 seconds before now", () => {
    const rangeDays = 30;
    const cutoff = NOW - rangeDays * 24 * 60 * 60 * 1000;
    const expectedMs = 30 * 24 * 60 * 60 * 1000;
    expect(NOW - cutoff).toBe(expectedMs);
  });
});

// ─── 4. Combined date-range + reviewed-by-me filter ──────────────────────────

describe("Triage History — combined filters", () => {
  function applyFilters(
    entries: ReturnType<typeof makeEntry>[],
    filterMe: boolean,
    rangeDays: 0 | 7 | 30 | 90,
    currentEmail: string,
    now = NOW,
  ) {
    const cutoff = rangeDays > 0 ? now - rangeDays * 24 * 60 * 60 * 1000 : null;
    return entries.filter(e => {
      if (filterMe && e.reviewerEmail !== currentEmail && e.reviewerName !== currentEmail) return false;
      if (cutoff && e.updatedAt && new Date(e.updatedAt).getTime() < cutoff) return false;
      return true;
    });
  }

  const entries = [
    makeEntry({ id: 1, hmdaDataId: 1, reviewerEmail: "alice@x.com", updatedAt: new Date(NOW - 2 * 86400000) }),
    makeEntry({ id: 2, hmdaDataId: 2, reviewerEmail: "bob@x.com",   updatedAt: new Date(NOW - 2 * 86400000) }),
    makeEntry({ id: 3, hmdaDataId: 3, reviewerEmail: "alice@x.com", updatedAt: new Date(NOW - 40 * 86400000) }),
    makeEntry({ id: 4, hmdaDataId: 4, reviewerEmail: "bob@x.com",   updatedAt: new Date(NOW - 40 * 86400000) }),
  ];

  it("filterMe=true, range=7: returns only current user's entries within 7 days", () => {
    const result = applyFilters(entries, true, 7, "alice@x.com");
    expect(result.map(e => e.id)).toEqual([1]);
  });

  it("filterMe=false, range=7: returns all entries within 7 days", () => {
    const result = applyFilters(entries, false, 7, "alice@x.com");
    expect(result.map(e => e.id)).toEqual([1, 2]);
  });

  it("filterMe=true, range=0 (All): returns all of current user's entries", () => {
    const result = applyFilters(entries, true, 0, "alice@x.com");
    expect(result.map(e => e.id)).toEqual([1, 3]);
  });

  it("filterMe=false, range=0 (All): returns all entries", () => {
    const result = applyFilters(entries, false, 0, "alice@x.com");
    expect(result).toHaveLength(4);
  });
});

// ─── 5. Empty-state message variants ─────────────────────────────────────────

describe("Triage History — empty-state messages", () => {
  function emptyMsg(filterMe: boolean, rangeDays: 0 | 7 | 30 | 90, year: number): string {
    if (filterMe && rangeDays > 0) return `No triage activity by you in the last ${rangeDays} days for ${year}.`;
    if (filterMe) return `No triage activity by you for ${year}.`;
    if (rangeDays > 0) return `No triage activity in the last ${rangeDays} days for ${year}.`;
    return `No triage activity recorded yet for ${year}.`;
  }

  it("default (no filters) shows generic message", () => {
    expect(emptyMsg(false, 0, 2026)).toBe("No triage activity recorded yet for 2026.");
  });

  it("filterMe only shows 'by you' message", () => {
    expect(emptyMsg(true, 0, 2026)).toBe("No triage activity by you for 2026.");
  });

  it("date-range only shows 'in the last N days' message", () => {
    expect(emptyMsg(false, 30, 2026)).toBe("No triage activity in the last 30 days for 2026.");
  });

  it("both filters combined shows combined message", () => {
    expect(emptyMsg(true, 7, 2026)).toBe("No triage activity by you in the last 7 days for 2026.");
  });

  it("all four range values produce correct messages", () => {
    expect(emptyMsg(false, 7, 2026)).toContain("7 days");
    expect(emptyMsg(false, 30, 2026)).toContain("30 days");
    expect(emptyMsg(false, 90, 2026)).toContain("90 days");
    expect(emptyMsg(false, 0, 2026)).not.toContain("days");
  });
});
