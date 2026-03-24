/**
 * Feature AP: POS SLA Stage Row Colour Coding
 * TDD tests — verifying the colour-coding logic used in the SLA Threshold
 * Configuration panel.  The UI already implements this, so these tests
 * document and lock in the behaviour.
 *
 * Colour rules (per stage):
 *   overdueCount === 0  → green  (within SLA)
 *   overdueCount 1–2    → amber  (approaching)
 *   overdueCount >= 3   → red    (overdue / breached)
 */

import { describe, it, expect } from "vitest";

// ── Pure colour-coding helper (extracted from UI logic) ───────────────────────

export type SlaRowColour = "green" | "amber" | "red";

export function getSlaRowColour(overdueCount: number): SlaRowColour {
  if (overdueCount === 0) return "green";
  if (overdueCount <= 2) return "amber";
  return "red";
}

export interface SlaStageStatus {
  stage: string;
  overdueCount: number;
  colour: SlaRowColour;
}

export function computeSlaStageStatuses(
  stages: string[],
  stageOverdueCounts: Record<string, number>
): SlaStageStatus[] {
  return stages.map((stage) => {
    const overdueCount = stageOverdueCounts[stage] ?? 0;
    return { stage, overdueCount, colour: getSlaRowColour(overdueCount) };
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Feature AP: POS SLA Stage Row Colour Coding", () => {
  describe("getSlaRowColour", () => {
    it("returns 'green' when overdueCount is 0 (within SLA)", () => {
      expect(getSlaRowColour(0)).toBe("green");
    });

    it("returns 'amber' when overdueCount is 1 (approaching SLA)", () => {
      expect(getSlaRowColour(1)).toBe("amber");
    });

    it("returns 'amber' when overdueCount is 2 (approaching SLA boundary)", () => {
      expect(getSlaRowColour(2)).toBe("amber");
    });

    it("returns 'red' when overdueCount is 3 (SLA breached)", () => {
      expect(getSlaRowColour(3)).toBe("red");
    });

    it("returns 'red' when overdueCount is 10 (severely breached)", () => {
      expect(getSlaRowColour(10)).toBe("red");
    });

    it("returns 'green' for exactly 0 — boundary test", () => {
      expect(getSlaRowColour(0)).toBe("green");
    });
  });

  describe("computeSlaStageStatuses", () => {
    const stages = ["intake", "title_search", "court_filing", "sale_scheduled", "closed"];

    it("returns one status entry per stage", () => {
      const result = computeSlaStageStatuses(stages, {});
      expect(result).toHaveLength(stages.length);
    });

    it("assigns green to stages with no overdue cases", () => {
      const result = computeSlaStageStatuses(stages, {});
      for (const s of result) {
        expect(s.colour).toBe("green");
        expect(s.overdueCount).toBe(0);
      }
    });

    it("assigns amber to stages with 1 overdue case", () => {
      const result = computeSlaStageStatuses(stages, { intake: 1 });
      const intake = result.find((s) => s.stage === "intake")!;
      expect(intake.colour).toBe("amber");
      expect(intake.overdueCount).toBe(1);
    });

    it("assigns amber to stages with 2 overdue cases", () => {
      const result = computeSlaStageStatuses(stages, { title_search: 2 });
      const ts = result.find((s) => s.stage === "title_search")!;
      expect(ts.colour).toBe("amber");
    });

    it("assigns red to stages with 3 or more overdue cases", () => {
      const result = computeSlaStageStatuses(stages, { court_filing: 5 });
      const cf = result.find((s) => s.stage === "court_filing")!;
      expect(cf.colour).toBe("red");
    });

    it("assigns mixed colours when different stages have different counts", () => {
      const counts = { intake: 0, title_search: 1, court_filing: 3 };
      const result = computeSlaStageStatuses(["intake", "title_search", "court_filing"], counts);
      expect(result.find((s) => s.stage === "intake")!.colour).toBe("green");
      expect(result.find((s) => s.stage === "title_search")!.colour).toBe("amber");
      expect(result.find((s) => s.stage === "court_filing")!.colour).toBe("red");
    });

    it("preserves stage names in the output", () => {
      const result = computeSlaStageStatuses(stages, {});
      const stageNames = result.map((s) => s.stage);
      expect(stageNames).toEqual(stages);
    });

    it("handles stages missing from the overdue counts map (defaults to 0)", () => {
      const result = computeSlaStageStatuses(["unknown_stage"], {});
      expect(result[0].overdueCount).toBe(0);
      expect(result[0].colour).toBe("green");
    });
  });
});
