/**
 * Tier 5 — Feature AV: Collections Bulk Close
 * TDD tests (RED phase) — service must not exist yet
 *
 * Business rule: close multiple collection cases in one operation; only open /
 * in_progress / promise_to_pay cases may be closed; skip already-closed cases;
 * return a per-case result summary.
 */
import { describe, it, expect } from "vitest";
import {
  computeBulkCollectionsClose,
  type BulkCollectionsCloseInput,
  type BulkCollectionsCloseResult,
} from "./services/collectionsBulkCloseService";

function makeCase(id: number, status: string, loanId = id * 10) {
  return { id, status, loanId, tenantId: 1 };
}

describe("collectionsBulkCloseService — computeBulkCollectionsClose", () => {
  it("closes all eligible open cases", () => {
    const cases = [makeCase(1, "open"), makeCase(2, "in_progress")];
    const input: BulkCollectionsCloseInput = {
      caseIds: [1, 2],
      resolution: "paid_in_full",
    };
    const result = computeBulkCollectionsClose(cases, input);
    expect(result.closed).toHaveLength(2);
    expect(result.skipped).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  it("skips cases that are already closed or resolved", () => {
    const cases = [makeCase(1, "open"), makeCase(2, "closed"), makeCase(3, "resolved")];
    const result = computeBulkCollectionsClose(cases, { caseIds: [1, 2, 3], resolution: "settled" });
    expect(result.closed).toHaveLength(1);
    expect(result.closed[0]!.id).toBe(1);
    expect(result.skipped).toHaveLength(2);
  });

  it("reports errors for case IDs not found", () => {
    const cases = [makeCase(1, "open")];
    const result = computeBulkCollectionsClose(cases, { caseIds: [1, 77], resolution: "paid_in_full" });
    expect(result.closed).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]!.id).toBe(77);
    expect(result.errors[0]!.reason).toMatch(/not found/i);
  });

  it("closes promise_to_pay cases", () => {
    const cases = [makeCase(4, "promise_to_pay")];
    const result = computeBulkCollectionsClose(cases, { caseIds: [4], resolution: "paid_in_full" });
    expect(result.closed[0]!.id).toBe(4);
  });

  it("closes legal cases", () => {
    const cases = [makeCase(5, "legal")];
    const result = computeBulkCollectionsClose(cases, { caseIds: [5], resolution: "legal_settlement" });
    expect(result.closed[0]!.id).toBe(5);
  });

  it("skips charge_off cases (already terminal)", () => {
    const cases = [makeCase(6, "charge_off")];
    const result = computeBulkCollectionsClose(cases, { caseIds: [6], resolution: "written_off" });
    expect(result.closed).toHaveLength(0);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0]!.reason).toMatch(/terminal/i);
  });

  it("returns correct summary counts", () => {
    const cases = [
      makeCase(1, "open"),
      makeCase(2, "closed"),
      makeCase(3, "in_progress"),
    ];
    const result = computeBulkCollectionsClose(cases, {
      caseIds: [1, 2, 3, 99],
      resolution: "paid_in_full",
    });
    expect(result.closedCount).toBe(2);
    expect(result.skippedCount).toBe(1);
    expect(result.errorCount).toBe(1);
  });

  it("includes the resolution in each closed result", () => {
    const cases = [makeCase(10, "open")];
    const result = computeBulkCollectionsClose(cases, { caseIds: [10], resolution: "settled" });
    expect(result.closed[0]!.resolution).toBe("settled");
  });

  it("handles empty input gracefully", () => {
    const result = computeBulkCollectionsClose([], { caseIds: [], resolution: "paid_in_full" });
    expect(result.closedCount).toBe(0);
    expect(result.skippedCount).toBe(0);
    expect(result.errorCount).toBe(0);
  });
});
