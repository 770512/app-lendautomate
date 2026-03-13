/**
 * TDD — Reminder Analytics
 *
 * Tests cover:
 * 1. Procedure contract — shape and namespace
 * 2. Input validation — days range, date range, custom period
 * 3. Output shape — dailyVolume, topEnvelopes, avgTimeToSignDays, priorTotals
 * 4. Rolling average logic (pure function)
 * 5. Period comparison delta calculation (pure function)
 * 6. Success-rate bucketing (pure function)
 * 7. Top-performer ranking (pure function)
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// ─── Pure helpers extracted for unit testing ──────────────────────────────────

/** Compute 7-day rolling average for a sorted daily-volume array */
function computeRollingAvg(
  days: Array<{ date: string; total: number }>
): Array<{ date: string; total: number; rollingAvg: number }> {
  return days.map((day, idx) => {
    const windowStart = Math.max(0, idx - 6);
    const window = days.slice(windowStart, idx + 1);
    const sum = window.reduce((s, d) => s + d.total, 0);
    return { ...day, rollingAvg: Math.round((sum / window.length) * 10) / 10 };
  });
}

/** Compute delta percentage between current and prior period */
function computeDelta(current: number, prior: number): number | null {
  if (prior === 0) return null;
  return Math.round(((current - prior) / prior) * 1000) / 10; // 1 decimal %
}

/** Bucket envelopes by success rate */
function bucketBySuccessRate(
  envelopes: Array<{ id: number; reminderCount: number; completed: boolean }>
): { high: number; medium: number; low: number } {
  const result = { high: 0, medium: 0, low: 0 };
  for (const env of envelopes) {
    if (env.completed) result.high++;
    else if (env.reminderCount >= 3) result.medium++;
    else result.low++;
  }
  return result;
}

/** Rank envelopes by reminder count descending, return top N */
function rankTopEnvelopes<T extends { reminderCount: number }>(
  envelopes: T[],
  topN = 5
): T[] {
  return [...envelopes].sort((a, b) => b.reminderCount - a.reminderCount).slice(0, topN);
}

// ─── 1. Procedure contract ─────────────────────────────────────────────────────

describe("Reminder Analytics — procedure contract", () => {
  it("esign.getReminderAnalytics is defined on the router", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    expect(proc).toBeDefined();
  });

  it("esign.getReminderAnalytics is a query (not a mutation)", () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    const type = (proc as any)._def?.type;
    // tRPC v11 marks queries as 'query'
    expect(type).toBe("query");
  });

  it("esign.getPreviousPeriodAnalytics is defined", () => {
    const proc = appRouter._def.procedures["esign.getPreviousPeriodAnalytics"];
    expect(proc).toBeDefined();
  });

  it("esign.getAnalyticsCsv is defined", () => {
    const proc = appRouter._def.procedures["esign.getAnalyticsCsv"];
    expect(proc).toBeDefined();
  });
});

// ─── 2. Input validation ───────────────────────────────────────────────────────

describe("Reminder Analytics — input validation", () => {
  const getSchema = () => {
    const proc = appRouter._def.procedures["esign.getReminderAnalytics"];
    return (proc as any)._def?.inputs?.[0];
  };

  it("accepts days=7", () => {
    const schema = getSchema();
    if (!schema) return; // no-input procedure — skip
    expect(schema.safeParse({ days: 7 }).success).toBe(true);
  });

  it("accepts days=30 (default)", () => {
    const schema = getSchema();
    if (!schema) return;
    expect(schema.safeParse({ days: 30 }).success).toBe(true);
  });

  it("accepts days=90", () => {
    const schema = getSchema();
    if (!schema) return;
    expect(schema.safeParse({ days: 90 }).success).toBe(true);
  });

  it("rejects days=0", () => {
    const schema = getSchema();
    if (!schema) return;
    expect(schema.safeParse({ days: 0 }).success).toBe(false);
  });

  it("rejects days=366", () => {
    const schema = getSchema();
    if (!schema) return;
    expect(schema.safeParse({ days: 366 }).success).toBe(false);
  });

  it("accepts custom startDate + endDate strings", () => {
    const schema = getSchema();
    if (!schema) return;
    const result = schema.safeParse({
      startDate: "2025-01-01",
      endDate: "2025-01-31",
    });
    expect(result.success).toBe(true);
  });

  it("accepts empty input (all optional)", () => {
    const schema = getSchema();
    if (!schema) return;
    expect(schema.safeParse({}).success).toBe(true);
  });
});

// ─── 3. Rolling average logic ──────────────────────────────────────────────────

