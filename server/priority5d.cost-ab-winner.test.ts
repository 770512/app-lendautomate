/**
 * Priority 5d — Cost Computation & A/B Winner Logic Tests
 *
 * Tests:
 *  1. Cost computation with configurable rates
 *  2. A/B winner comparison logic
 *  3. Bulk skip validation
 *  4. Edge cases (zero messages, equal rates, missing data)
 */

import { describe, it, expect } from "vitest";

// ── Cost Computation Helpers ──────────────────────────────────────────────────

function computeEstimatedCost(
  smsSent: number,
  emailsSent: number,
  smsRateCents: number,
  emailRateCents: number
): { costCents: number; costUsd: number } {
  const costCents = smsSent * smsRateCents + emailsSent * emailRateCents;
  const costUsd = Math.round((costCents / 100) * 10000) / 10000;
  return { costCents, costUsd };
}

function formatCostUsd(costUsd: number): string {
  return `$${costUsd.toFixed(4)}`;
}

// ── A/B Comparison Logic ──────────────────────────────────────────────────────

interface PlaybookStats {
  playbookId: number;
  name: string;
  splitPercent: number;
  runs: number;
  casesEvaluated: number;
  actionsSuccess: number;
  actionsFailed: number;
}

function computeRecoveryRate(stats: PlaybookStats): number {
  if (stats.casesEvaluated === 0) return 0;
  return stats.actionsSuccess / stats.casesEvaluated;
}

function comparePlaybooks(
  a: PlaybookStats,
  b: PlaybookStats
): {
  winner: "a" | "b" | "tie";
  rateA: number;
  rateB: number;
  winnerName: string;
  loserName: string;
  winnerSplitPercent: number;
  loserSplitPercent: number;
} {
  const rateA = computeRecoveryRate(a);
  const rateB = computeRecoveryRate(b);
  const winner = rateA > rateB ? "a" : rateA < rateB ? "b" : "tie";
  return {
    winner,
    rateA,
    rateB,
    winnerName: winner === "a" ? a.name : winner === "b" ? b.name : a.name,
    loserName: winner === "a" ? b.name : winner === "b" ? a.name : b.name,
    winnerSplitPercent: winner !== "tie" ? 100 : 50,
    loserSplitPercent: winner !== "tie" ? 0 : 50,
  };
}

// ── Bulk Skip Validation ──────────────────────────────────────────────────────

function validateBulkSkipInput(caseIds: number[], hours: number): { valid: boolean; error?: string } {
  if (!caseIds || caseIds.length === 0) return { valid: false, error: "No cases selected" };
  if (caseIds.length > 500) return { valid: false, error: "Cannot skip more than 500 cases at once" };
  if (hours < 1) return { valid: false, error: "Minimum skip duration is 1 hour" };
  if (hours > 720) return { valid: false, error: "Maximum skip duration is 720 hours (30 days)" };
  if (caseIds.some((id) => !Number.isInteger(id) || id <= 0)) return { valid: false, error: "Invalid case ID" };
  return { valid: true };
}

function computeSkipUntil(hours: number, now: number = Date.now()): Date {
  return new Date(now + hours * 60 * 60 * 1000);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Cost Computation", () => {
  it("computes cost with default rates (0.75¢ SMS, 0.10¢ email)", () => {
    const { costCents, costUsd } = computeEstimatedCost(100, 50, 0.75, 0.10);
    expect(costCents).toBe(100 * 0.75 + 50 * 0.10);
    expect(costCents).toBe(80);
    expect(costUsd).toBeCloseTo(0.80, 4);
  });

  it("computes zero cost when no messages sent", () => {
    const { costCents, costUsd } = computeEstimatedCost(0, 0, 0.75, 0.10);
    expect(costCents).toBe(0);
    expect(costUsd).toBe(0);
  });

  it("computes cost with only SMS", () => {
    const { costCents } = computeEstimatedCost(200, 0, 0.75, 0.10);
    expect(costCents).toBe(150);
  });

  it("computes cost with only emails", () => {
    const { costCents } = computeEstimatedCost(0, 1000, 0.75, 0.10);
    expect(costCents).toBe(100);
  });

  it("uses configurable rates — higher SMS rate", () => {
    const { costCents } = computeEstimatedCost(100, 0, 1.50, 0.10);
    expect(costCents).toBe(150);
  });

  it("uses configurable rates — higher email rate", () => {
    const { costCents } = computeEstimatedCost(0, 100, 0.75, 0.50);
    expect(costCents).toBe(50);
  });

  it("rounds cost to 4 decimal places in USD", () => {
    const { costUsd } = computeEstimatedCost(1, 1, 0.75, 0.10);
    // 0.85 cents = $0.0085
    expect(costUsd).toBe(0.0085);
  });

  it("formats cost as dollar string", () => {
    expect(formatCostUsd(0.0085)).toBe("$0.0085");
    expect(formatCostUsd(1.2345)).toBe("$1.2345");
    expect(formatCostUsd(0)).toBe("$0.0000");
  });

  it("handles large volumes (10,000 SMS + 5,000 emails)", () => {
    const { costUsd } = computeEstimatedCost(10000, 5000, 0.75, 0.10);
    // 10000*0.75 + 5000*0.10 = 7500 + 500 = 8000 cents = $80
    expect(costUsd).toBeCloseTo(80, 2);
  });

  it("handles fractional rates correctly", () => {
    const { costCents } = computeEstimatedCost(3, 3, 0.3333, 0.3333);
    expect(costCents).toBeCloseTo(1.9998, 3);
  });
});

