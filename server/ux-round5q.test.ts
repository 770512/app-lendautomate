/**
 * UX Round 5Q — Help Panel UX Improvements
 *
 * UX-66: Keyword highlighting in search results (highlightMatch utility)
 * UX-67: Top Search Queries widget on Help Analytics Dashboard
 * UX-68: VIDEO_COMING_SOON sentinels replaced with real YouTube demo URLs for
 *         /leads, /deals, and /loans pages
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const HELP_PANEL_PATH = path.join(ROOT, "client/src/components/HelpPanel.tsx");
const HELP_ANALYTICS_ROUTER_PATH = path.join(ROOT, "server/routers/helpAnalytics.ts");
const HELP_ANALYTICS_DASHBOARD_PATH = path.join(ROOT, "client/src/pages/HelpAnalyticsDashboard.tsx");

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-66: Keyword Highlighting ─────────────────────────────────────────────

describe("UX-66: Keyword highlighting in search results", () => {
  it("HelpPanel defines a highlightMatch utility function", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function highlightMatch");
  });

  it("highlightMatch accepts text and query parameters", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("highlightMatch(text: string, query: string)");
  });

  it("highlightMatch returns React.ReactNode[] (typed return)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("React.ReactNode[]");
  });

  it("highlightMatch uses case-insensitive regex splitting", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("'gi'");
    expect(src).toContain("text.split(regex)");
  });

  it("highlightMatch wraps matched parts in a <mark> element", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<mark");
    expect(src).toContain("</mark>");
  });

  it("highlightMatch applies yellow highlight classes to <mark>", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("bg-yellow-200");
  });

  it("highlightMatch is applied to section titles in global search results", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("highlightMatch(s.title, search)");
  });

  it("highlightMatch is applied to section content in global search results", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("highlightMatch(s.content, search)");
  });

  it("highlightMatch is applied to current-page accordion section titles when searching", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("highlightMatch(section.title, search)");
  });

  it("highlightMatch is applied to current-page accordion section content when searching", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("highlightMatch(section.content, search)");
  });

  it("highlightMatch escapes special regex characters in query", () => {
    const src = readFile(HELP_PANEL_PATH);
    // The escape pattern for regex special chars
    expect(src).toContain("replace(/[.*+?^${}()|[\\");
  });

  it("HelpPanel imports React to support React.ReactNode type", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toMatch(/import React,/);
  });

  it("highlightMatch returns early with original text when query is empty", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("if (!query.trim()) return [text]");
  });
});

// ─── UX-67: Top Search Queries Widget ────────────────────────────────────────

describe("UX-67: Top Search Queries widget on Help Analytics Dashboard", () => {
  it("helpAnalyticsRouter exports a topSearchQueries procedure", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("topSearchQueries:");
  });

  it("topSearchQueries is an adminProcedure (requires admin role)", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    const idx = src.indexOf("topSearchQueries:");
    const slice = src.slice(idx, idx + 200);
    expect(slice).toContain("adminProcedure");
  });

  it("topSearchQueries accepts days and limit input parameters", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("days: z.number().min(1).max(365).default(30)");
    expect(src).toContain("limit: z.number().min(1).max(50).default(10)");
  });

  it("topSearchQueries queries only 'search' eventType rows", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("eventType} = 'search'");
  });

  it("topSearchQueries filters out null/empty searchQuery values", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("searchQuery} IS NOT NULL");
    expect(src).toContain("searchQuery} != ''");
  });

  it("topSearchQueries groups by searchQuery and orders by count descending", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("groupBy(helpAnalytics.searchQuery)");
    expect(src).toContain("orderBy(desc(count(helpAnalytics.id)))");
  });

  it("topSearchQueries returns queries array with query, searchCount, lastSearchedAt", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("query: r.query");
    expect(src).toContain("searchCount: Number(r.searchCount)");
    expect(src).toContain("lastSearchedAt: r.lastSearchedAt");
  });

  it("topSearchQueries returns totalSearches and days in response", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("totalSearches:");
    expect(src).toContain("days: input.days");
  });

  it("helpAnalyticsRouter imports helpAnalytics table from schema", () => {
    const src = readFile(HELP_ANALYTICS_ROUTER_PATH);
    expect(src).toContain("helpAnalytics } from '../../drizzle/schema'");
  });

  it("HelpAnalyticsDashboard queries topSearchQueries via tRPC", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("trpc.helpAnalytics.topSearchQueries.useQuery");
  });

  it("HelpAnalyticsDashboard has a searchDays state variable for time range selection", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("searchDays");
    expect(src).toContain("setSearchDays");
  });

  it("HelpAnalyticsDashboard renders 'Top Search Queries' heading", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("Top Search Queries");
  });

  it("HelpAnalyticsDashboard has a time range selector (7/30/90 days)", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("Last 7 days");
    expect(src).toContain("Last 30 days");
    expect(src).toContain("Last 90 days");
  });

  it("HelpAnalyticsDashboard renders a progress bar for each search query", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("bg-primary/60 rounded-full");
    expect(src).toContain("width: `${pct}%`");
  });

  it("HelpAnalyticsDashboard shows empty state when no queries are recorded", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("No search queries recorded in the last");
  });

  it("HelpAnalyticsDashboard shows total searches count in footer", () => {
    const src = readFile(HELP_ANALYTICS_DASHBOARD_PATH);
    expect(src).toContain("totalSearches");
    expect(src).toContain("total searches in the last");
  });
});

// ─── UX-68: VIDEO_COMING_SOON Replacement ────────────────────────────────────

describe("UX-68: VIDEO_COMING_SOON sentinels replaced with real YouTube URLs", () => {
  it("/leads top-level video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    // Find the /leads section and check its video
    const leadsIdx = src.indexOf('"/leads"');
    const leadsSection = src.slice(leadsIdx, leadsIdx + 1200);
    expect(leadsSection).toContain("youtube.com/embed/");
    expect(leadsSection).not.toContain("VIDEO_COMING_SOON");
  });

  it("/leads 'Creating a New Lead' section video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("youtube.com/embed/E5K3JqFL93g");
  });

  it("/leads 'Converting a Lead to a Deal' section video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("youtube.com/embed/uqfB4TTqRIE");
  });

  it("/deals top-level video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    const dealsIdx = src.indexOf('"/deals"');
    const dealsSection = src.slice(dealsIdx, dealsIdx + 800);
    expect(dealsSection).toContain("youtube.com/embed/");
    expect(dealsSection).not.toContain("VIDEO_COMING_SOON");
  });

  it("/deals 'Stage Transitions' section video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("youtube.com/embed/otviEx_Dq2w");
  });

  it("/loans top-level video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    const loansIdx = src.indexOf('"/loans"');
    const loansSection = src.slice(loansIdx, loansIdx + 800);
    expect(loansSection).toContain("youtube.com/embed/");
    expect(loansSection).not.toContain("VIDEO_COMING_SOON");
  });

  it("/loans 'Recording a Loan Payment' section video uses a real YouTube embed URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("youtube.com/embed/P0Av2h57O6s");
  });

  it("IS_PLACEHOLDER helper still correctly identifies VIDEO_COMING_SOON URLs", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("IS_PLACEHOLDER");
    expect(src).toContain("VIDEO_COMING_SOON");
  });
});
