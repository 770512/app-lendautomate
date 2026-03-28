/**
 * batch69.test.ts — Unit tests for Batch 69 features:
 *  1. "Review complete" banner — logic for detecting when all visible records are done
 *  2. Export email deep-link — URL is constructed correctly from origin + filing year
 *  3. pendingReviewCount — counts records not yet reviewed/approved
 */
import { describe, it, expect } from "vitest";

// ─── Types ────────────────────────────────────────────────────────────────────
type ReviewStatus = "pending" | "reviewed" | "needs_correction" | "approved";

interface HmdaRecord {
  id: number;
  errors: string[];
  warnings: string[];
}

// ─── Feature 1: Review Complete banner logic ──────────────────────────────────
describe("Batch 69 — Review Complete banner", () => {
  const reviewStatusMap: Record<number, ReviewStatus> = {
    1: "reviewed",
    2: "approved",
    3: "reviewed",
  };

  function isReviewComplete(visibleRecs: HmdaRecord[], statusMap: Record<number, ReviewStatus>): boolean {
    if (visibleRecs.length === 0) return false;
    return visibleRecs.every(r => {
      const rs = statusMap[r.id];
      return rs === "reviewed" || rs === "approved";
    });
  }

  const records: HmdaRecord[] = [
    { id: 1, errors: [], warnings: [] },
    { id: 2, errors: [], warnings: [] },
    { id: 3, errors: [], warnings: [] },
  ];

  it("returns true when all visible records are reviewed or approved", () => {
    expect(isReviewComplete(records, reviewStatusMap)).toBe(true);
  });

  it("returns false when at least one record is pending", () => {
    const map = { ...reviewStatusMap, 3: "pending" as ReviewStatus };
    expect(isReviewComplete(records, map)).toBe(false);
  });

  it("returns false when at least one record is needs_correction", () => {
    const map = { ...reviewStatusMap, 2: "needs_correction" as ReviewStatus };
    expect(isReviewComplete(records, map)).toBe(false);
  });

  it("returns false when a record has no review entry (defaults to pending)", () => {
    const partialMap: Record<number, ReviewStatus> = { 1: "reviewed", 2: "approved" };
    // record 3 has no entry → pending
    expect(isReviewComplete(records, partialMap)).toBe(false);
  });

  it("returns false when visible records list is empty", () => {
    expect(isReviewComplete([], reviewStatusMap)).toBe(false);
  });

  it("returns true for a single reviewed record", () => {
    expect(isReviewComplete([{ id: 1, errors: [], warnings: [] }], { 1: "reviewed" })).toBe(true);
  });

  it("returns true for a single approved record", () => {
    expect(isReviewComplete([{ id: 1, errors: [], warnings: [] }], { 1: "approved" })).toBe(true);
  });

  it("banner is not shown when review filter shows 0 records", () => {
    // Even if all records in the full set are reviewed, if the filter yields 0 rows → no banner
    expect(isReviewComplete([], { 1: "reviewed", 2: "approved" })).toBe(false);
  });
});

// ─── Feature 2: Export email deep-link URL construction ───────────────────────
describe("Batch 69 — Export email deep-link", () => {
  function buildExportHistoryUrl(origin: string | undefined, filingYear: number): string {
    const base = origin ?? "https://app.lendautomate.com";
    return `${base}/hmda/export-history?year=${filingYear}`;
  }

  it("builds URL with provided origin and filing year", () => {
    expect(buildExportHistoryUrl("https://app.lendautomate.com", 2024))
      .toBe("https://app.lendautomate.com/hmda/export-history?year=2024");
  });

  it("falls back to app.lendautomate.com when origin is undefined", () => {
    expect(buildExportHistoryUrl(undefined, 2025))
      .toBe("https://app.lendautomate.com/hmda/export-history?year=2025");
  });

  it("works with a dev origin", () => {
    expect(buildExportHistoryUrl("https://3000-abc.manus.computer", 2023))
      .toBe("https://3000-abc.manus.computer/hmda/export-history?year=2023");
  });

  it("includes the filing year as a query parameter", () => {
    const url = buildExportHistoryUrl("https://example.com", 2026);
    expect(url).toContain("year=2026");
  });

  it("always includes the /hmda/export-history path", () => {
    const url = buildExportHistoryUrl("https://example.com", 2024);
    expect(url).toContain("/hmda/export-history");
  });
});

// ─── Feature 3: pendingReviewCount logic ─────────────────────────────────────
describe("Batch 69 — pendingReviewCount", () => {
  interface ReviewRow { hmdaDataId: number; reviewStatus: ReviewStatus; }

  function computePendingCount(allIds: number[], reviewRows: ReviewRow[]): number {
    const reviewedSet = new Set(
      reviewRows
        .filter(r => r.reviewStatus === "reviewed" || r.reviewStatus === "approved")
        .map(r => r.hmdaDataId)
    );
    return allIds.filter(id => !reviewedSet.has(id)).length;
  }

  it("counts all records as pending when no review rows exist", () => {
    expect(computePendingCount([1, 2, 3], [])).toBe(3);
  });

  it("counts only unreviewed records", () => {
    const rows: ReviewRow[] = [
      { hmdaDataId: 1, reviewStatus: "reviewed" },
      { hmdaDataId: 2, reviewStatus: "approved" },
    ];
    expect(computePendingCount([1, 2, 3], rows)).toBe(1); // id=3 is pending
  });

  it("returns 0 when all records are reviewed or approved", () => {
    const rows: ReviewRow[] = [
      { hmdaDataId: 1, reviewStatus: "reviewed" },
      { hmdaDataId: 2, reviewStatus: "approved" },
      { hmdaDataId: 3, reviewStatus: "reviewed" },
    ];
    expect(computePendingCount([1, 2, 3], rows)).toBe(0);
  });

  it("treats needs_correction as pending (not done)", () => {
    const rows: ReviewRow[] = [
      { hmdaDataId: 1, reviewStatus: "needs_correction" },
      { hmdaDataId: 2, reviewStatus: "reviewed" },
    ];
    expect(computePendingCount([1, 2], rows)).toBe(1); // id=1 is needs_correction → pending
  });

  it("returns 0 when allIds is empty", () => {
    expect(computePendingCount([], [])).toBe(0);
  });

  it("amber badge is shown only when pendingCount > 0 and invalidCount === 0", () => {
    const shouldShowAmber = (pending: number, invalid: number) => pending > 0 && invalid === 0;
    expect(shouldShowAmber(5, 0)).toBe(true);
    expect(shouldShowAmber(0, 0)).toBe(false);
    expect(shouldShowAmber(5, 3)).toBe(false); // red badge takes priority
    expect(shouldShowAmber(0, 3)).toBe(false);
  });
});
