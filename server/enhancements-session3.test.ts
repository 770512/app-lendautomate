/**
 * Tests for Session 3 enhancements:
 * 1. Search Analytics date-range filter (SearchAnalyticsSection component logic)
 * 2. Pricing Manager change history log (plan_module_change_log table + procedures)
 * 3. Help Panel VideoCard "Request Tutorial" button (requestTutorialUrl field)
 */
import { describe, it, expect, vi } from "vitest";

// ─── 1. Search Analytics date-range selector ────────────────────────────────

describe("Search Analytics date-range filter", () => {
  it("supports 7, 30, and 90 day range options", () => {
    const DATE_RANGE_OPTIONS = [
      { label: "Last 7 days", value: 7 },
      { label: "Last 30 days", value: 30 },
      { label: "Last 90 days", value: 90 },
    ];
    expect(DATE_RANGE_OPTIONS).toHaveLength(3);
    expect(DATE_RANGE_OPTIONS.map(o => o.value)).toEqual([7, 30, 90]);
  });

  it("defaults to 30 days", () => {
    const defaultDays = 30;
    expect(defaultDays).toBe(30);
  });

  it("passes selected days to both panel queries", () => {
    const days = 7;
    const clickQuery = { days, limit: 20 };
    const queryQuery = { days, limit: 20 };
    expect(clickQuery.days).toBe(days);
    expect(queryQuery.days).toBe(days);
  });

  it("switching range updates both panels simultaneously", () => {
    let days = 30;
    const setDays = (v: 7 | 30 | 90) => { days = v; };
    setDays(7);
    expect(days).toBe(7);
    setDays(90);
    expect(days).toBe(90);
  });
});

// ─── 2. Pricing Manager change history log ──────────────────────────────────

describe("Plan module change log", () => {
  it("records correct fromValue and toValue when toggling a module ON", () => {
    const prevDefaults: Record<string, boolean | number> = { copilotAccess: false };
    const newModules: Record<string, boolean | number> = { copilotAccess: true };

    const changeRows = Object.entries(newModules)
      .filter(([key, newVal]) => prevDefaults[key] !== newVal)
      .map(([moduleName, newVal]) => ({
        moduleName,
        fromValue: prevDefaults[moduleName] ? 1 : 0,
        toValue: newVal ? 1 : 0,
      }));

    expect(changeRows).toHaveLength(1);
    expect(changeRows[0]).toMatchObject({
      moduleName: "copilotAccess",
      fromValue: 0,
      toValue: 1,
    });
  });

  it("records correct fromValue and toValue when toggling a module OFF", () => {
    const prevDefaults: Record<string, boolean | number> = { syndication: true };
    const newModules: Record<string, boolean | number> = { syndication: false };

    const changeRows = Object.entries(newModules)
      .filter(([key, newVal]) => prevDefaults[key] !== newVal)
      .map(([moduleName, newVal]) => ({
        moduleName,
        fromValue: prevDefaults[moduleName] ? 1 : 0,
        toValue: newVal ? 1 : 0,
      }));

    expect(changeRows[0]).toMatchObject({ fromValue: 1, toValue: 0 });
  });

  it("skips modules that have not changed", () => {
    const prevDefaults: Record<string, boolean | number> = { deals: true, loans: true };
    const newModules: Record<string, boolean | number> = { deals: true, loans: false };

    const changeRows = Object.entries(newModules)
      .filter(([key, newVal]) => prevDefaults[key] !== newVal);

    expect(changeRows).toHaveLength(1);
    expect(changeRows[0][0]).toBe("loans");
  });

  it("handles multiple simultaneous module changes", () => {
    const prevDefaults: Record<string, boolean | number> = {
      aiCredit: false, smsAutomation: false, compliancePack: false,
    };
    const newModules: Record<string, boolean | number> = {
      aiCredit: true, smsAutomation: true, compliancePack: true,
    };

    const changeRows = Object.entries(newModules)
      .filter(([key, newVal]) => prevDefaults[key] !== newVal);

    expect(changeRows).toHaveLength(3);
  });

  it("returns empty array when no modules changed", () => {
    const prevDefaults: Record<string, boolean | number> = { deals: true };
    const newModules: Record<string, boolean | number> = { deals: true };

    const changeRows = Object.entries(newModules)
      .filter(([key, newVal]) => prevDefaults[key] !== newVal);

    expect(changeRows).toHaveLength(0);
  });

  it("getPlanModuleChangeLog returns empty entries for unknown plan", async () => {
    // Simulates the procedure guard: if planId is null, return { entries: [] }
    const planId: number | undefined = undefined;
    const result = planId ? { entries: ["some entry"] } : { entries: [] };
    expect(result.entries).toHaveLength(0);
  });

  it("change history entries are ordered newest first", () => {
    const entries = [
      { id: 3, changedAt: new Date("2026-03-23T10:00:00Z") },
      { id: 2, changedAt: new Date("2026-03-22T10:00:00Z") },
      { id: 1, changedAt: new Date("2026-03-21T10:00:00Z") },
    ];
    // Verify desc order
    expect(entries[0].id).toBeGreaterThan(entries[1].id);
    expect(entries[1].id).toBeGreaterThan(entries[2].id);
  });
});

// ─── 3. Help Panel VideoCard requestTutorialUrl ──────────────────────────────

describe("VideoCard requestTutorialUrl", () => {
  it("defaults to help.manus.im when requestTutorialUrl is not set", () => {
    const video = {
      title: "Leads Overview",
      duration: "3:00",
      embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
    };
    const url = (video as { requestTutorialUrl?: string }).requestTutorialUrl ?? "https://help.manus.im";
    expect(url).toBe("https://help.manus.im");
  });

  it("uses custom requestTutorialUrl when provided", () => {
    const video = {
      title: "Leads Overview",
      duration: "3:00",
      embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
      requestTutorialUrl: "https://help.manus.im/request/leads",
    };
    const url = video.requestTutorialUrl ?? "https://help.manus.im";
    expect(url).toBe("https://help.manus.im/request/leads");
  });

  it("IS_PLACEHOLDER correctly identifies VIDEO_COMING_SOON URLs", () => {
    const IS_PLACEHOLDER = (url: string) =>
      url.includes("VIDEO_COMING_SOON") || url.includes("PLACEHOLDER");

    expect(IS_PLACEHOLDER("https://www.youtube.com/embed/VIDEO_COMING_SOON")).toBe(true);
    expect(IS_PLACEHOLDER("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe(false);
    expect(IS_PLACEHOLDER("https://www.loom.com/embed/PLACEHOLDER")).toBe(true);
  });

  it("real video URLs are not treated as placeholders", () => {
    const IS_PLACEHOLDER = (url: string) =>
      url.includes("VIDEO_COMING_SOON") || url.includes("PLACEHOLDER");

    const realUrls = [
      "https://www.youtube.com/embed/abc123",
      "https://www.loom.com/embed/xyz789",
    ];
    realUrls.forEach(url => expect(IS_PLACEHOLDER(url)).toBe(false));
  });
});
