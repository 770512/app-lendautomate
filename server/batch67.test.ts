/**
 * batch67.test.ts — Unit tests for Batch 67 features:
 *  1. "Resolve Selected" bulk action logic (only appears when ≥1 selected record has needs_correction)
 *  2. Filing year summary row totals (sum of recordCount, unique exporters)
 *  3. Note character counter behaviour (counter display, 500-char limit enforcement)
 */
import { describe, it, expect } from "vitest";

// ─── Types ────────────────────────────────────────────────────────────────────
type ReviewStatus = "pending" | "reviewed" | "needs_correction" | "approved";

interface HmdaRecord {
  id: number;
  reviewStatus: ReviewStatus | null;
}

interface ExportLogRow {
  id: number;
  userId: number;
  filingYear: number;
  recordCount: number | null;
  notes: string | null;
}

// ─── Feature 1: "Resolve Selected" button visibility logic ───────────────────
describe("Batch 67 — Resolve Selected button visibility", () => {
  const records: HmdaRecord[] = [
    { id: 1, reviewStatus: "needs_correction" },
    { id: 2, reviewStatus: "reviewed" },
    { id: 3, reviewStatus: "approved" },
    { id: 4, reviewStatus: "pending" },
    { id: 5, reviewStatus: null },
  ];

  function shouldShowResolveButton(selectedIds: Set<number>, allRecs: HmdaRecord[]): boolean {
    return Array.from(selectedIds).some(id => {
      const rec = allRecs.find(r => r.id === id);
      return rec?.reviewStatus === "needs_correction";
    });
  }

  it("shows Resolve Selected when at least one selected record is needs_correction", () => {
    const selected = new Set([1, 2]);
    expect(shouldShowResolveButton(selected, records)).toBe(true);
  });

  it("hides Resolve Selected when no selected record is needs_correction", () => {
    const selected = new Set([2, 3]);
    expect(shouldShowResolveButton(selected, records)).toBe(false);
  });

  it("hides Resolve Selected when only pending records are selected", () => {
    const selected = new Set([4, 5]);
    expect(shouldShowResolveButton(selected, records)).toBe(false);
  });

  it("shows Resolve Selected when only the needs_correction record is selected", () => {
    const selected = new Set([1]);
    expect(shouldShowResolveButton(selected, records)).toBe(true);
  });

  it("hides Resolve Selected when selection is empty", () => {
    const selected = new Set<number>();
    expect(shouldShowResolveButton(selected, records)).toBe(false);
  });

  it("clicking Resolve Selected sets bulkStatusTarget to 'reviewed'", () => {
    // Simulates the onClick handler
    let bulkStatusTarget: ReviewStatus = "pending";
    const handleResolveSelected = () => { bulkStatusTarget = "reviewed"; };
    handleResolveSelected();
    expect(bulkStatusTarget).toBe("reviewed");
  });
});

// ─── Feature 2: Filing year summary row totals ───────────────────────────────
describe("Batch 67 — Filing year summary row", () => {
  const exportRows: ExportLogRow[] = [
    { id: 1, userId: 10, filingYear: 2024, recordCount: 150, notes: null },
    { id: 2, userId: 10, filingYear: 2024, recordCount: 200, notes: "Final filing" },
    { id: 3, userId: 11, filingYear: 2024, recordCount: 75,  notes: null },
    { id: 4, userId: 12, filingYear: 2023, recordCount: 300, notes: null },
  ];

  function computeSummary(rows: ExportLogRow[]) {
    const totalRecords = rows.reduce((s, r) => s + (r.recordCount ?? 0), 0);
    const uniqueExporters = new Set(rows.map(r => r.userId)).size;
    const totalExports = rows.length;
    return { totalRecords, uniqueExporters, totalExports };
  }

  it("computes correct total records for 2024", () => {
    const rows2024 = exportRows.filter(r => r.filingYear === 2024);
    const { totalRecords } = computeSummary(rows2024);
    expect(totalRecords).toBe(425); // 150 + 200 + 75
  });

  it("computes correct unique exporters for 2024", () => {
    const rows2024 = exportRows.filter(r => r.filingYear === 2024);
    const { uniqueExporters } = computeSummary(rows2024);
    expect(uniqueExporters).toBe(2); // userId 10 and 11
  });

  it("computes correct total exports for 2024", () => {
    const rows2024 = exportRows.filter(r => r.filingYear === 2024);
    const { totalExports } = computeSummary(rows2024);
    expect(totalExports).toBe(3);
  });

  it("computes correct totals for all years", () => {
    const { totalRecords, uniqueExporters, totalExports } = computeSummary(exportRows);
    expect(totalRecords).toBe(725);   // 150+200+75+300
    expect(uniqueExporters).toBe(3);  // 10, 11, 12
    expect(totalExports).toBe(4);
  });

  it("handles null recordCount gracefully (treats as 0)", () => {
    const rows: ExportLogRow[] = [
      { id: 1, userId: 1, filingYear: 2024, recordCount: null, notes: null },
      { id: 2, userId: 2, filingYear: 2024, recordCount: 100, notes: null },
    ];
    const { totalRecords } = computeSummary(rows);
    expect(totalRecords).toBe(100);
  });

  it("shows summary row only when totalCount > 0", () => {
    const shouldShow = (totalCount: number) => totalCount > 0;
    expect(shouldShow(0)).toBe(false);
    expect(shouldShow(1)).toBe(true);
    expect(shouldShow(25)).toBe(true);
  });
});

// ─── Feature 3: Note character counter ───────────────────────────────────────
describe("Batch 67 — Note character counter", () => {
  const NOTE_MAX = 500;

  function getCounterState(draft: string) {
    const length = draft.length;
    const remaining = NOTE_MAX - length;
    const nearLimit = remaining <= 50;
    return { length, remaining, nearLimit, display: `${length} / ${NOTE_MAX}` };
  }

  function enforceLimit(input: string): string {
    return input.slice(0, NOTE_MAX);
  }

  it("shows 0 / 500 for empty draft", () => {
    expect(getCounterState("").display).toBe("0 / 500");
  });

  it("shows correct count for non-empty draft", () => {
    const draft = "Pre-submission dry run";
    expect(getCounterState(draft).display).toBe(`${draft.length} / 500`);
  });

  it("is not nearLimit when 100 chars remain", () => {
    const draft = "a".repeat(400);
    expect(getCounterState(draft).nearLimit).toBe(false);
  });

  it("is nearLimit when exactly 50 chars remain", () => {
    const draft = "a".repeat(450);
    expect(getCounterState(draft).nearLimit).toBe(true);
  });

  it("is nearLimit when 1 char remains", () => {
    const draft = "a".repeat(499);
    expect(getCounterState(draft).nearLimit).toBe(true);
  });

  it("enforces 500-char limit by slicing input", () => {
    const over = "a".repeat(600);
    expect(enforceLimit(over).length).toBe(500);
  });

  it("does not truncate input under the limit", () => {
    const under = "a".repeat(300);
    expect(enforceLimit(under).length).toBe(300);
  });

  it("shows 500 / 500 at the limit", () => {
    const draft = "a".repeat(500);
    expect(getCounterState(draft).display).toBe("500 / 500");
    expect(getCounterState(draft).remaining).toBe(0);
  });
});
