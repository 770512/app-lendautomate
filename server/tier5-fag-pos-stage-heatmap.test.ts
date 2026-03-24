/**
 * Tier 5 — Feature AG: POS Stage Duration Heatmap
 * TDD tests (written before implementation)
 *
 * Tests cover:
 * - computeStageDurationHeatmap: pure logic for calculating avg/min/max days per stage
 * - Returns all 7 POS stages in output (even if no cases in that stage)
 * - Correctly calculates average days in stage from stageEnteredAt
 * - Handles cases with null stageEnteredAt gracefully
 * - Returns caseCount per stage
 * - Identifies bottleneck stage (highest avg days)
 * - Handles empty case list
 * - Handles single case
 * - Handles multiple cases in same stage
 * - Returns min and max days per stage
 * - Normalises heat level: 0 = no cases, 1 = low, 2 = medium, 3 = high
 */

import { describe, it, expect } from "vitest";
import {
  computeStageDurationHeatmap,
  identifyBottleneckStage,
  assignHeatLevel,
  POS_STAGES,
  type StageDurationInput,
  type HeatmapRow,
} from "./services/posStageDurationHeatmapService";

// ── Fixtures ─────────────────────────────────────────────────────────────────

const NOW = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(n: number): number {
  return NOW - n * DAY_MS;
}

const singleCaseInNOD: StageDurationInput[] = [
  { id: 1, stage: "notice_of_default", stageEnteredAt: daysAgo(10) },
];

