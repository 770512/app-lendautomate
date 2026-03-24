/**
 * Tier 5 — Feature AU: POS Case Bulk Stage Advance
 * TDD tests (RED phase) — service must not exist yet
 *
 * Business rule: advance multiple POS cases to the same target stage in one
 * operation; skip cases where the transition is invalid; return a per-case
 * result summary (advanced / skipped / error).
 */
import { describe, it, expect } from "vitest";
import {
  computeBulkStageAdvance,
  type BulkStageAdvanceInput,
  type BulkStageAdvanceResult,
} from "./services/posBulkStageAdvanceService";

// ── helpers ──────────────────────────────────────────────────────────────────
function makeCase(id: number, stage: string) {
  return { id, stage, tenantId: 1, status: "active" };
}

// ── tests ─────────────────────────────────────────────────────────────────────
describe("posBulkStageAdvanceService — computeBulkStageAdvance", () => {
  it("advances all eligible cases to the target stage", () => {
    const cases = [
      makeCase(1, "notice_of_default"),
      makeCase(2, "notice_of_default"),
    ];
    const input: BulkStageAdvanceInput = {
      caseIds: [1, 2],
      targetStage: "demand_letter",
    };
    const result = computeBulkStageAdvance(cases, input);
    expect(result.advanced).toHaveLength(2);
    expect(result.skipped).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  it("skips cases where the transition is invalid", () => {
    const cases = [
      makeCase(1, "notice_of_default"),
      makeCase(2, "sold"), // terminal — cannot advance further
    ];
    const input: BulkStageAdvanceInput = {
      caseIds: [1, 2],
      targetStage: "demand_letter",
    };
    const result = computeBulkStageAdvance(cases, input);
    expect(result.advanced).toHaveLength(1);
    expect(result.advanced[0]!.id).toBe(1);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0]!.id).toBe(2);
  });

  it("reports an error for case IDs not found in the provided list", () => {
    const cases = [makeCase(1, "notice_of_default")];
    const input: BulkStageAdvanceInput = {
      caseIds: [1, 99], // 99 not in cases
      targetStage: "demand_letter",
    };
    const result = computeBulkStageAdvance(cases, input);
    expect(result.advanced).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]!.id).toBe(99);
    expect(result.errors[0]!.reason).toMatch(/not found/i);
  });

  it("returns empty results when no caseIds provided", () => {
    const result = computeBulkStageAdvance([], { caseIds: [], targetStage: "demand_letter" });
    expect(result.advanced).toHaveLength(0);
    expect(result.skipped).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  it("handles advancing from demand_letter to legal_filing", () => {
    const cases = [makeCase(3, "demand_letter")];
    const result = computeBulkStageAdvance(cases, { caseIds: [3], targetStage: "legal_filing" });
    expect(result.advanced[0]!.id).toBe(3);
    expect(result.advanced[0]!.targetStage).toBe("legal_filing");
  });

  it("skips cases already at the target stage", () => {
    const cases = [makeCase(5, "demand_letter")];
    const result = computeBulkStageAdvance(cases, { caseIds: [5], targetStage: "demand_letter" });
    expect(result.advanced).toHaveLength(0);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0]!.reason).toMatch(/already at/i);
  });

  it("returns correct summary counts", () => {
    const cases = [
      makeCase(1, "notice_of_default"),
      makeCase(2, "sold"),
      makeCase(3, "demand_letter"),
    ];
    const result = computeBulkStageAdvance(cases, {
      caseIds: [1, 2, 3, 99],
      targetStage: "demand_letter",
    });
    expect(result.advancedCount).toBe(1); // case 1
    expect(result.skippedCount).toBe(2); // case 2 (invalid) + case 3 (already at target)
    expect(result.errorCount).toBe(1);   // case 99 (not found)
  });

  it("includes the previous stage in the advanced result for audit logging", () => {
    const cases = [makeCase(7, "legal_filing")];
    const result = computeBulkStageAdvance(cases, { caseIds: [7], targetStage: "court_proceedings" });
    expect(result.advanced[0]!.previousStage).toBe("legal_filing");
    expect(result.advanced[0]!.targetStage).toBe("court_proceedings");
  });

  it("does not advance to a backward stage (regression)", () => {
    const cases = [makeCase(8, "court_proceedings")];
    const result = computeBulkStageAdvance(cases, { caseIds: [8], targetStage: "notice_of_default" });
    expect(result.advanced).toHaveLength(0);
    expect(result.skipped).toHaveLength(1);
  });
});
