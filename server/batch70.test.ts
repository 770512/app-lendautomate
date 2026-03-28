/**
 * Batch 70 tests
 * 1. pendingReviewCount breakdown (pendingCount + needsCorrectionCount)
 * 2. Review Complete banner — Jump to Annual Filing / Mark all as Reviewed logic
 * 3. Amber sidebar badge tooltip breakdown
 */

import { describe, it, expect } from "vitest";

// ─── 1. pendingReviewCount breakdown ─────────────────────────────────────────

type ReviewRow = { hmdaDataId: number; reviewStatus: string };

function computePendingBreakdown(ids: number[], reviewRows: ReviewRow[]) {
  const reviewedSet = new Set(
    reviewRows
      .filter(r => r.reviewStatus === "reviewed" || r.reviewStatus === "approved")
      .map(r => r.hmdaDataId)
  );
  const needsCorrectionSet = new Set(
    reviewRows
      .filter(r => r.reviewStatus === "needs_correction")
      .map(r => r.hmdaDataId)
  );

  const pendingCount = ids.filter(id => {
    if (reviewedSet.has(id)) return false;
    if (needsCorrectionSet.has(id)) return false;
    return true;
  }).length;

  const needsCorrectionCount = ids.filter(id => needsCorrectionSet.has(id)).length;
  const totalPending = pendingCount + needsCorrectionCount;

  return { count: totalPending, pendingCount, needsCorrectionCount };
}

describe("Batch 70 — pendingReviewCount breakdown", () => {
  it("returns correct breakdown when all are pending (no review rows)", () => {
    const result = computePendingBreakdown([1, 2, 3], []);
    expect(result.count).toBe(3);
    expect(result.pendingCount).toBe(3);
    expect(result.needsCorrectionCount).toBe(0);
  });

  it("separates needs_correction from pending", () => {
    const result = computePendingBreakdown(
      [1, 2, 3, 4],
      [
        { hmdaDataId: 1, reviewStatus: "needs_correction" },
        { hmdaDataId: 2, reviewStatus: "needs_correction" },
        { hmdaDataId: 3, reviewStatus: "reviewed" },
      ]
    );
    expect(result.count).toBe(3); // 2 NC + 1 pending (id=4)
    expect(result.pendingCount).toBe(1);
    expect(result.needsCorrectionCount).toBe(2);
  });

  it("returns zero breakdown when all reviewed or approved", () => {
    const result = computePendingBreakdown(
      [1, 2],
      [
        { hmdaDataId: 1, reviewStatus: "reviewed" },
        { hmdaDataId: 2, reviewStatus: "approved" },
      ]
    );
    expect(result.count).toBe(0);
    expect(result.pendingCount).toBe(0);
    expect(result.needsCorrectionCount).toBe(0);
  });

  it("handles mixed statuses correctly", () => {
    const result = computePendingBreakdown(
      [1, 2, 3, 4, 5],
      [
        { hmdaDataId: 1, reviewStatus: "reviewed" },
        { hmdaDataId: 2, reviewStatus: "approved" },
        { hmdaDataId: 3, reviewStatus: "needs_correction" },
        { hmdaDataId: 4, reviewStatus: "pending" },
        // id=5 has no row → defaults to pending
      ]
    );
    expect(result.count).toBe(3); // 1 NC + 2 pending (ids 4 and 5)
    expect(result.pendingCount).toBe(2);
    expect(result.needsCorrectionCount).toBe(1);
  });

  it("returns zeros for empty ids list", () => {
    const result = computePendingBreakdown([], []);
    expect(result.count).toBe(0);
    expect(result.pendingCount).toBe(0);
    expect(result.needsCorrectionCount).toBe(0);
  });
});

// ─── 2. Review Complete banner logic ─────────────────────────────────────────

type ReviewStatusMap = Record<number, string | undefined>;

function isReviewComplete(visibleIds: number[], statusMap: ReviewStatusMap): boolean {
  if (visibleIds.length === 0) return false;
  return visibleIds.every(id => {
    const rs = statusMap[id];
    return rs === "reviewed" || rs === "approved";
  });
}

function getUnreviewedVisibleIds(visibleIds: number[], statusMap: ReviewStatusMap): number[] {
  return visibleIds.filter(id => {
    const rs = statusMap[id];
    return rs !== "reviewed" && rs !== "approved";
  });
}

describe("Batch 70 — Review Complete banner", () => {
  it("shows banner when all visible records are reviewed or approved", () => {
    expect(isReviewComplete([1, 2, 3], { 1: "reviewed", 2: "approved", 3: "reviewed" })).toBe(true);
  });

  it("does not show banner when any record is pending", () => {
    expect(isReviewComplete([1, 2], { 1: "reviewed", 2: "pending" })).toBe(false);
  });

  it("does not show banner when any record is needs_correction", () => {
    expect(isReviewComplete([1, 2], { 1: "reviewed", 2: "needs_correction" })).toBe(false);
  });

  it("does not show banner for empty visible list", () => {
    expect(isReviewComplete([], {})).toBe(false);
  });

  it("getUnreviewedVisibleIds returns empty when all reviewed", () => {
    const ids = getUnreviewedVisibleIds([1, 2], { 1: "reviewed", 2: "approved" });
    expect(ids).toHaveLength(0);
  });

  it("getUnreviewedVisibleIds returns pending/NC records", () => {
    const ids = getUnreviewedVisibleIds([1, 2, 3], { 1: "reviewed", 2: "pending", 3: "needs_correction" });
    expect(ids).toEqual([2, 3]);
  });

  it("Mark all as Reviewed button is hidden when unreviewedVisibleIds is empty", () => {
    const unreviewedIds = getUnreviewedVisibleIds([1, 2], { 1: "reviewed", 2: "approved" });
    expect(unreviewedIds.length > 0).toBe(false);
  });
});

// ─── 3. Amber badge tooltip breakdown text ────────────────────────────────────

function buildTooltipLines(pendingOnly: number, needsCorrection: number, total: number): string[] {
  const lines: string[] = [];
  if (pendingOnly > 0) lines.push(`${pendingOnly} Pending`);
  if (needsCorrection > 0) lines.push(`${needsCorrection} Needs Correction`);
  if (pendingOnly === 0 && needsCorrection === 0) {
    lines.push(`${total} HMDA record${total !== 1 ? "s" : ""} pending review`);
  }
  return lines;
}

describe("Batch 70 — Amber badge tooltip breakdown", () => {
  it("shows both lines when both pending and NC exist", () => {
    const lines = buildTooltipLines(3, 2, 5);
    expect(lines).toContain("3 Pending");
    expect(lines).toContain("2 Needs Correction");
    expect(lines).toHaveLength(2);
  });

  it("shows only Pending line when no NC records", () => {
    const lines = buildTooltipLines(4, 0, 4);
    expect(lines).toEqual(["4 Pending"]);
  });

  it("shows only Needs Correction line when no pure pending records", () => {
    const lines = buildTooltipLines(0, 3, 3);
    expect(lines).toEqual(["3 Needs Correction"]);
  });

  it("falls back to generic text when both are zero (edge case)", () => {
    const lines = buildTooltipLines(0, 0, 5);
    expect(lines).toEqual(["5 HMDA records pending review"]);
  });

  it("uses singular form for single record", () => {
    const lines = buildTooltipLines(0, 0, 1);
    expect(lines).toEqual(["1 HMDA record pending review"]);
  });
});