const multipleCasesMultipleStages: StageDurationInput[] = [
  { id: 1, stage: "notice_of_default", stageEnteredAt: daysAgo(20) },
  { id: 2, stage: "notice_of_default", stageEnteredAt: daysAgo(10) },
  { id: 3, stage: "demand_letter", stageEnteredAt: daysAgo(5) },
  { id: 4, stage: "legal_filing", stageEnteredAt: daysAgo(30) },
  { id: 5, stage: "legal_filing", stageEnteredAt: daysAgo(15) },
];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("posStageDurationHeatmapService", () => {
  // ── POS_STAGES constant ───────────────────────────────────────────────────

  it("POS_STAGES contains all 7 expected stages", () => {
    expect(POS_STAGES).toContain("notice_of_default");
    expect(POS_STAGES).toContain("demand_letter");
    expect(POS_STAGES).toContain("legal_filing");
    expect(POS_STAGES).toContain("court_proceedings");
    expect(POS_STAGES).toContain("sale_scheduled");
    expect(POS_STAGES).toContain("sold");
    expect(POS_STAGES).toContain("redeemed");
    expect(POS_STAGES).toHaveLength(7);
  });

  // ── computeStageDurationHeatmap ───────────────────────────────────────────

  describe("computeStageDurationHeatmap", () => {
    it("returns a row for every POS stage even with no cases", () => {
      const rows = computeStageDurationHeatmap([]);
      expect(rows).toHaveLength(POS_STAGES.length);
      expect(rows.map(r => r.stage).sort()).toEqual([...POS_STAGES].sort());
    });

    it("returns caseCount 0 and avgDays 0 for stages with no cases", () => {
      const rows = computeStageDurationHeatmap([]);
      rows.forEach(r => {
        expect(r.caseCount).toBe(0);
        expect(r.avgDays).toBe(0);
      });
    });

    it("calculates avgDays correctly for a single case", () => {
      const rows = computeStageDurationHeatmap(singleCaseInNOD);
      const nodRow = rows.find(r => r.stage === "notice_of_default")!;
      expect(nodRow.caseCount).toBe(1);
      expect(nodRow.avgDays).toBeCloseTo(10, 0);
    });

    it("calculates avgDays as mean of multiple cases in the same stage", () => {
      const rows = computeStageDurationHeatmap(multipleCasesMultipleStages);
      const nodRow = rows.find(r => r.stage === "notice_of_default")!;
      // cases 1 and 2: 20 days and 10 days → avg = 15
      expect(nodRow.avgDays).toBeCloseTo(15, 0);
    });

    it("calculates minDays correctly", () => {
      const rows = computeStageDurationHeatmap(multipleCasesMultipleStages);
      const nodRow = rows.find(r => r.stage === "notice_of_default")!;
      expect(nodRow.minDays).toBeCloseTo(10, 0);
    });

    it("calculates maxDays correctly", () => {
      const rows = computeStageDurationHeatmap(multipleCasesMultipleStages);
      const nodRow = rows.find(r => r.stage === "notice_of_default")!;
      expect(nodRow.maxDays).toBeCloseTo(20, 0);
    });

    it("handles cases with null stageEnteredAt by excluding them from avg", () => {
      const cases: StageDurationInput[] = [
        { id: 1, stage: "notice_of_default", stageEnteredAt: daysAgo(10) },
        { id: 2, stage: "notice_of_default", stageEnteredAt: null },
      ];
      const rows = computeStageDurationHeatmap(cases);
      const nodRow = rows.find(r => r.stage === "notice_of_default")!;
      // Only case 1 has a valid stageEnteredAt, so avg = 10
      expect(nodRow.avgDays).toBeCloseTo(10, 0);
      // caseCount should still count both
      expect(nodRow.caseCount).toBe(2);
    });

    it("returns caseCount for each stage correctly", () => {
      const rows = computeStageDurationHeatmap(multipleCasesMultipleStages);
      const nodRow = rows.find(r => r.stage === "notice_of_default")!;
      const dlRow = rows.find(r => r.stage === "demand_letter")!;
      const lfRow = rows.find(r => r.stage === "legal_filing")!;
      expect(nodRow.caseCount).toBe(2);
      expect(dlRow.caseCount).toBe(1);
      expect(lfRow.caseCount).toBe(2);
    });

    it("returns avgDays 0 for stages with only null stageEnteredAt", () => {
      const cases: StageDurationInput[] = [
        { id: 1, stage: "demand_letter", stageEnteredAt: null },
      ];
      const rows = computeStageDurationHeatmap(cases);
      const dlRow = rows.find(r => r.stage === "demand_letter")!;
      expect(dlRow.avgDays).toBe(0);
    });
  });

  // ── identifyBottleneckStage ───────────────────────────────────────────────

  describe("identifyBottleneckStage", () => {
    it("returns the stage with the highest avgDays", () => {
      const rows: HeatmapRow[] = [
        { stage: "notice_of_default", caseCount: 2, avgDays: 15, minDays: 10, maxDays: 20, heatLevel: 2 },
        { stage: "legal_filing", caseCount: 2, avgDays: 22.5, minDays: 15, maxDays: 30, heatLevel: 3 },
        { stage: "demand_letter", caseCount: 1, avgDays: 5, minDays: 5, maxDays: 5, heatLevel: 1 },
      ];
      expect(identifyBottleneckStage(rows)).toBe("legal_filing");
    });

    it("returns null when all rows have caseCount 0", () => {
      const rows: HeatmapRow[] = POS_STAGES.map(s => ({
        stage: s, caseCount: 0, avgDays: 0, minDays: 0, maxDays: 0, heatLevel: 0,
      }));
      expect(identifyBottleneckStage(rows)).toBeNull();
    });
  });

  // ── assignHeatLevel ───────────────────────────────────────────────────────

  describe("assignHeatLevel", () => {
    it("returns 0 for caseCount 0", () => {
      expect(assignHeatLevel(0, 0)).toBe(0);
    });

    it("returns 1 for avgDays <= 7", () => {
      expect(assignHeatLevel(5, 3)).toBe(1);
    });

    it("returns 2 for avgDays between 8 and 21", () => {
      expect(assignHeatLevel(14, 2)).toBe(2);
    });

    it("returns 3 for avgDays > 21", () => {
      expect(assignHeatLevel(30, 1)).toBe(3);
    });
  });
});
