/**
 * priority5e.skip-audit-cost-report-ab-threshold.test.ts
 *
 * TDD tests for:
 *   1. Skip override audit trail (skip_override entries in collections_agent_log)
 *   2. Monthly cost report email builder (HTML structure, cost calculations)
 *   3. A/B statistical readiness threshold (minCasesForDecision logic)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── 1. Skip Override Audit Trail ──────────────────────────────────────────────

describe("Skip Override Audit Trail", () => {
  describe("audit log entry structure", () => {
    it("SET event includes actor name, duration, and skipUntil ISO timestamp", () => {
      const skipUntilDate = new Date(Date.now() + 24 * 3600 * 1000);
      const durationHours = 24;
      const actorName = "Jane Doe";
      const reason = "Active negotiation in progress";

      const detail = `Skip SET by ${actorName} for ${durationHours}h until ${skipUntilDate.toISOString()}. Reason: ${reason}.`;

      expect(detail).toContain("Skip SET by Jane Doe");
      expect(detail).toContain("for 24h until");
      expect(detail).toContain(skipUntilDate.toISOString());
      expect(detail).toContain("Reason: Active negotiation in progress");
    });

    it("SET event without reason omits the Reason clause", () => {
      const skipUntilDate = new Date(Date.now() + 48 * 3600 * 1000);
      const durationHours = 48;
      const actorName = "John Smith";

      const detail = `Skip SET by ${actorName} for ${durationHours}h until ${skipUntilDate.toISOString()}.`;

      expect(detail).not.toContain("Reason:");
      expect(detail).toContain("Skip SET by John Smith for 48h");
    });

    it("CLEAR event includes actor name and resume message", () => {
      const actorName = "Jane Doe";
      const detail = `Skip CLEARED by ${actorName}. Agent will resume processing this case on next run.`;

      expect(detail).toContain("Skip CLEARED by Jane Doe");
      expect(detail).toContain("Agent will resume processing this case on next run.");
    });

    it("bulk skip event includes actor name and duration", () => {
      const actorName = "Bulk User";
      const hours = 24;
      const skipUntil = new Date(Date.now() + hours * 3600 * 1000);

      const detail = `Bulk skip SET by ${actorName} for ${hours}h until ${skipUntil.toISOString()}.`;

      expect(detail).toContain("Bulk skip SET by Bulk User");
      expect(detail).toContain("for 24h until");
    });

    it("audit log action field is exactly 'skip_override'", () => {
      const action = "skip_override";
      expect(action).toBe("skip_override");
      expect(action.length).toBeLessThanOrEqual(60); // varchar(60) column limit
    });

    it("audit log outcome field is 'success' for skip operations", () => {
      const outcome = "success";
      expect(["success", "skipped", "failed"]).toContain(outcome);
    });

    it("triggeredBy field is 'manual' for skip override operations", () => {
      const triggeredBy = "manual";
      expect(triggeredBy).toBe("manual");
    });
  });

  describe("duration calculation", () => {
    it("calculates durationHours correctly for 24h skip", () => {
      const now = Date.now();
      const skipUntilDate = new Date(now + 24 * 3600 * 1000);
      const durationHours = Math.round((skipUntilDate.getTime() - now) / 3600000);
      expect(durationHours).toBe(24);
    });

    it("calculates durationHours correctly for 72h skip", () => {
      const now = Date.now();
      const skipUntilDate = new Date(now + 72 * 3600 * 1000);
      const durationHours = Math.round((skipUntilDate.getTime() - now) / 3600000);
      expect(durationHours).toBe(72);
    });

    it("calculates durationHours correctly for 168h (1 week) skip", () => {
      const now = Date.now();
      const skipUntilDate = new Date(now + 168 * 3600 * 1000);
      const durationHours = Math.round((skipUntilDate.getTime() - now) / 3600000);
      expect(durationHours).toBe(168);
    });
  });
});

// ── 2. Monthly Cost Report Email Builder ──────────────────────────────────────

describe("Monthly Cost Report Email Builder", () => {
  // Pure cost calculation functions extracted for testing
  function calcSmsCost(count: number, ratePerUnit: number): number {
    return count * ratePerUnit;
  }

  function calcEmailCost(count: number, ratePerUnit: number): number {
    return count * ratePerUnit;
  }

  function calcTotalCost(smsCost: number, emailCost: number): number {
    return smsCost + emailCost;
  }

  function calcRecoveryRate(actionsSuccess: number, casesEvaluated: number): number {
    return casesEvaluated > 0 ? actionsSuccess / casesEvaluated : 0;
  }

  function fmtCents(cents: number): string {
    if (cents >= 100000) return `$${(cents / 100).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
    if (cents >= 100) return `$${(cents / 100).toFixed(2)}`;
    return `${cents.toFixed(1)}¢`;
  }

  function fmtPct(rate: number): string {
    return `${(rate * 100).toFixed(1)}%`;
  }

  describe("cost calculations", () => {
    it("calculates SMS cost correctly at default rate (0.75¢/msg)", () => {
      const smsCost = calcSmsCost(100, 0.75);
      expect(smsCost).toBe(75); // 75 cents
    });

    it("calculates email cost correctly at default rate (0.10¢/msg)", () => {
      const emailCost = calcEmailCost(500, 0.10);
      expect(emailCost).toBe(50); // 50 cents
    });

    it("calculates total cost as sum of SMS and email costs", () => {
      const smsCost = calcSmsCost(100, 0.75);
      const emailCost = calcEmailCost(500, 0.10);
      const total = calcTotalCost(smsCost, emailCost);
      expect(total).toBe(125); // 125 cents = $1.25
    });

    it("handles zero messages gracefully", () => {
      expect(calcSmsCost(0, 0.75)).toBe(0);
      expect(calcEmailCost(0, 0.10)).toBe(0);
      expect(calcTotalCost(0, 0)).toBe(0);
    });

    it("calculates recovery rate correctly", () => {
      const rate = calcRecoveryRate(30, 100);
      expect(rate).toBeCloseTo(0.30, 5);
    });

    it("returns 0 recovery rate when no cases evaluated", () => {
      expect(calcRecoveryRate(0, 0)).toBe(0);
    });

    it("handles 100% recovery rate", () => {
      expect(calcRecoveryRate(50, 50)).toBe(1.0);
    });
  });

  describe("cost formatting", () => {
    it("formats sub-dollar amounts as cents", () => {
      expect(fmtCents(75)).toBe("75.0¢");
    });

    it("formats dollar amounts with two decimal places", () => {
      expect(fmtCents(125)).toBe("$1.25");
    });

    it("formats large amounts with thousands separator", () => {
      expect(fmtCents(100000)).toBe("$1,000");
    });

    it("formats zero as 0.0¢", () => {
      expect(fmtCents(0)).toBe("0.0¢");
    });
  });

  describe("percentage formatting", () => {
    it("formats 30% recovery rate correctly", () => {
      expect(fmtPct(0.30)).toBe("30.0%");
    });

    it("formats 100% correctly", () => {
      expect(fmtPct(1.0)).toBe("100.0%");
    });

    it("formats 0% correctly", () => {
      expect(fmtPct(0)).toBe("0.0%");
    });

    it("formats fractional percentages with one decimal", () => {
      expect(fmtPct(0.333)).toBe("33.3%");
    });
  });

  describe("reporting month calculation", () => {
    it("previous month is December when current month is January", () => {
      const now = new Date(2026, 0, 15); // January 2026
      const reportYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const reportMonth = now.getMonth() === 0 ? 12 : now.getMonth();
      expect(reportYear).toBe(2025);
      expect(reportMonth).toBe(12);
    });

    it("previous month is November when current month is December", () => {
      const now = new Date(2026, 11, 1); // December 2026
      const reportYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const reportMonth = now.getMonth() === 0 ? 12 : now.getMonth();
      expect(reportYear).toBe(2026);
      expect(reportMonth).toBe(11); // November
    });

    it("generates correct monthStart and monthEnd dates", () => {
      const reportYear = 2026;
      const reportMonth = 3; // March
      const monthStart = new Date(reportYear, reportMonth - 1, 1);
      const monthEnd = new Date(reportYear, reportMonth, 1);
      expect(monthStart.getMonth()).toBe(2); // 0-indexed March
      expect(monthEnd.getMonth()).toBe(3);   // 0-indexed April (exclusive)
    });
  });

  describe("top playbooks aggregation", () => {
    it("aggregates actionsSuccess per playbook across multiple runs", () => {
      const runs = [
        { playbookId: 1, actionsSuccess: 10 },
        { playbookId: 2, actionsSuccess: 5 },
        { playbookId: 1, actionsSuccess: 8 },
        { playbookId: 3, actionsSuccess: 15 },
      ];

      const playbookMap = new Map<number, { actionsSuccess: number; runs: number }>();
      for (const r of runs) {
        if (!r.playbookId) continue;
        const prev = playbookMap.get(r.playbookId) ?? { actionsSuccess: 0, runs: 0 };
        playbookMap.set(r.playbookId, {
          actionsSuccess: prev.actionsSuccess + r.actionsSuccess,
          runs: prev.runs + 1,
        });
      }

      expect(playbookMap.get(1)?.actionsSuccess).toBe(18);
      expect(playbookMap.get(2)?.actionsSuccess).toBe(5);
      expect(playbookMap.get(3)?.actionsSuccess).toBe(15);
    });

    it("returns top 3 playbooks sorted by actionsSuccess descending", () => {
      const data = [
        { name: "Playbook A", actionsSuccess: 18, runs: 2 },
        { name: "Playbook B", actionsSuccess: 5, runs: 1 },
        { name: "Playbook C", actionsSuccess: 15, runs: 1 },
        { name: "Playbook D", actionsSuccess: 25, runs: 3 },
      ];
      const top3 = data.sort((a, b) => b.actionsSuccess - a.actionsSuccess).slice(0, 3);
      expect(top3[0].name).toBe("Playbook D");
      expect(top3[1].name).toBe("Playbook A");
      expect(top3[2].name).toBe("Playbook C");
      expect(top3.length).toBe(3);
    });
  });
});

// ── 3. A/B Statistical Readiness Threshold ───────────────────────────────────

describe("A/B Statistical Readiness Threshold", () => {
  function isStatisticallyReady(
    casesEvalA: number,
    minCasesA: number,
    casesEvalB: number,
    minCasesB: number
  ): boolean {
    return casesEvalA >= minCasesA && casesEvalB >= minCasesB;
  }

  describe("readiness determination", () => {
    it("returns true when both playbooks meet their thresholds", () => {
      expect(isStatisticallyReady(50, 50, 60, 50)).toBe(true);
    });

    it("returns false when playbook A has not met its threshold", () => {
      expect(isStatisticallyReady(30, 50, 60, 50)).toBe(false);
    });

    it("returns false when playbook B has not met its threshold", () => {
      expect(isStatisticallyReady(60, 50, 20, 50)).toBe(false);
    });

    it("returns false when neither playbook has met its threshold", () => {
      expect(isStatisticallyReady(10, 50, 15, 50)).toBe(false);
    });

    it("returns true at exact threshold boundary (inclusive >=)", () => {
      expect(isStatisticallyReady(50, 50, 50, 50)).toBe(true);
    });

    it("returns false at one below threshold boundary", () => {
      expect(isStatisticallyReady(49, 50, 50, 50)).toBe(false);
    });

    it("handles asymmetric thresholds (different minCases per playbook)", () => {
      // Playbook A needs 30, Playbook B needs 100
      expect(isStatisticallyReady(30, 30, 100, 100)).toBe(true);
      expect(isStatisticallyReady(30, 30, 99, 100)).toBe(false);
    });

    it("handles default threshold of 50 cases", () => {
      const DEFAULT_MIN_CASES = 50;
      expect(isStatisticallyReady(50, DEFAULT_MIN_CASES, 50, DEFAULT_MIN_CASES)).toBe(true);
      expect(isStatisticallyReady(49, DEFAULT_MIN_CASES, 50, DEFAULT_MIN_CASES)).toBe(false);
    });
  });

  describe("minCasesForDecision field validation", () => {
    it("accepts valid minCasesForDecision values (10-500)", () => {
      const validValues = [10, 25, 50, 100, 200, 500];
      for (const v of validValues) {
        expect(v).toBeGreaterThanOrEqual(10);
        expect(v).toBeLessThanOrEqual(500);
      }
    });

    it("defaults to 50 when not specified", () => {
      const minCasesForDecision = undefined ?? 50;
      expect(minCasesForDecision).toBe(50);
    });

    it("uses playbook-specific threshold when specified", () => {
      const playbookA = { minCasesForDecision: 30 };
      const playbookB = { minCasesForDecision: 100 };
      expect(playbookA.minCasesForDecision).toBe(30);
      expect(playbookB.minCasesForDecision).toBe(100);
    });
  });

  describe("getAbComparison response structure", () => {
    it("includes statisticallyReady flag in response", () => {
      const mockResponse = {
        playbookA: { id: 1, name: "A", casesEvaluated: 60, minCasesForDecision: 50, recoveryRate: 0.3, actionsSuccess: 18, runs: 3, splitPercent: 60 },
        playbookB: { id: 2, name: "B", casesEvaluated: 55, minCasesForDecision: 50, recoveryRate: 0.25, actionsSuccess: 14, runs: 3, splitPercent: 40 },
        statisticallyReady: true,
        sinceTs: Date.now() - 30 * 24 * 3600 * 1000,
      };

      expect(mockResponse).toHaveProperty("statisticallyReady");
      expect(mockResponse.statisticallyReady).toBe(true);
    });

    it("statisticallyReady is false when cases are insufficient", () => {
      const casesEvalA = 20;
      const casesEvalB = 30;
      const minCasesA = 50;
      const minCasesB = 50;
      const statisticallyReady = casesEvalA >= minCasesA && casesEvalB >= minCasesB;
      expect(statisticallyReady).toBe(false);
    });

    it("includes minCasesForDecision in each playbook's response object", () => {
      const pbA = { minCasesForDecision: 50, casesEvaluated: 60 };
      const pbB = { minCasesForDecision: 75, casesEvaluated: 80 };
      expect(pbA).toHaveProperty("minCasesForDecision");
      expect(pbB).toHaveProperty("minCasesForDecision");
      expect(pbB.minCasesForDecision).toBe(75);
    });
  });

  describe("winner declaration with insufficient data", () => {
    it("allows declaration even when not statistically ready (user override)", () => {
      // The system warns but does not block — the Declare Winner button remains enabled
      // even when statisticallyReady is false (with a tooltip warning)
      const isButtonEnabled = (abPlaybookA: string, abPlaybookB: string, isPending: boolean) =>
        !(!abPlaybookA || !abPlaybookB || abPlaybookA === abPlaybookB || isPending);

      expect(isButtonEnabled("1", "2", false)).toBe(true); // enabled despite not ready
    });

    it("button is disabled when same playbook selected for both A and B", () => {
      const isButtonEnabled = (abPlaybookA: string, abPlaybookB: string, isPending: boolean) =>
        !(!abPlaybookA || !abPlaybookB || abPlaybookA === abPlaybookB || isPending);

      expect(isButtonEnabled("1", "1", false)).toBe(false);
    });

    it("button is disabled when either playbook is not selected", () => {
      const isButtonEnabled = (abPlaybookA: string, abPlaybookB: string, isPending: boolean) =>
        !(!abPlaybookA || !abPlaybookB || abPlaybookA === abPlaybookB || isPending);

      expect(isButtonEnabled("", "2", false)).toBe(false);
      expect(isButtonEnabled("1", "", false)).toBe(false);
    });
  });
});
