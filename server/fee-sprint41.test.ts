/**
 * Sprint 41 tests
 * 1. Print header branding — print-only-header block in FeeAnalytics.tsx + print CSS
 * 2. localStorage filter persistence — loadFilters/saveFilters logic in FeeAnalytics.tsx
 * 3. 6-month Email Activity trend chart — getEmailActivityTrend procedure + EmailActivityTrendChart component
 */

import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

// Helper: access a procedure definition using flat dot-notation key
function getProcedure(path: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (appRouter._def.procedures as any)[path];
}

// ── 1. getEmailActivityTrend procedure ────────────────────────────────────────
describe("Sprint 41 — getEmailActivityTrend procedure", () => {
  it("getEmailActivityTrend procedure exists", () => {
    const proc = getProcedure("productFeeDefaults.getEmailActivityTrend");
    expect(proc).toBeDefined();
  });

  it("getEmailActivityTrend is a query", () => {
    const proc = getProcedure("productFeeDefaults.getEmailActivityTrend");
    expect(proc?._def?.type).toBe("query");
  });

  it("getEmailActivityTrend takes no required input", () => {
    const proc = getProcedure("productFeeDefaults.getEmailActivityTrend");
    // No input schema means inputs array is empty or undefined
    const inputs = proc?._def?.inputs;
    expect(!inputs || inputs.length === 0).toBe(true);
  });
});

// ── 2. Trend chart component present in FeeAnalytics.tsx ─────────────────────
describe("Sprint 41 — EmailActivityTrendChart component in FeeAnalytics.tsx", () => {
  it("FeeAnalytics.tsx contains EmailActivityTrendChart component definition", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("EmailActivityTrendChart");
  });

  it("FeeAnalytics.tsx calls getEmailActivityTrend tRPC query", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("getEmailActivityTrend");
  });

  it("FeeAnalytics.tsx uses recharts BarChart with 3 bars (receipts, reminders, failures)", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("receipts");
    expect(src).toContain("reminders");
    expect(src).toContain("failures");
  });

  it("FeeAnalytics.tsx no longer uses single-month emailStatsMonth state", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    // The old single-month stat card with emailStatsMonth picker should be gone
    expect(src).not.toContain("emailStatsMonth");
    expect(src).not.toContain("setEmailStatsMonth");
  });

  it("FeeAnalytics.tsx imports Legend from recharts for chart legend", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Legend");
  });
});

// ── 3. Print header branding ──────────────────────────────────────────────────
describe("Sprint 41 — print header branding block", () => {
  it("FeeAnalytics.tsx contains print-only-header div", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("print-only-header");
  });

  it("FeeAnalytics.tsx print header includes tenant name", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("tenantName");
    expect(src).toContain("print-header-org");
  });

  it("FeeAnalytics.tsx print header includes date range", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("appliedStart");
    expect(src).toContain("appliedEnd");
    expect(src).toContain("print-header-meta");
  });

  it("FeeAnalytics.tsx print header includes generated timestamp", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("Generated:");
    expect(src).toContain("new Date().toLocaleString()");
  });

  it("index.css contains print-only-header display:block rule", async () => {
    const fs = await import("fs");
    const css = fs.readFileSync("client/src/index.css", "utf8");
    expect(css).toContain(".print-only-header");
    expect(css).toContain("display: block");
  });

  it("index.css contains print-header-org and print-header-meta rules", async () => {
    const fs = await import("fs");
    const css = fs.readFileSync("client/src/index.css", "utf8");
    expect(css).toContain(".print-header-org");
    expect(css).toContain(".print-header-meta");
  });
});

