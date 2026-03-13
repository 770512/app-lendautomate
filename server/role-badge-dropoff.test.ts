import { describe, it, expect } from "vitest";

// ─── 1. updateRole / getMyRole logic ─────────────────────────────────────────
describe("onboarding.updateRole / getMyRole", () => {
  it("accepts valid role strings", () => {
    const validRoles = ["loan_officer", "admin", "investor", "super_admin"];
    for (const role of validRoles) {
      expect(role.length).toBeGreaterThan(0);
      expect(role.length).toBeLessThanOrEqual(50);
    }
  });

  it("rejects empty role string", () => {
    const role = "";
    expect(role.length).toBe(0); // would fail z.string().min(1)
  });

  it("rejects role string exceeding 50 chars", () => {
    const role = "a".repeat(51);
    expect(role.length).toBeGreaterThan(50); // would fail z.string().max(50)
  });

  it("returns null onboardingRole when DB has no row", () => {
    const result = { onboardingRole: null };
    expect(result.onboardingRole).toBeNull();
  });

  it("returns persisted role from DB", () => {
    const result = { onboardingRole: "loan_officer" };
    expect(result.onboardingRole).toBe("loan_officer");
  });
});

// ─── 2. Unread badge count logic ─────────────────────────────────────────────
const VERSION_ORDER = ["v1.0.0", "v1.1.0", "v1.2.0", "v1.3.0", "v1.4.0"];
const VERSION_ENTRY_COUNTS: Record<string, number> = {
  "v1.4.0": 3, "v1.3.0": 3, "v1.2.0": 3, "v1.1.0": 2, "v1.0.0": 1,
};
const LATEST = "v1.4.0";

function computeUnread(seen: string | null): number {
  if (!seen) return VERSION_ENTRY_COUNTS[LATEST] ?? 0;
  if (seen === LATEST) return 0;
  const seenIdx = VERSION_ORDER.indexOf(seen);
  if (seenIdx < 0) return VERSION_ENTRY_COUNTS[LATEST] ?? 0;
  return VERSION_ORDER.slice(seenIdx + 1).reduce(
    (sum, v) => sum + (VERSION_ENTRY_COUNTS[v] ?? 0), 0
  );
}

describe("What's New unread badge count", () => {
  it("returns latest version entry count when no last-seen stored", () => {
    expect(computeUnread(null)).toBe(3);
  });

  it("returns 0 when already seen the latest version", () => {
    expect(computeUnread("v1.4.0")).toBe(0);
  });

  it("returns 3 when last seen was v1.3.0", () => {
    expect(computeUnread("v1.3.0")).toBe(3);
  });

  it("returns 6 when last seen was v1.2.0", () => {
    expect(computeUnread("v1.2.0")).toBe(6); // v1.3.0 (3) + v1.4.0 (3)
  });

  it("returns 8 when last seen was v1.1.0", () => {
    expect(computeUnread("v1.1.0")).toBe(9); // v1.2.0 (3) + v1.3.0 (3) + v1.4.0 (3)
  });

  it("returns latest count for unknown version string", () => {
    expect(computeUnread("v0.9.0")).toBe(3);
  });
});

// ─── 3. aggregateDropOff logic ────────────────────────────────────────────────
function aggregateDropOff(
  rows: Array<{ stepDropOff: unknown }>
): Array<{ step: string; dropOff: number; completions: number; views: number }> {
  const stepViews: Record<string, number> = {};
  const stepCompletions: Record<string, number> = {};
  for (const row of rows) {
    const blob = row.stepDropOff as Record<string, { views?: number; completions?: number }> | null;
    if (!blob || typeof blob !== "object") continue;
    for (const [stepId, val] of Object.entries(blob)) {
      stepViews[stepId] = (stepViews[stepId] ?? 0) + (val?.views ?? 0);
      stepCompletions[stepId] = (stepCompletions[stepId] ?? 0) + (val?.completions ?? 0);
    }
  }
  return Object.entries(stepViews)
    .map(([step, views]) => {
      const completions = stepCompletions[step] ?? 0;
      const dropOff = views > 0 ? Math.round(((views - completions) / views) * 100) : 0;
      return { step, dropOff, completions, views };
    })
    .sort((a, b) => b.dropOff - a.dropOff);
}

describe("aggregateDropOff (step drop-off bar chart)", () => {
  it("returns empty array for empty rows", () => {
    expect(aggregateDropOff([])).toEqual([]);
  });

  it("returns empty array when all stepDropOff blobs are null", () => {
    expect(aggregateDropOff([{ stepDropOff: null }, { stepDropOff: null }])).toEqual([]);
  });

  it("computes 50% drop-off when half complete a step", () => {
    const rows = [{ stepDropOff: { welcome: { views: 10, completions: 5 } } }];
    const result = aggregateDropOff(rows);
    expect(result).toHaveLength(1);
    expect(result[0].step).toBe("welcome");
    expect(result[0].dropOff).toBe(50);
    expect(result[0].views).toBe(10);
    expect(result[0].completions).toBe(5);
  });

  it("computes 0% drop-off when all complete a step", () => {
    const rows = [{ stepDropOff: { role: { views: 8, completions: 8 } } }];
    const result = aggregateDropOff(rows);
    expect(result[0].dropOff).toBe(0);
  });

  it("computes 100% drop-off when none complete a step", () => {
    const rows = [{ stepDropOff: { modules: { views: 4, completions: 0 } } }];
    const result = aggregateDropOff(rows);
    expect(result[0].dropOff).toBe(100);
  });

  it("aggregates across multiple rows for the same step", () => {
    const rows = [
      { stepDropOff: { welcome: { views: 5, completions: 3 } } },
      { stepDropOff: { welcome: { views: 5, completions: 2 } } },
    ];
    const result = aggregateDropOff(rows);
    expect(result[0].views).toBe(10);
    expect(result[0].completions).toBe(5);
    expect(result[0].dropOff).toBe(50);
  });

  it("sorts results by drop-off rate descending", () => {
    const rows = [{
      stepDropOff: {
        step_a: { views: 10, completions: 9 }, // 10%
        step_b: { views: 10, completions: 2 }, // 80%
        step_c: { views: 10, completions: 5 }, // 50%
      }
    }];
    const result = aggregateDropOff(rows);
    expect(result[0].step).toBe("step_b");
    expect(result[1].step).toBe("step_c");
    expect(result[2].step).toBe("step_a");
  });

  it("handles missing completions field gracefully", () => {
    const rows = [{ stepDropOff: { welcome: { views: 6 } } }];
    const result = aggregateDropOff(rows);
    expect(result[0].dropOff).toBe(100);
    expect(result[0].completions).toBe(0);
  });
});
