/**
 * Batch 72 Tests — pure logic, no DB calls (mirrors batch70 pattern)
 * 1. listTriageHistoryByYear — tenant-scoped filter logic
 * 2. listTriageHistory (per-record) — hmdaDataId filter logic
 * 3. pendingReviewCount breakdown with triage history context
 * 4. Dashboard HMDA pending count card data shape
 */
import { describe, it, expect } from "vitest";

// ─── Types ────────────────────────────────────────────────────────────────────
type ReviewEntry = {
  id: number;
  tenantId: number;
  hmdaDataId: number;
  reviewStatus: string;
  notes: string | null;
  reviewerName: string | null;
  applicationNumber: string | null;
};

// ─── Helpers that mirror server procedure logic ───────────────────────────────
function filterTriageHistoryByYear(
  entries: ReviewEntry[],
  tenantId: number,
  hmdaIds: number[],
): ReviewEntry[] {
  return entries.filter(e => e.tenantId === tenantId && hmdaIds.includes(e.hmdaDataId));
}

function filterTriageHistoryByRecord(
  entries: ReviewEntry[],
  tenantId: number,
  hmdaDataId: number,
): ReviewEntry[] {
  return entries.filter(e => e.tenantId === tenantId && e.hmdaDataId === hmdaDataId);
}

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
  return { count: pendingCount + needsCorrectionCount, pendingCount, needsCorrectionCount };
}

// ─── Sample data ──────────────────────────────────────────────────────────────
const TENANT_A = 1;
const TENANT_B = 2;
const HMDA_IDS_YEAR = [10, 11, 12];

const sampleEntries: ReviewEntry[] = [
  { id: 1, tenantId: TENANT_A, hmdaDataId: 10, reviewStatus: "reviewed", notes: "OK", reviewerName: "Alice", applicationNumber: "APP-001" },
  { id: 2, tenantId: TENANT_A, hmdaDataId: 11, reviewStatus: "needs_correction", notes: "Missing census tract", reviewerName: "Bob", applicationNumber: "APP-002" },
  { id: 3, tenantId: TENANT_A, hmdaDataId: 12, reviewStatus: "pending", notes: null, reviewerName: null, applicationNumber: "APP-003" },
  { id: 4, tenantId: TENANT_B, hmdaDataId: 10, reviewStatus: "reviewed", notes: "Different tenant", reviewerName: "Carol", applicationNumber: "APP-001" },
];

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("listTriageHistoryByYear", () => {
  it("returns only entries for the correct tenant and year's hmdaIds", () => {
    const result = filterTriageHistoryByYear(sampleEntries, TENANT_A, HMDA_IDS_YEAR);
    expect(result.length).toBe(3);
    result.forEach(e => expect(e.tenantId).toBe(TENANT_A));
  });

  it("excludes entries from other tenants", () => {
    const result = filterTriageHistoryByYear(sampleEntries, TENANT_A, HMDA_IDS_YEAR);
    const tenantBEntries = result.filter(e => e.tenantId === TENANT_B);
    expect(tenantBEntries.length).toBe(0);
  });

  it("returns empty array when no hmdaIds match", () => {
    const result = filterTriageHistoryByYear(sampleEntries, TENANT_A, [999, 1000]);
    expect(result.length).toBe(0);
  });

  it("preserves applicationNumber in each entry", () => {
    const result = filterTriageHistoryByYear(sampleEntries, TENANT_A, HMDA_IDS_YEAR);
    const appNumbers = result.map(e => e.applicationNumber);
    expect(appNumbers).toContain("APP-001");
    expect(appNumbers).toContain("APP-002");
  });
});

describe("listTriageHistory (per-record)", () => {
  it("returns only entries for the specified hmdaDataId", () => {
    const result = filterTriageHistoryByRecord(sampleEntries, TENANT_A, 10);
    expect(result.length).toBe(1);
    expect(result[0].hmdaDataId).toBe(10);
    expect(result[0].reviewStatus).toBe("reviewed");
  });

  it("returns empty array for a record with no history", () => {
    const result = filterTriageHistoryByRecord(sampleEntries, TENANT_A, 9999);
    expect(result.length).toBe(0);
  });

  it("does not return entries from a different tenant for the same hmdaDataId", () => {
    const result = filterTriageHistoryByRecord(sampleEntries, TENANT_A, 10);
    result.forEach(e => expect(e.tenantId).toBe(TENANT_A));
  });
});

describe("pendingReviewCount breakdown with triage context", () => {
  it("counts needs_correction separately from pending", () => {
    const reviewRows: ReviewRow[] = [
      { hmdaDataId: 10, reviewStatus: "reviewed" },
      { hmdaDataId: 11, reviewStatus: "needs_correction" },
    ];
    const result = computePendingBreakdown([10, 11, 12], reviewRows);
    expect(result.pendingCount).toBe(1);  // id 12 has no row
    expect(result.needsCorrectionCount).toBe(1);  // id 11
    expect(result.count).toBe(2);
  });

  it("returns zero when all records are reviewed or approved", () => {
    const reviewRows: ReviewRow[] = [
      { hmdaDataId: 10, reviewStatus: "reviewed" },
      { hmdaDataId: 11, reviewStatus: "approved" },
      { hmdaDataId: 12, reviewStatus: "reviewed" },
    ];
    const result = computePendingBreakdown([10, 11, 12], reviewRows);
    expect(result.count).toBe(0);
    expect(result.pendingCount).toBe(0);
    expect(result.needsCorrectionCount).toBe(0);
  });

  it("treats records with no review row as pending", () => {
    const result = computePendingBreakdown([10, 11, 12], []);
    expect(result.pendingCount).toBe(3);
    expect(result.needsCorrectionCount).toBe(0);
  });
});

describe("Dashboard HMDA pending count card", () => {
  it("formats description correctly when there are pending items", () => {
    const hmdaPendingReview = { count: 5, pendingCount: 3, needsCorrectionCount: 2 };
    const description = hmdaPendingReview.count > 0
      ? `${hmdaPendingReview.pendingCount} pending · ${hmdaPendingReview.needsCorrectionCount} needs correction`
      : `All ${new Date().getFullYear()} HMDA records reviewed`;
    expect(description).toBe("3 pending · 2 needs correction");
  });

  it("formats description correctly when all records are reviewed", () => {
    const hmdaPendingReview = { count: 0, pendingCount: 0, needsCorrectionCount: 0 };
    const year = 2025;
    const description = hmdaPendingReview.count > 0
      ? `${hmdaPendingReview.pendingCount} pending · ${hmdaPendingReview.needsCorrectionCount} needs correction`
      : `All ${year} HMDA records reviewed`;
    expect(description).toBe("All 2025 HMDA records reviewed");
  });

  it("card color is amber when there are pending items", () => {
    const count = 3;
    const color = count > 0 ? "text-amber-600" : "text-slate-400";
    expect(color).toBe("text-amber-600");
  });

  it("card color is slate when all reviewed", () => {
    const count = 0;
    const color = count > 0 ? "text-amber-600" : "text-slate-400";
    expect(color).toBe("text-slate-400");
  });
});