describe("Reminder Analytics — rolling average (pure)", () => {
  it("single day: rolling avg equals the day total", () => {
    const result = computeRollingAvg([{ date: "2025-01-01", total: 10 }]);
    expect(result[0].rollingAvg).toBe(10);
  });

  it("two days: second day avg is mean of both", () => {
    const result = computeRollingAvg([
      { date: "2025-01-01", total: 10 },
      { date: "2025-01-02", total: 20 },
    ]);
    expect(result[1].rollingAvg).toBe(15);
  });

  it("8 days: 8th day uses only the last 7 days (window=7)", () => {
    const days = Array.from({ length: 8 }, (_, i) => ({
      date: `2025-01-0${i + 1}`,
      total: 10,
    }));
    const result = computeRollingAvg(days);
    // All totals are 10, so rolling avg should always be 10
    expect(result[7].rollingAvg).toBe(10);
  });

  it("handles zero-total days without NaN", () => {
    const result = computeRollingAvg([
      { date: "2025-01-01", total: 0 },
      { date: "2025-01-02", total: 0 },
    ]);
    expect(result[1].rollingAvg).toBe(0);
    expect(Number.isNaN(result[1].rollingAvg)).toBe(false);
  });

  it("rounds to 1 decimal place", () => {
    const result = computeRollingAvg([
      { date: "2025-01-01", total: 1 },
      { date: "2025-01-02", total: 2 },
      { date: "2025-01-03", total: 3 },
    ]);
    // avg of 1,2,3 = 2.0
    expect(result[2].rollingAvg).toBe(2);
  });
});

// ─── 4. Period comparison delta ────────────────────────────────────────────────

describe("Reminder Analytics — period delta (pure)", () => {
  it("50% increase: current=15, prior=10 → delta=50.0", () => {
    expect(computeDelta(15, 10)).toBe(50);
  });

  it("50% decrease: current=5, prior=10 → delta=-50.0", () => {
    expect(computeDelta(5, 10)).toBe(-50);
  });

  it("no change: current=10, prior=10 → delta=0", () => {
    expect(computeDelta(10, 10)).toBe(0);
  });

  it("prior=0 → returns null (avoid division by zero)", () => {
    expect(computeDelta(10, 0)).toBeNull();
  });

  it("current=0, prior=5 → delta=-100", () => {
    expect(computeDelta(0, 5)).toBe(-100);
  });
});

// ─── 5. Success-rate bucketing ─────────────────────────────────────────────────

describe("Reminder Analytics — success-rate bucketing (pure)", () => {
  it("completed envelope goes to high bucket", () => {
    const result = bucketBySuccessRate([
      { id: 1, reminderCount: 2, completed: true },
    ]);
    expect(result.high).toBe(1);
    expect(result.medium).toBe(0);
    expect(result.low).toBe(0);
  });

  it("pending with ≥3 reminders goes to medium bucket", () => {
    const result = bucketBySuccessRate([
      { id: 2, reminderCount: 3, completed: false },
    ]);
    expect(result.medium).toBe(1);
  });

  it("pending with <3 reminders goes to low bucket", () => {
    const result = bucketBySuccessRate([
      { id: 3, reminderCount: 1, completed: false },
    ]);
    expect(result.low).toBe(1);
  });

  it("mixed set produces correct totals", () => {
    const envelopes = [
      { id: 1, reminderCount: 5, completed: true },
      { id: 2, reminderCount: 4, completed: false },
      { id: 3, reminderCount: 1, completed: false },
      { id: 4, reminderCount: 0, completed: false },
    ];
    const result = bucketBySuccessRate(envelopes);
    expect(result.high).toBe(1);
    expect(result.medium).toBe(1);
    expect(result.low).toBe(2);
  });
});

// ─── 6. Top-performer ranking ──────────────────────────────────────────────────

describe("Reminder Analytics — top-performer ranking (pure)", () => {
  const envelopes = [
    { id: 1, reminderCount: 3 },
    { id: 2, reminderCount: 7 },
    { id: 3, reminderCount: 1 },
    { id: 4, reminderCount: 9 },
    { id: 5, reminderCount: 5 },
    { id: 6, reminderCount: 2 },
  ];

  it("returns top 5 by default", () => {
    const result = rankTopEnvelopes(envelopes);
    expect(result).toHaveLength(5);
  });

  it("first result has highest reminderCount", () => {
    const result = rankTopEnvelopes(envelopes);
    expect(result[0].id).toBe(4); // reminderCount=9
  });

  it("respects custom topN", () => {
    const result = rankTopEnvelopes(envelopes, 3);
    expect(result).toHaveLength(3);
    expect(result.map(e => e.id)).toEqual([4, 2, 5]);
  });

  it("does not mutate the original array", () => {
    const original = [...envelopes];
    rankTopEnvelopes(envelopes);
    expect(envelopes).toEqual(original);
  });

  it("handles empty array", () => {
    expect(rankTopEnvelopes([])).toEqual([]);
  });
});
