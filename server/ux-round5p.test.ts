/**
 * UX Round 5P — Help System Improvements
 *
 * UX-63: Global search across all help content in the Help panel
 * UX-64: VIDEO_COMING_SOON placeholders handled gracefully (VideoCard component)
 * UX-65: PageHelpButton click events tracked via helpAnalytics.trackEvent
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const HELP_PANEL_PATH = path.join(ROOT, "client/src/components/HelpPanel.tsx");
const HELP_ANALYTICS_ROUTER_PATH = path.join(ROOT, "server/routers/helpAnalytics.ts");
const PAGE_HELP_BUTTON_PATH = path.join(ROOT, "client/src/components/PageHelpButton.tsx");
const HELP_ANALYTICS_DASHBOARD_PATH = path.join(ROOT, "client/src/pages/HelpAnalyticsDashboard.tsx");

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-63: Global search ─────────────────────────────────────────────────────
describe("UX-63: Global search across all help content", () => {
  it("HelpPanel imports useMemo and useCallback for global search", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("useMemo");
    expect(src).toContain("useCallback");
  });

  it("HelpPanel computes globalResults using HELP_CONTENT entries", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("globalResults");
    expect(src).toContain("HELP_CONTENT");
    expect(src).toContain("globalResultsByPage");
  });

  it("HelpPanel renders a 'Results from other pages' section when globalResults exist", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("Results from other pages");
  });

  it("HelpPanel has a 'Go to page' navigation link in global results", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("Go to page");
    // navigate is called with the route (possibly with a hash anchor for deep-linking)
    expect(src).toContain("navigate(target)");
  });

  it("Search input has updated placeholder reflecting global scope", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("Search all help content");
  });

  it("Empty state message distinguishes between no-results and global-results-available", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("No results on this page for");
    expect(src).toContain("see results from other pages below");
  });

  it("HELP_CONTENT has more than 50 route entries (comprehensive coverage)", () => {
    const src = readFile(HELP_PANEL_PATH);
    // Count route keys — lines starting with a quoted route path
    const matches = src.match(/^\s*"\/[a-z][^"]*":\s*\{/gm) || [];
    expect(matches.length).toBeGreaterThan(50);
  });

  it("New Round 5O pages have entries in HELP_CONTENT", () => {
    const src = readFile(HELP_PANEL_PATH);
    const newRoutes = [
      '"/access-requests"',
      '"/tasks"',
      '"/risk-dashboard"',
      '"/mentorship"',
      '"/power-of-sale"',
    ];
    for (const route of newRoutes) {
      expect(src).toContain(route);
    }
  });

  it("globalResults are sliced to max 40 to prevent panel overflow", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain(".slice(0, 40)");
  });
});

// ─── UX-64: VIDEO_COMING_SOON handled gracefully ─────────────────────────────
describe("UX-64: VIDEO_COMING_SOON placeholders handled gracefully", () => {
  it("HelpPanel uses VIDEO_COMING_SOON sentinel (not a broken URL)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("VIDEO_COMING_SOON");
  });

  it("VideoCard component renders a 'coming soon' placeholder for VIDEO_COMING_SOON", () => {
    const src = readFile(HELP_PANEL_PATH);
    // VideoCard should check for the sentinel and show a placeholder
    expect(src).toContain("Tutorial coming soon");
  });

  it("VideoCard 'Notify me' button is wired to logTutorialRequest", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("logTutorialRequest");
  });

  it("No broken embed URLs (non-sentinel, non-YouTube, non-Loom) in HELP_CONTENT", () => {
    const src = readFile(HELP_PANEL_PATH);
    // Extract all embedUrl values
    const embedUrlMatches = src.match(/embedUrl:\s*["']([^"']+)["']/g) || [];
    for (const match of embedUrlMatches) {
      const url = match.replace(/embedUrl:\s*["']/, "").replace(/["']$/, "");
      const isValid =
        url === "VIDEO_COMING_SOON" ||
        url.startsWith("https://www.youtube.com/") ||
        url.startsWith("https://www.loom.com/") ||
        url.startsWith("https://player.vimeo.com/");
      expect(isValid).toBe(true);
    }
  });
});

// ─── UX-65: Analytics tracking ────────────────────────────────────────────────
describe("UX-65: Help panel analytics tracking", () => {
  it("HelpPanel calls trpc.helpAnalytics.trackEvent on panel open", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("trackEvent");
    expect(src).toContain("helpAnalytics.trackEvent.useMutation");
    expect(src).toContain('eventType: "view"');
  });

  it("HelpPanel tracks search events with the query string", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain('eventType: "search"');
    expect(src).toContain("searchQuery: query.trim()");
  });

  it("Search tracking is debounced to avoid excessive API calls", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("searchDebounceRef");
    expect(src).toContain("clearTimeout");
    expect(src).toContain("setTimeout");
  });

  it("Panel open tracking fires inside a useEffect on open state change", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("if (open)");
    expect(src).toContain("trackEvent.mutate");
  });

  it("helpAnalytics router has trackEvent procedure with search event type", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("trackEvent");
    expect(src).toContain('"search"');
    expect(src).toContain("searchQuery");
  });

  it("helpAnalytics router has getMetrics and getTopPages procedures", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("getMetrics");
    expect(src).toContain("getTopPages");
  });

  it("HelpAnalyticsDashboard renders Total Views and Top Pages chart", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("totalViews");
    expect(src).toContain("getTopPages");
    expect(src).toContain("BarChart");
  });

  it("HelpAnalyticsDashboard has CSV export functionality", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("exportAnalyticsCSV");
    expect(src).toContain("Export CSV");
  });
});