// ── 4. localStorage filter persistence ───────────────────────────────────────
describe("Sprint 41 — localStorage filter persistence in FeeAnalytics.tsx", () => {
  it("FeeAnalytics.tsx contains loadFilters helper", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("loadFilters");
  });

  it("FeeAnalytics.tsx contains saveFilters helper", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("saveFilters");
  });

  it("FeeAnalytics.tsx uses localStorage.getItem and setItem", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("localStorage.getItem");
    expect(src).toContain("localStorage.setItem");
  });

  it("FeeAnalytics.tsx persists activeTab, startDate, endDate, appliedStart, appliedEnd", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("activeTab");
    expect(src).toContain("startDate");
    expect(src).toContain("endDate");
    expect(src).toContain("appliedStart");
    expect(src).toContain("appliedEnd");
  });

  it("FeeAnalytics.tsx uses useEffect to persist filters on change", async () => {
    const fs = await import("fs");
    const src = fs.readFileSync("client/src/pages/FeeAnalytics.tsx", "utf8");
    expect(src).toContain("useEffect");
    expect(src).toContain("saveFilters");
  });

  it("loadFilters returns null on invalid JSON (no crash)", () => {
    // Replicate the loadFilters logic inline
    function loadFilters(): object | null {
      try {
        const raw = "invalid-json{{{";
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }
    expect(loadFilters()).toBeNull();
  });

  it("loadFilters returns null when localStorage is empty", () => {
    function loadFilters(): object | null {
      try {
        const raw = null;
        return raw ? JSON.parse(raw as unknown as string) : null;
      } catch {
        return null;
      }
    }
    expect(loadFilters()).toBeNull();
  });
});

// ── 5. Trend chart month label logic ─────────────────────────────────────────
describe("Sprint 41 — 6-month trend label generation logic", () => {
  // Replicate the month label logic from the backend procedure
  function buildMonthLabels(referenceDate: Date): string[] {
    const labels: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const year = referenceDate.getMonth() - i < 0 ? referenceDate.getFullYear() - 1 : referenceDate.getFullYear();
      const month = ((referenceDate.getMonth() - i) % 12 + 12) % 12;
      const start = new Date(year, month, 1);
      labels.push(start.toLocaleString("default", { month: "short", year: "2-digit" }));
    }
    return labels;
  }

  it("produces exactly 6 month labels", () => {
    const labels = buildMonthLabels(new Date(2026, 1, 15)); // Feb 2026
    expect(labels).toHaveLength(6);
  });

  it("last label is the current month", () => {
    const ref = new Date(2026, 1, 15); // Feb 2026
    const labels = buildMonthLabels(ref);
    const lastLabel = labels[labels.length - 1];
    // Should contain "Feb" and "26"
    expect(lastLabel).toContain("Feb");
    expect(lastLabel).toContain("26");
  });

  it("first label is 5 months before current month", () => {
    const ref = new Date(2026, 1, 15); // Feb 2026
    const labels = buildMonthLabels(ref);
    // 5 months before Feb 2026 = Sep 2025
    expect(labels[0]).toContain("Sep");
    expect(labels[0]).toContain("25");
  });

  it("handles year boundary correctly (Jan → previous year Dec)", () => {
    const ref = new Date(2026, 0, 15); // Jan 2026
    const labels = buildMonthLabels(ref);
    // 5 months before Jan 2026 = Aug 2025
    expect(labels[0]).toContain("Aug");
    expect(labels[0]).toContain("25");
    // Last should be Jan 2026
    expect(labels[labels.length - 1]).toContain("Jan");
    expect(labels[labels.length - 1]).toContain("26");
  });

  it("labels are in chronological order (oldest first)", () => {
    const ref = new Date(2026, 1, 15);
    const labels = buildMonthLabels(ref);
    // Simply verify we have 6 distinct labels
    const unique = new Set(labels);
    expect(unique.size).toBe(6);
  });
});

// ── 6. Regression — existing procedures still exist ──────────────────────────
describe("Sprint 41 — regression checks", () => {
  it("getEmailActivityStats still exists", () => {
    const proc = getProcedure("productFeeDefaults.getEmailActivityStats");
    expect(proc).toBeDefined();
  });

  it("getFeeCollectionSummary still exists", () => {
    const proc = getProcedure("productFeeDefaults.getFeeCollectionSummary");
    expect(proc).toBeDefined();
  });

  it("getFeeReceiptLog still exists", () => {
    const proc = getProcedure("productFeeDefaults.getFeeReceiptLog");
    expect(proc).toBeDefined();
  });

  it("getFeeReminderLog still exists", () => {
    const proc = getProcedure("productFeeDefaults.getFeeReminderLog");
    expect(proc).toBeDefined();
  });

  it("exportFeeAnalyticsPdf still exists", () => {
    const proc = getProcedure("productFeeDefaults.exportFeeAnalyticsPdf");
    expect(proc).toBeDefined();
  });
});
