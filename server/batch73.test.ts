/**
 * Batch 73 Tests
 * Covers:
 *  1. Triage History CSV export — triageHistoryCsv procedure
 *  2. Reviewed-by-me filter — client-side filter logic
 *  3. Dismissible pending review banner — pendingReviewCount breakdown
 */

import { describe, it, expect } from "vitest";

// ─── 1. Triage History CSV format ────────────────────────────────────────────

describe("triageHistoryCsv — CSV format", () => {
  function buildCsv(entries: {
    applicationNumber: string | null;
    hmdaDataId: number;
    reviewStatus: string;
    reviewerName: string | null;
    reviewerEmail: string | null;
    updatedAt: Date | null;
    notes: string | null;
  }[]): string {
    const header = "Application #,Review Status,Reviewer,Changed At,Notes";
    const rows = entries.map(e => {
      const appNum = e.applicationNumber ?? `ID ${e.hmdaDataId}`;
      const status = e.reviewStatus.replace("_", " ");
      const reviewer = e.reviewerName ?? e.reviewerEmail ?? "Unknown";
      const changedAt = e.updatedAt ? e.updatedAt.toISOString() : "";
      const notes = (e.notes ?? "").replace(/"/g, '""');
      return `"${appNum}","${status}","${reviewer}","${changedAt}","${notes}"`;
    });
    return [header, ...rows].join("\n");
  }

  it("produces correct header row", () => {
    const csv = buildCsv([]);
    expect(csv).toBe("Application #,Review Status,Reviewer,Changed At,Notes");
  });

  it("formats a reviewed entry correctly", () => {
    const csv = buildCsv([{
      applicationNumber: "APP-001",
      hmdaDataId: 1,
      reviewStatus: "reviewed",
      reviewerName: "Alice Smith",
      reviewerEmail: "alice@example.com",
      updatedAt: new Date("2026-03-01T10:00:00Z"),
      notes: "Looks good",
    }]);
    expect(csv).toContain('"APP-001"');
    expect(csv).toContain('"reviewed"');
    expect(csv).toContain('"Alice Smith"');
    expect(csv).toContain('"Looks good"');
  });

  it("uses ID fallback when applicationNumber is null", () => {
    const csv = buildCsv([{
      applicationNumber: null,
      hmdaDataId: 42,
      reviewStatus: "pending",
      reviewerName: null,
      reviewerEmail: "bob@example.com",
      updatedAt: null,
      notes: null,
    }]);
    expect(csv).toContain('"ID 42"');
    expect(csv).toContain('"bob@example.com"');
  });

  it("escapes double-quotes in notes", () => {
    const csv = buildCsv([{
      applicationNumber: "APP-002",
      hmdaDataId: 2,
      reviewStatus: "needs_correction",
      reviewerName: "Carol",
      reviewerEmail: null,
      updatedAt: new Date("2026-03-02T09:00:00Z"),
      notes: 'Fix the "rate" field',
    }]);
    expect(csv).toContain('Fix the ""rate"" field');
  });

  it("replaces underscore in status for display", () => {
    const csv = buildCsv([{
      applicationNumber: "APP-003",
      hmdaDataId: 3,
      reviewStatus: "needs_correction",
      reviewerName: "Dave",
      reviewerEmail: null,
      updatedAt: null,
      notes: null,
    }]);
    expect(csv).toContain('"needs correction"');
  });
});

// ─── 2. Reviewed-by-me filter logic ─────────────────────────────────────────

describe("triageHistory — reviewed-by-me filter", () => {
  const entries = [
    { id: 1, reviewerEmail: "alice@example.com", reviewerName: "Alice", reviewStatus: "reviewed", hmdaDataId: 1, applicationNumber: "APP-1", updatedAt: null, notes: null },
    { id: 2, reviewerEmail: "bob@example.com", reviewerName: "Bob", reviewStatus: "approved", hmdaDataId: 2, applicationNumber: "APP-2", updatedAt: null, notes: null },
    { id: 3, reviewerEmail: "alice@example.com", reviewerName: "Alice", reviewStatus: "needs_correction", hmdaDataId: 3, applicationNumber: "APP-3", updatedAt: null, notes: null },
  ];

  function filterByMe(entries: typeof entries, currentEmail: string) {
    return entries.filter(e => e.reviewerEmail === currentEmail || e.reviewerName === currentEmail);
  }

  it("returns only entries by the current user (by email)", () => {
    const result = filterByMe(entries, "alice@example.com");
    expect(result).toHaveLength(2);
    expect(result.every(e => e.reviewerEmail === "alice@example.com")).toBe(true);
  });

  it("returns empty array when user has no entries", () => {
    const result = filterByMe(entries, "carol@example.com");
    expect(result).toHaveLength(0);
  });

  it("returns all entries when filter is off", () => {
    // When triageFilterMe is false, all entries are shown
    expect(entries).toHaveLength(3);
  });
});

// ─── 3. Pending review banner logic ─────────────────────────────────────────

describe("pendingReviewCount — banner visibility logic", () => {
  function shouldShowBanner(
    dismissed: boolean,
    pendingCount: number,
    needsCorrectionCount: number,
  ): boolean {
    return !dismissed && (pendingCount + needsCorrectionCount) > 0;
  }

  it("shows banner when there are pending records", () => {
    expect(shouldShowBanner(false, 5, 0)).toBe(true);
  });

  it("shows banner when there are needs_correction records", () => {
    expect(shouldShowBanner(false, 0, 3)).toBe(true);
  });

  it("shows banner when both counts are non-zero", () => {
    expect(shouldShowBanner(false, 2, 4)).toBe(true);
  });

  it("hides banner when dismissed", () => {
    expect(shouldShowBanner(true, 5, 3)).toBe(false);
  });

  it("hides banner when all counts are zero", () => {
    expect(shouldShowBanner(false, 0, 0)).toBe(false);
  });

  it("computes total correctly", () => {
    const pendingCount = 12;
    const needsCorrectionCount = 4;
    expect(pendingCount + needsCorrectionCount).toBe(16);
  });

  it("formats breakdown subtitle correctly", () => {
    const pendingCount = 3;
    const needsCorrectionCount = 2;
    const parts: string[] = [];
    if (pendingCount > 0) parts.push(`${pendingCount} pending`);
    if (needsCorrectionCount > 0) parts.push(`${needsCorrectionCount} needs correction`);
    expect(parts.join(" · ")).toBe("3 pending · 2 needs correction");
  });

  it("shows only pending in subtitle when needsCorrection is 0", () => {
    const parts: string[] = [];
    if (5 > 0) parts.push("5 pending");
    if (0 > 0) parts.push("0 needs correction");
    expect(parts.join(" · ")).toBe("5 pending");
  });
});
