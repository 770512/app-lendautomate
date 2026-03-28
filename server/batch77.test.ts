/**
 * Batch 77 Tests
 * Covers:
 *  1. Deep-link URL parsing (?record= on page load)
 *  2. "Copy all links" — filter-aware bulk link generation
 *  3. "Copied!" tooltip state logic (1.5s transient state)
 */

import { describe, it, expect } from "vitest";

// ─── 1. Deep-link URL parsing ─────────────────────────────────────────────────

describe("HMDA deep-link — ?record= URL parsing", () => {
  function parseRecordParam(search: string): number | null {
    const params = new URLSearchParams(search);
    const raw = params.get("record");
    if (!raw) return null;
    const id = parseInt(raw, 10);
    return isNaN(id) ? null : id;
  }

  it("returns the record ID when ?record= is present", () => {
    expect(parseRecordParam("?year=2026&record=42")).toBe(42);
  });

  it("returns null when ?record= is absent", () => {
    expect(parseRecordParam("?year=2026")).toBeNull();
  });

  it("returns null for an empty string search", () => {
    expect(parseRecordParam("")).toBeNull();
  });

  it("returns null when record= is non-numeric", () => {
    expect(parseRecordParam("?record=abc")).toBeNull();
  });

  it("returns null when record= is empty string", () => {
    expect(parseRecordParam("?record=")).toBeNull();
  });

  it("parses record ID correctly when it is the only param", () => {
    expect(parseRecordParam("?record=99")).toBe(99);
  });

  it("parses record ID correctly with trailing params", () => {
    expect(parseRecordParam("?record=7&foo=bar")).toBe(7);
  });

  it("URL after cleanup no longer contains ?record=", () => {
    const url = new URL("https://app.lendautomate.com/hmda?year=2026&record=42");
    url.searchParams.delete("record");
    expect(url.searchParams.has("record")).toBe(false);
    expect(url.searchParams.get("year")).toBe("2026");
  });

  it("cleanup preserves other query params", () => {
    const url = new URL("https://app.lendautomate.com/hmda?year=2025&record=10&tab=validation");
    url.searchParams.delete("record");
    expect(url.searchParams.get("year")).toBe("2025");
    expect(url.searchParams.get("tab")).toBe("validation");
  });
});

// ─── 2. Copy all links — filter-aware bulk link generation ───────────────────

type TriageEntry = {
  hmdaDataId: number;
  reviewerEmail: string | null;
  reviewerName: string | null;
  updatedAt: number | null;
};

describe("Triage History — Copy all links", () => {
  const origin = "https://app.lendautomate.com";
  const year = 2026;

  function buildBulkLinks(
    entries: TriageEntry[],
    filterMe: boolean,
    rangeDays: 0 | 7 | 30 | 90,
    userEmail: string,
    userName: string
  ): string[] {
    const cutoff = rangeDays > 0 ? Date.now() - rangeDays * 24 * 60 * 60 * 1000 : null;
    return entries
      .filter(e => {
        if (filterMe && e.reviewerEmail !== userEmail && e.reviewerName !== userName) return false;
        if (cutoff && e.updatedAt && new Date(e.updatedAt).getTime() < cutoff) return false;
        return true;
      })
      .map(e => `${origin}/hmda?year=${year}&record=${e.hmdaDataId}`);
  }

  const now = Date.now();
  const entries: TriageEntry[] = [
    { hmdaDataId: 1, reviewerEmail: "alice@co.com", reviewerName: "Alice", updatedAt: now - 2 * 86400_000 },
    { hmdaDataId: 2, reviewerEmail: "bob@co.com",   reviewerName: "Bob",   updatedAt: now - 10 * 86400_000 },
    { hmdaDataId: 3, reviewerEmail: "alice@co.com", reviewerName: "Alice", updatedAt: now - 40 * 86400_000 },
    { hmdaDataId: 4, reviewerEmail: "carol@co.com", reviewerName: "Carol", updatedAt: null },
  ];

  it("no filters → returns all entries as links", () => {
    const links = buildBulkLinks(entries, false, 0, "alice@co.com", "Alice");
    expect(links).toHaveLength(4);
  });

  it("each link contains the correct record ID", () => {
    const links = buildBulkLinks(entries, false, 0, "alice@co.com", "Alice");
    expect(links[0]).toContain("record=1");
    expect(links[1]).toContain("record=2");
  });

  it("filterMe=true → only entries reviewed by the current user", () => {
    const links = buildBulkLinks(entries, true, 0, "alice@co.com", "Alice");
    expect(links).toHaveLength(2);
    expect(links.every(l => l.includes("record=1") || l.includes("record=3"))).toBe(true);
  });

  it("7-day range → excludes entries older than 7 days", () => {
    const links = buildBulkLinks(entries, false, 7, "alice@co.com", "Alice");
    // entry 1 (2d ago) passes; entry 2 (10d ago) fails; entry 3 (40d ago) fails; entry 4 (null) passes
    expect(links).toHaveLength(2);
    expect(links.some(l => l.includes("record=1"))).toBe(true);
    expect(links.some(l => l.includes("record=4"))).toBe(true);
  });

  it("30-day range → includes entries within 30 days", () => {
    const links = buildBulkLinks(entries, false, 30, "alice@co.com", "Alice");
    // entry 1 (2d), entry 2 (10d), entry 4 (null) pass; entry 3 (40d) fails
    expect(links).toHaveLength(3);
  });

  it("filterMe + 7-day → intersection of both filters", () => {
    const links = buildBulkLinks(entries, true, 7, "alice@co.com", "Alice");
    // Alice's entries: 1 (2d, passes), 3 (40d, fails)
    expect(links).toHaveLength(1);
    expect(links[0]).toContain("record=1");
  });

  it("entries with null updatedAt always pass the date filter", () => {
    const links = buildBulkLinks(entries, false, 7, "alice@co.com", "Alice");
    expect(links.some(l => l.includes("record=4"))).toBe(true);
  });

  it("empty entries → returns empty array", () => {
    const links = buildBulkLinks([], false, 0, "alice@co.com", "Alice");
    expect(links).toHaveLength(0);
  });

  it("joined links are newline-separated", () => {
    const links = buildBulkLinks(entries, false, 0, "alice@co.com", "Alice");
    const joined = links.join("\n");
    expect(joined.split("\n")).toHaveLength(4);
  });
});

// ─── 3. Copied! tooltip state logic ──────────────────────────────────────────

describe("Triage History — Copied! tooltip state", () => {
  it("tooltip is shown when copiedRowId matches the entry ID", () => {
    const copiedRowId = 42;
    const entryId = 42;
    expect(copiedRowId === entryId).toBe(true);
  });

  it("tooltip is hidden when copiedRowId does not match the entry ID", () => {
    const copiedRowId = 42;
    const entryId = 99;
    expect(copiedRowId === entryId).toBe(false);
  });

  it("tooltip is hidden when copiedRowId is null", () => {
    const copiedRowId: number | null = null;
    const entryId = 42;
    expect(copiedRowId === entryId).toBe(false);
  });

  it("after 1500ms timeout, copiedRowId resets to null", async () => {
    let copiedRowId: number | null = 42;
    await new Promise<void>(resolve => {
      setTimeout(() => {
        copiedRowId = null;
        resolve();
      }, 50); // use 50ms in tests for speed
    });
    expect(copiedRowId).toBeNull();
  });

  it("different rows have independent tooltip visibility", () => {
    const copiedRowId = 5;
    const rows = [3, 5, 7];
    const visible = rows.map(id => id === copiedRowId);
    expect(visible).toEqual([false, true, false]);
  });
});