describe("A/B Comparison Logic", () => {
  const playbookA: PlaybookStats = {
    playbookId: 1,
    name: "Aggressive Outreach",
    splitPercent: 60,
    runs: 10,
    casesEvaluated: 100,
    actionsSuccess: 75,
    actionsFailed: 5,
  };

  const playbookB: PlaybookStats = {
    playbookId: 2,
    name: "Gentle Reminder",
    splitPercent: 40,
    runs: 10,
    casesEvaluated: 80,
    actionsSuccess: 52,
    actionsFailed: 3,
  };

  it("correctly identifies playbook A as winner when rate A > rate B", () => {
    // A: 75/100 = 0.75, B: 52/80 = 0.65
    const result = comparePlaybooks(playbookA, playbookB);
    expect(result.winner).toBe("a");
    expect(result.winnerName).toBe("Aggressive Outreach");
    expect(result.rateA).toBeCloseTo(0.75, 3);
    expect(result.rateB).toBeCloseTo(0.65, 3);
  });

  it("correctly identifies playbook B as winner when rate B > rate A", () => {
    const lowA: PlaybookStats = { ...playbookA, actionsSuccess: 40 }; // 40/100 = 0.40
    const result = comparePlaybooks(lowA, playbookB); // B: 52/80 = 0.65
    expect(result.winner).toBe("b");
    expect(result.winnerName).toBe("Gentle Reminder");
  });

  it("declares a tie when both rates are equal", () => {
    const equalB: PlaybookStats = { ...playbookB, casesEvaluated: 100, actionsSuccess: 75 };
    const result = comparePlaybooks(playbookA, equalB);
    expect(result.winner).toBe("tie");
    expect(result.winnerSplitPercent).toBe(50);
    expect(result.loserSplitPercent).toBe(50);
  });

  it("sets winner to 100% split and loser to 0% split", () => {
    const result = comparePlaybooks(playbookA, playbookB);
    expect(result.winnerSplitPercent).toBe(100);
    expect(result.loserSplitPercent).toBe(0);
  });

  it("handles zero cases evaluated — recovery rate is 0", () => {
    const emptyA: PlaybookStats = { ...playbookA, casesEvaluated: 0, actionsSuccess: 0 };
    const rate = computeRecoveryRate(emptyA);
    expect(rate).toBe(0);
  });

  it("handles playbook with no runs — still computes rate from existing data", () => {
    const noRuns: PlaybookStats = { ...playbookA, runs: 0 };
    const rate = computeRecoveryRate(noRuns);
    expect(rate).toBeCloseTo(0.75, 3);
  });

  it("recovery rate is bounded between 0 and 1", () => {
    const perfect: PlaybookStats = { ...playbookA, actionsSuccess: 100, casesEvaluated: 100 };
    const rate = computeRecoveryRate(perfect);
    expect(rate).toBe(1.0);
    expect(rate).toBeGreaterThanOrEqual(0);
    expect(rate).toBeLessThanOrEqual(1);
  });

  it("handles very small sample sizes correctly", () => {
    const tiny: PlaybookStats = { ...playbookA, casesEvaluated: 2, actionsSuccess: 1 };
    const rate = computeRecoveryRate(tiny);
    expect(rate).toBe(0.5);
  });
});

