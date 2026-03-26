/**
 * Batch 17 Feature Tests
 * 1. Replied filter URL persistence (?status=replied in query string)
 * 2. PNG export with data legend (collapsible table below sparkline)
 * 3. Test event email autocomplete (pre-populate from first blast reply event)
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const SD_PATH = join(__dirname, "../client/src/pages/SyndicationRoomDetail.tsx");
const IS_PATH = join(__dirname, "../client/src/pages/IntegrationSettings.tsx");

const sd = readFileSync(SD_PATH, "utf-8");
const is = readFileSync(IS_PATH, "utf-8");

// ─── 1. URL filter persistence ────────────────────────────────────────────────
describe("Replied filter URL persistence", () => {
  it("imports useSearch from wouter", () => {
    expect(sd).toContain('import { useLocation, useParams, useSearch } from "wouter"');
  });

  it("reads statusFilter from URL query string", () => {
    expect(sd).toContain('const search = useSearch()');
    expect(sd).toContain('const searchParams = new URLSearchParams(search)');
    expect(sd).toContain('const statusFilter = searchParams.get("status") ?? "all"');
  });

  it("writes status to URL when filter changes", () => {
    expect(sd).toContain('params.set("status", val)');
    expect(sd).toContain('params.delete("status")');
    expect(sd).toContain('navigate(`/syndication/${roomId}?${params.toString()}`, { replace: true })');
  });
});

// ─── 2. PNG export data legend ────────────────────────────────────────────────
describe("PNG export data legend", () => {
  it("renders a collapsible details element for the legend", () => {
    expect(sd).toContain('<details className="mt-2">');
  });

  it("shows a summary with event count", () => {
    expect(sd).toContain('Show data legend ({points.length} events)');
  });

  it("renders a table with Date and Cumulative columns", () => {
    expect(sd).toContain('<th className="text-left py-0.5 pr-4 font-medium text-muted-foreground">Date</th>');
    expect(sd).toContain('<th className="text-right py-0.5 font-medium text-muted-foreground">Cumulative</th>');
  });

  it("maps points to table rows with date and fmtK cumulative", () => {
    expect(sd).toContain('{p.date}');
    expect(sd).toContain('{fmtK(p.cumulative)}');
  });
});

// ─── 3. Test event email autocomplete ─────────────────────────────────────────
describe("Test event email autocomplete", () => {
  it("defines handleOpenTestPanel function", () => {
    expect(is).toContain('const handleOpenTestPanel = () => {');
  });

  it("pre-populates testEmail from first blast reply event", () => {
    expect(is).toContain('blastReplyEvents.data[0].lenderEmail');
    expect(is).toContain('if (firstEmail && !testEmail) setTestEmail(firstEmail)');
  });

  it("test panel button calls handleOpenTestPanel", () => {
    expect(is).toContain('onClick={handleOpenTestPanel}');
  });
});
