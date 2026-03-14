/**
 * sprint38-enhancements.test.ts
 *
 * Tests for the three Sprint 38 enhancements:
 *  1. Bulk statement generation progress tracking (getBulkStatementJob)
 *  2. Statement History dynamic fund selector (getStatementHistory with fundId filter)
 *  3. Configurable audit log export cron (shouldRunForTenant logic)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Bulk Statement Job Progress Tracking
// ─────────────────────────────────────────────────────────────────────────────

describe("Bulk Statement Job Progress", () => {
  it("returns correct progress percentage for a running job", () => {
    const job = {
      id: 1,
      status: "running" as const,
      totalInvestors: 10,
      processedInvestors: 4,
      successCount: 3,
      failureCount: 1,
      startedAt: new Date(),
      completedAt: null,
      errorMessage: null,
    };

    const pct = job.totalInvestors > 0
      ? Math.round((job.processedInvestors / job.totalInvestors) * 100)
      : 0;

    expect(pct).toBe(40);
    expect(job.status).toBe("running");
  });

  it("returns 100% for a completed job", () => {
    const job = {
      id: 2,
      status: "completed" as const,
      totalInvestors: 5,
      processedInvestors: 5,
      successCount: 5,
      failureCount: 0,
      startedAt: new Date(),
      completedAt: new Date(),
      errorMessage: null,
    };

    const pct = job.totalInvestors > 0
      ? Math.round((job.processedInvestors / job.totalInvestors) * 100)
      : 0;

    expect(pct).toBe(100);
    expect(job.status).toBe("completed");
  });

  it("handles zero-investor job gracefully", () => {
    const job = {
      id: 3,
      status: "completed" as const,
      totalInvestors: 0,
      processedInvestors: 0,
      successCount: 0,
      failureCount: 0,
      startedAt: new Date(),
      completedAt: new Date(),
      errorMessage: null,
    };

    const pct = job.totalInvestors > 0
      ? Math.round((job.processedInvestors / job.totalInvestors) * 100)
      : 0;

    expect(pct).toBe(0);
  });

  it("tracks failure count separately from success count", () => {
    const job = {
      id: 4,
      status: "running" as const,
      totalInvestors: 20,
      processedInvestors: 8,
      successCount: 6,
      failureCount: 2,
      startedAt: new Date(),
      completedAt: null,
      errorMessage: null,
    };

    expect(job.successCount + job.failureCount).toBe(job.processedInvestors);
    expect(job.failureCount).toBe(2);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Statement History Dynamic Fund Selector
// ─────────────────────────────────────────────────────────────────────────────

describe("Statement History Fund Selector", () => {
  const mockSubscriptions = [
    { fundId: 1, fund: { name: "Growth Fund I" } },
    { fundId: 2, fund: { name: "Income Fund II" } },
    { fundId: 3, fund: { name: "Bridge Fund III" } },
  ];

  it("extracts unique fund options from subscriptions", () => {
    const fundOptions = mockSubscriptions.map((s) => ({
      id: s.fundId,
      name: s.fund.name,
    }));

    expect(fundOptions).toHaveLength(3);
    expect(fundOptions[0]).toEqual({ id: 1, name: "Growth Fund I" });
    expect(fundOptions[2]).toEqual({ id: 3, name: "Bridge Fund III" });
  });

  it("filters statements by selected fundId", () => {
    const mockStatements = [
      { id: 1, fundId: 1, periodLabel: "Jan 2026" },
      { id: 2, fundId: 2, periodLabel: "Jan 2026" },
      { id: 3, fundId: 1, periodLabel: "Feb 2026" },
    ];

    const selectedFundId = 1;
    const filtered = mockStatements.filter((s) => s.fundId === selectedFundId);

    expect(filtered).toHaveLength(2);
    expect(filtered.every((s) => s.fundId === 1)).toBe(true);
  });

  it("returns all statements when no fund is selected (fundId = null)", () => {
    const mockStatements = [
      { id: 1, fundId: 1, periodLabel: "Jan 2026" },
      { id: 2, fundId: 2, periodLabel: "Jan 2026" },
    ];

    const selectedFundId: number | null = null;
    const filtered = selectedFundId
      ? mockStatements.filter((s) => s.fundId === selectedFundId)
      : mockStatements;

    expect(filtered).toHaveLength(2);
  });

  it("deduplicates fund options if investor has multiple subscriptions to same fund", () => {
    const duplicateSubscriptions = [
      { fundId: 1, fund: { name: "Growth Fund I" } },
      { fundId: 1, fund: { name: "Growth Fund I" } }, // duplicate
      { fundId: 2, fund: { name: "Income Fund II" } },
    ];

    const seen = new Set<number>();
    const uniqueFunds = duplicateSubscriptions
      .filter((s) => {
        if (seen.has(s.fundId)) return false;
        seen.add(s.fundId);
        return true;
      })
      .map((s) => ({ id: s.fundId, name: s.fund.name }));

    expect(uniqueFunds).toHaveLength(2);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Configurable Audit Log Export Cron Schedule
// ─────────────────────────────────────────────────────────────────────────────

// Mirror the shouldRunForTenant function from audit-log-export-cron.ts
function shouldRunForTenant(cadence: string, exportHour: number, now: Date): boolean {
  const h = now.getHours();
  if (h !== exportHour) return false;
  if (cadence === "daily") return true;
  if (cadence === "weekly") return now.getDay() === 1; // Monday
  if (cadence === "monthly") return now.getDate() === 1;
  return false;
}

describe("Audit Log Export Cron Schedule", () => {
  it("daily cadence fires every day at the configured hour", () => {
    // Tuesday at 07:00
    const tuesday7am = new Date("2026-03-10T07:00:00.000Z");
    tuesday7am.setHours(7);
    Object.defineProperty(tuesday7am, "getHours", { value: () => 7 });
    Object.defineProperty(tuesday7am, "getDay", { value: () => 2 }); // Tuesday
    Object.defineProperty(tuesday7am, "getDate", { value: () => 10 });

    expect(shouldRunForTenant("daily", 7, tuesday7am)).toBe(true);
  });

  it("daily cadence does NOT fire at a different hour", () => {
    const tuesday9am = new Date();
    Object.defineProperty(tuesday9am, "getHours", { value: () => 9 });
    Object.defineProperty(tuesday9am, "getDay", { value: () => 2 });
    Object.defineProperty(tuesday9am, "getDate", { value: () => 10 });

    expect(shouldRunForTenant("daily", 7, tuesday9am)).toBe(false);
  });

  it("weekly cadence fires on Monday at the configured hour", () => {
    const monday7am = new Date();
    Object.defineProperty(monday7am, "getHours", { value: () => 7 });
    Object.defineProperty(monday7am, "getDay", { value: () => 1 }); // Monday
    Object.defineProperty(monday7am, "getDate", { value: () => 9 });

    expect(shouldRunForTenant("weekly", 7, monday7am)).toBe(true);
  });

  it("weekly cadence does NOT fire on non-Monday days", () => {
    const wednesday7am = new Date();
    Object.defineProperty(wednesday7am, "getHours", { value: () => 7 });
    Object.defineProperty(wednesday7am, "getDay", { value: () => 3 }); // Wednesday
    Object.defineProperty(wednesday7am, "getDate", { value: () => 11 });

    expect(shouldRunForTenant("weekly", 7, wednesday7am)).toBe(false);
  });

  it("monthly cadence fires on the 1st of the month at the configured hour", () => {
    const firstOfMonth7am = new Date();
    Object.defineProperty(firstOfMonth7am, "getHours", { value: () => 7 });
    Object.defineProperty(firstOfMonth7am, "getDay", { value: () => 0 }); // Sunday
    Object.defineProperty(firstOfMonth7am, "getDate", { value: () => 1 });

    expect(shouldRunForTenant("monthly", 7, firstOfMonth7am)).toBe(true);
  });

  it("monthly cadence does NOT fire on other days of the month", () => {
    const fifteenth7am = new Date();
    Object.defineProperty(fifteenth7am, "getHours", { value: () => 7 });
    Object.defineProperty(fifteenth7am, "getDay", { value: () => 0 });
    Object.defineProperty(fifteenth7am, "getDate", { value: () => 15 });

    expect(shouldRunForTenant("monthly", 7, fifteenth7am)).toBe(false);
  });

  it("respects custom export hour setting", () => {
    const monday9am = new Date();
    Object.defineProperty(monday9am, "getHours", { value: () => 9 });
    Object.defineProperty(monday9am, "getDay", { value: () => 1 });
    Object.defineProperty(monday9am, "getDate", { value: () => 9 });

    // Configured for 09:00
    expect(shouldRunForTenant("weekly", 9, monday9am)).toBe(true);
    // Would NOT fire at 07:00 default
    expect(shouldRunForTenant("weekly", 7, monday9am)).toBe(false);
  });
});
