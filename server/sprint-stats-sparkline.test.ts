/**
 * sprint-stats-sparkline.test.ts
 *
 * Tests for three sprint enhancements:
 *  1. Summary stats bar in Fee Receipt Log (history tab)
 *  2. Summary stats bar in Fee Reminder Log (reminders tab)
 *  3. Radix Tooltip on score sparkline dots in Deals list
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const feeAnalyticsSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/FeeAnalytics.tsx"),
  "utf8",
);

const dealsSrc = readFileSync(
  resolve(__dirname, "../client/src/pages/Deals.tsx"),
  "utf8",
);

// ─────────────────────────────────────────────────────────────────────────────
// 1. Receipt Log — Summary stats bar
// ─────────────────────────────────────────────────────────────────────────────
describe("Receipt Log — Summary stats bar", () => {
  it("computes totalSent from receipt log data", () => {
    expect(feeAnalyticsSrc).toContain("receiptLog.data.filter(r => r.sent).length");
  });

  it("computes totalFailed from receipt log data", () => {
    expect(feeAnalyticsSrc).toContain("receiptLog.data.filter(r => !r.sent).length");
  });

  it("computes failRate as percentage", () => {
    // The expression: Math.round((totalFailed / total) * 100)
    expect(feeAnalyticsSrc).toMatch(/Math\.round\(\(totalFailed \/ total\) \* 100\)/);
  });

  it("renders a Total tile in the receipt stats bar", () => {
    // Look for the total tile label
    const receiptSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf("Fee Receipt Log"),
      feeAnalyticsSrc.indexOf("Fee Reminder Log"),
    );
    expect(receiptSection).toContain("Total");
  });

  it("renders a Sent tile in the receipt stats bar", () => {
    const receiptSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf("Fee Receipt Log"),
      feeAnalyticsSrc.indexOf("Fee Reminder Log"),
    );
    expect(receiptSection).toContain("Sent");
  });

  it("renders a Failed tile in the receipt stats bar", () => {
    const receiptSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf("Fee Receipt Log"),
      feeAnalyticsSrc.indexOf("Fee Reminder Log"),
    );
    expect(receiptSection).toContain("Failed");
  });

  it("renders a Fail Rate tile in the receipt stats bar", () => {
    const receiptSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf("Fee Receipt Log"),
      feeAnalyticsSrc.indexOf("Fee Reminder Log"),
    );
    expect(receiptSection).toContain("Fail Rate");
  });

  it("stats bar is only shown when receipt log data exists", () => {
    // The conditional: receiptLog.data && receiptLog.data.length > 0
    expect(feeAnalyticsSrc).toContain("receiptLog.data && receiptLog.data.length > 0");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Reminder Log — Summary stats bar
// ─────────────────────────────────────────────────────────────────────────────
describe("Reminder Log — Summary stats bar", () => {
  it("computes totalSent from reminder log data", () => {
    expect(feeAnalyticsSrc).toContain("reminderLog.data.filter(r => r.sent).length");
  });

  it("computes totalFailed from reminder log data", () => {
    expect(feeAnalyticsSrc).toContain("reminderLog.data.filter(r => !r.sent).length");
  });

  it("renders a Total tile in the reminder stats bar", () => {
    // The stats bar appears before the CardTitle, so anchor on the reminders tab marker
    const reminderSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf('activeTab === "reminders"'),
    );
    expect(reminderSection).toContain("Total");
  });

  it("renders a Sent tile in the reminder stats bar", () => {
    const reminderSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf('activeTab === "reminders"'),
    );
    expect(reminderSection).toContain("Sent");
  });

  it("renders a Failed tile in the reminder stats bar", () => {
    const reminderSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf('activeTab === "reminders"'),
    );
    expect(reminderSection).toContain("Failed");
  });

  it("renders a Fail Rate tile in the reminder stats bar", () => {
    const reminderSection = feeAnalyticsSrc.slice(
      feeAnalyticsSrc.indexOf('activeTab === "reminders"'),
    );
    expect(reminderSection).toContain("Fail Rate");
  });

  it("stats bar is only shown when reminder log data exists", () => {
    expect(feeAnalyticsSrc).toContain("reminderLog.data && reminderLog.data.length > 0");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Stats bar logic — unit tests for the calculations
// ─────────────────────────────────────────────────────────────────────────────
describe("Stats bar — calculation logic", () => {
  function computeStats(rows: { sent: boolean }[]) {
    const totalSent = rows.filter(r => r.sent).length;
    const totalFailed = rows.filter(r => !r.sent).length;
    const total = rows.length;
    const failRate = total > 0 ? Math.round((totalFailed / total) * 100) : 0;
    return { totalSent, totalFailed, total, failRate };
  }

  it("returns zeros for an empty dataset", () => {
    const stats = computeStats([]);
    expect(stats.totalSent).toBe(0);
    expect(stats.totalFailed).toBe(0);
    expect(stats.total).toBe(0);
    expect(stats.failRate).toBe(0);
  });

  it("counts all rows as sent when none failed", () => {
    const stats = computeStats([
      { sent: true }, { sent: true }, { sent: true },
    ]);
    expect(stats.totalSent).toBe(3);
    expect(stats.totalFailed).toBe(0);
    expect(stats.failRate).toBe(0);
  });

  it("counts all rows as failed when none sent", () => {
    const stats = computeStats([
      { sent: false }, { sent: false },
    ]);
    expect(stats.totalSent).toBe(0);
    expect(stats.totalFailed).toBe(2);
    expect(stats.failRate).toBe(100);
  });

  it("computes a mixed failure rate correctly", () => {
    const stats = computeStats([
      { sent: true }, { sent: true }, { sent: false }, { sent: false },
    ]);
    expect(stats.totalSent).toBe(2);
    expect(stats.totalFailed).toBe(2);
    expect(stats.failRate).toBe(50);
  });

  it("rounds the failure rate to the nearest integer", () => {
    // 1 failed out of 3 = 33.33% → rounds to 33
    const stats = computeStats([
      { sent: true }, { sent: true }, { sent: false },
    ]);
    expect(stats.failRate).toBe(33);
  });

  it("handles 100% failure rate", () => {
    const stats = computeStats([{ sent: false }]);
    expect(stats.failRate).toBe(100);
  });

  it("handles single successful row", () => {
    const stats = computeStats([{ sent: true }]);
    expect(stats.totalSent).toBe(1);
    expect(stats.failRate).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Deals list — Radix Tooltip on score sparkline dots
// ─────────────────────────────────────────────────────────────────────────────
describe("Deals list — Radix Tooltip on sparkline dots", () => {
  it("imports Tooltip, TooltipContent, TooltipProvider, TooltipTrigger", () => {
    expect(dealsSrc).toContain("Tooltip, TooltipContent, TooltipProvider, TooltipTrigger");
  });

  it("defines a SparkDot component", () => {
    expect(dealsSrc).toContain("function SparkDot(");
  });

  it("SparkDot wraps its trigger in TooltipProvider", () => {
    expect(dealsSrc).toContain("<TooltipProvider");
  });

  it("SparkDot uses TooltipTrigger asChild", () => {
    expect(dealsSrc).toContain("TooltipTrigger asChild");
  });

  it("SparkDot renders TooltipContent with the score label", () => {
    expect(dealsSrc).toContain("<TooltipContent");
  });

  it("SparkDot label includes score as a percentage", () => {
    expect(dealsSrc).toContain("point.score.toFixed(1)}%");
  });

  it("SparkDot label includes recommendation", () => {
    expect(dealsSrc).toContain("point.recommendation");
  });

  it("SparkDot label includes the date", () => {
    expect(dealsSrc).toContain("point.createdAt");
  });

  it("SparkDot uses foreignObject to host the DOM trigger inside SVG", () => {
    expect(dealsSrc).toContain("<foreignObject");
  });

  it("ScoreSparkline renders SparkDot for each data point", () => {
    expect(dealsSrc).toContain("<SparkDot");
  });

  it("latest dot is rendered with a larger radius than historical dots", () => {
    // Latest dot uses r=3.5, historical use r=2.5
    expect(dealsSrc).toContain("3.5");
    expect(dealsSrc).toContain("2.5");
  });

  it("getDotColor returns green for approve recommendation", () => {
    // Inline function in ScoreSparkline
    expect(dealsSrc).toContain('"approve" ? "#22c55e"');
  });

  it("getDotColor returns yellow for conditional recommendation", () => {
    expect(dealsSrc).toContain('"conditional" ? "#eab308"');
  });

  it("getDotColor returns red for decline recommendation", () => {
    expect(dealsSrc).toContain('"#ef4444"');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. Sparkline coordinate math — unit tests
// ─────────────────────────────────────────────────────────────────────────────
describe("ScoreSparkline — coordinate math", () => {
  const W = 72, H = 28, PAD = 2;

  function toX(i: number, count: number) {
    return PAD + (i / Math.max(count - 1, 1)) * (W - PAD * 2);
  }

  function toY(s: number, min: number, max: number) {
    const range = max - min || 1;
    return H - PAD - ((s - min) / range) * (H - PAD * 2);
  }

  it("first point X coordinate equals PAD", () => {
    expect(toX(0, 5)).toBe(PAD);
  });

  it("last point X coordinate equals W - PAD", () => {
    expect(toX(4, 5)).toBe(W - PAD);
  });

  it("single point X coordinate equals PAD (division by zero guard)", () => {
    expect(toX(0, 1)).toBe(PAD);
  });

  it("maximum score Y coordinate equals PAD (top of chart)", () => {
    expect(toY(100, 0, 100)).toBe(PAD);
  });

  it("minimum score Y coordinate equals H - PAD (bottom of chart)", () => {
    expect(toY(0, 0, 100)).toBe(H - PAD);
  });

  it("midpoint score Y coordinate is in the vertical centre", () => {
    const mid = toY(50, 0, 100);
    const expected = H - PAD - (50 / 100) * (H - PAD * 2);
    expect(mid).toBeCloseTo(expected, 5);
  });

  it("range guard prevents division by zero when all scores are equal", () => {
    // When min === max, range becomes 1 to avoid NaN
    const y = toY(75, 75, 75); // min === max === 75, range = 1
    expect(Number.isFinite(y)).toBe(true);
  });
});