describe("Bulk Skip Validation", () => {
  it("accepts valid input — single case, 24h", () => {
    const result = validateBulkSkipInput([1], 24);
    expect(result.valid).toBe(true);
  });

  it("accepts valid input — multiple cases, 48h", () => {
    const result = validateBulkSkipInput([1, 2, 3, 4, 5], 48);
    expect(result.valid).toBe(true);
  });

  it("rejects empty case list", () => {
    const result = validateBulkSkipInput([], 24);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("No cases selected");
  });

  it("rejects more than 500 cases", () => {
    const ids = Array.from({ length: 501 }, (_, i) => i + 1);
    const result = validateBulkSkipInput(ids, 24);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("500");
  });

  it("accepts exactly 500 cases", () => {
    const ids = Array.from({ length: 500 }, (_, i) => i + 1);
    const result = validateBulkSkipInput(ids, 24);
    expect(result.valid).toBe(true);
  });

  it("rejects hours < 1", () => {
    const result = validateBulkSkipInput([1], 0);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Minimum");
  });

  it("rejects hours > 720", () => {
    const result = validateBulkSkipInput([1], 721);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("720");
  });

  it("accepts boundary hours — 1h and 720h", () => {
    expect(validateBulkSkipInput([1], 1).valid).toBe(true);
    expect(validateBulkSkipInput([1], 720).valid).toBe(true);
  });

  it("rejects non-positive case IDs", () => {
    const result = validateBulkSkipInput([0, 1, 2], 24);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Invalid case ID");
  });

  it("rejects negative case IDs", () => {
    const result = validateBulkSkipInput([-1, 1, 2], 24);
    expect(result.valid).toBe(false);
  });

  it("computes skipUntil correctly for 24h", () => {
    const now = new Date("2026-03-25T00:00:00.000Z").getTime();
    const skipUntil = computeSkipUntil(24, now);
    expect(skipUntil.toISOString()).toBe("2026-03-26T00:00:00.000Z");
  });

  it("computes skipUntil correctly for 48h", () => {
    const now = new Date("2026-03-25T00:00:00.000Z").getTime();
    const skipUntil = computeSkipUntil(48, now);
    expect(skipUntil.toISOString()).toBe("2026-03-27T00:00:00.000Z");
  });

  it("computes skipUntil for 12h (half-day skip)", () => {
    const now = new Date("2026-03-25T00:00:00.000Z").getTime();
    const skipUntil = computeSkipUntil(12, now);
    expect(skipUntil.toISOString()).toBe("2026-03-25T12:00:00.000Z");
  });
});

describe("Rate Configuration Validation", () => {
  function validateRates(smsRateCents: number, emailRateCents: number): { valid: boolean; error?: string } {
    if (isNaN(smsRateCents) || isNaN(emailRateCents)) return { valid: false, error: "Rates must be numbers" };
    if (smsRateCents < 0) return { valid: false, error: "SMS rate cannot be negative" };
    if (emailRateCents < 0) return { valid: false, error: "Email rate cannot be negative" };
    if (smsRateCents > 100) return { valid: false, error: "SMS rate exceeds maximum (100¢)" };
    if (emailRateCents > 100) return { valid: false, error: "Email rate exceeds maximum (100¢)" };
    return { valid: true };
  }

  it("accepts valid default rates", () => {
    expect(validateRates(0.75, 0.10).valid).toBe(true);
  });

  it("accepts zero rates (free tier)", () => {
    expect(validateRates(0, 0).valid).toBe(true);
  });

  it("rejects negative SMS rate", () => {
    const result = validateRates(-0.01, 0.10);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("negative");
  });

  it("rejects negative email rate", () => {
    const result = validateRates(0.75, -0.01);
    expect(result.valid).toBe(false);
  });

  it("rejects SMS rate above 100 cents", () => {
    const result = validateRates(100.01, 0.10);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("maximum");
  });

  it("accepts boundary rate of exactly 100 cents", () => {
    expect(validateRates(100, 100).valid).toBe(true);
  });

  it("rejects NaN rates", () => {
    const result = validateRates(NaN, 0.10);
    expect(result.valid).toBe(false);
  });
});
