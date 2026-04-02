/**
 * ux-round8.test.ts
 *
 * Tests for Round 8 features:
 * - UX-97: data-tour attributes on Dashboard, Leads, Deals, Loans pages
 * - UX-98: Weekly help content gap cron (sendHelpContentGapDigest)
 * - UX-99: Leads page Loom video seed (help_videos table)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";

// ─── UX-97: data-tour attributes ─────────────────────────────────────────────
describe("UX-97: data-tour attributes on key pages", () => {
  const pagesDir = path.resolve(__dirname, "../client/src/pages");

  it("Dashboard.tsx has data-tour='kpi-cards' on the KPI grid", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Dashboard.tsx"), "utf-8");
    expect(content).toContain('data-tour="kpi-cards"');
  });

  it("Dashboard.tsx has data-tour='quick-actions' on the quick actions section", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Dashboard.tsx"), "utf-8");
    expect(content).toContain('data-tour="quick-actions"');
  });

  it("Dashboard.tsx has data-tour='activity-feed' on the activity feed", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Dashboard.tsx"), "utf-8");
    expect(content).toContain('data-tour="activity-feed"');
  });

  it("Dashboard.tsx has data-tour='portfolio-chart' on the portfolio chart", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Dashboard.tsx"), "utf-8");
    expect(content).toContain('data-tour="portfolio-chart"');
  });

  it("Leads.tsx has data-tour='new-lead-btn' on the New Lead button area", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Leads.tsx"), "utf-8");
    expect(content).toContain('data-tour="new-lead-btn"');
  });

  it("Leads.tsx has data-tour='lead-filters' on the filters toolbar", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Leads.tsx"), "utf-8");
    expect(content).toContain('data-tour="lead-filters"');
  });

  it("Deals.tsx has data-tour='deal-pipeline' on the pipeline stage bar", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Deals.tsx"), "utf-8");
    expect(content).toContain('data-tour="deal-pipeline"');
  });

  it("Deals.tsx has data-tour='deal-stats' on the summary stats", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Deals.tsx"), "utf-8");
    expect(content).toContain('data-tour="deal-stats"');
  });

  it("Loans.tsx has data-tour='loan-stats' on the stats grid", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Loans.tsx"), "utf-8");
    expect(content).toContain('data-tour="loan-stats"');
  });

  it("Loans.tsx has data-tour='loan-filters' on the filters card", () => {
    const content = fs.readFileSync(path.join(pagesDir, "Loans.tsx"), "utf-8");
    expect(content).toContain('data-tour="loan-filters"');
  });

  it("useTour.ts references data-tour selectors for dashboard steps", () => {
    const useTourPath = path.resolve(__dirname, "../client/src/hooks/useTour.ts");
    const content = fs.readFileSync(useTourPath, "utf-8");
    expect(content).toContain("data-tour");
  });

  it("useTour.ts defines at least 5 tour configurations", () => {
    const useTourPath = path.resolve(__dirname, "../client/src/hooks/useTour.ts");
    const content = fs.readFileSync(useTourPath, "utf-8");
    // Count tour definitions by looking for "*-tour": key patterns in TOUR_DEFINITIONS
    const tourMatches = content.match(/"[\w-]+-tour":/g) ?? [];
    expect(tourMatches.length).toBeGreaterThanOrEqual(5);
  });
});

// ─── UX-98: Help content gap cron ────────────────────────────────────────────
describe("UX-98: Weekly help content gap cron", () => {
  const cronPath = path.resolve(__dirname, "./help-content-gap-cron.ts");

  it("help-content-gap-cron.ts file exists", () => {
    expect(fs.existsSync(cronPath)).toBe(true);
  });

  it("exports sendHelpContentGapDigest function", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("export async function sendHelpContentGapDigest");
  });

  it("exports startHelpContentGapCron function", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("export function startHelpContentGapCron");
  });

  it("queries helpSearchAnalytics for zero-result queries", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("helpSearchAnalytics");
    expect(content).toContain("resultCount");
  });

  it("limits results to top 5 zero-result queries", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain(".limit(5)");
  });

  it("orders results by search count descending", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("COUNT(*)");
    expect(content).toContain("DESC");
  });

  it("sends email to admin users", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("sendEmail");
    expect(content).toContain("admin.email");
  });

  it("email subject contains LendAutomate branding", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("LendAutomate");
    expect(content).toContain("Help Content Gap");
  });

  it("email HTML includes admin name placeholder", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("adminName");
  });

  it("email HTML includes week date range", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("weekStart");
    expect(content).toContain("weekEnd");
  });

  it("handles case where no zero-result queries exist (skips sending)", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("No zero-result queries");
    expect(content).toContain("skipping digest");
  });

  it("handles case where no admin users exist", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    expect(content).toContain("No admin users found");
  });

  it("cron is scheduled for Monday at 09:00 (different from audit digest at 08:00)", () => {
    const content = fs.readFileSync(cronPath, "utf-8");
    // Cron expression: 0 0 9 * * 1 = Monday at 09:00
    expect(content).toContain('"0 0 9 * * 1"');
  });

  it("is registered in _core/index.ts", () => {
    const indexPath = path.resolve(__dirname, "./_core/index.ts");
    const content = fs.readFileSync(indexPath, "utf-8");
    expect(content).toContain("startHelpContentGapCron");
    expect(content).toContain("help-content-gap-cron");
  });

  it("_core/index.ts calls startHelpContentGapCron()", () => {
    const indexPath = path.resolve(__dirname, "./_core/index.ts");
    const content = fs.readFileSync(indexPath, "utf-8");
    expect(content).toContain("startHelpContentGapCron()");
  });
});

// ─── UX-99: Leads page video seed ────────────────────────────────────────────
describe("UX-99: Leads page Loom video seed", () => {
  const seedPath = path.resolve(__dirname, "../scripts/seed-leads-video.mjs");

  it("seed script file exists", () => {
    expect(fs.existsSync(seedPath)).toBe(true);
  });

  it("seed script targets the /leads route", () => {
    const content = fs.readFileSync(seedPath, "utf-8");
    expect(content).toContain('"/leads"');
  });

  it("seed script inserts at least 2 videos for the Leads page", () => {
    const content = fs.readFileSync(seedPath, "utf-8");
    const routeMatches = content.match(/route:\s*["']\/leads["']/g) ?? [];
    expect(routeMatches.length).toBeGreaterThanOrEqual(2);
  });

  it("seed script uses Loom embed URLs", () => {
    const content = fs.readFileSync(seedPath, "utf-8");
    expect(content).toContain("loom.com/embed");
  });

  it("seed script includes sectionTitle matching HelpPanel sections", () => {
    const content = fs.readFileSync(seedPath, "utf-8");
    expect(content).toContain("Creating a New Lead");
  });

  it("seed script has idempotency check (skip if already exists)", () => {
    const content = fs.readFileSync(seedPath, "utf-8");
    expect(content).toContain("already exists");
    expect(content).toContain("skipping");
  });

  it("seed script includes instructions for replacing placeholder URLs", () => {
    const content = fs.readFileSync(seedPath, "utf-8");
    expect(content).toContain("placeholder");
    expect(content).toContain("/admin/help-videos");
  });

  it("helpVideos router has list procedure that filters by route", () => {
    const routerPath = path.resolve(__dirname, "./routers/helpVideos.ts");
    const content = fs.readFileSync(routerPath, "utf-8");
    expect(content).toContain("list");
    expect(content).toContain("route");
  });

  it("helpVideos router has create procedure for admins", () => {
    const routerPath = path.resolve(__dirname, "./routers/helpVideos.ts");
    const content = fs.readFileSync(routerPath, "utf-8");
    expect(content).toContain("create");
    expect(content).toContain("embedUrl");
  });

  it("helpVideos router has update procedure for admins", () => {
    const routerPath = path.resolve(__dirname, "./routers/helpVideos.ts");
    const content = fs.readFileSync(routerPath, "utf-8");
    expect(content).toContain("update");
  });

  it("helpVideos router has delete procedure for admins", () => {
    const routerPath = path.resolve(__dirname, "./routers/helpVideos.ts");
    const content = fs.readFileSync(routerPath, "utf-8");
    expect(content).toContain("delete");
  });

  it("AdminHelpVideos page exists", () => {
    const pagePath = path.resolve(__dirname, "../client/src/pages/AdminHelpVideos.tsx");
    expect(fs.existsSync(pagePath)).toBe(true);
  });

  it("AdminHelpVideos page uses sonner toast (not use-toast hook)", () => {
    const pagePath = path.resolve(__dirname, "../client/src/pages/AdminHelpVideos.tsx");
    const content = fs.readFileSync(pagePath, "utf-8");
    expect(content).not.toContain("use-toast");
    expect(content).toContain("sonner");
  });

  it("AdminHelpAnalytics page exists", () => {
    const pagePath = path.resolve(__dirname, "../client/src/pages/AdminHelpAnalytics.tsx");
    expect(fs.existsSync(pagePath)).toBe(true);
  });

  it("DashboardLayout includes Help Videos admin nav item", () => {
    const layoutPath = path.resolve(__dirname, "../client/src/components/DashboardLayout.tsx");
    const content = fs.readFileSync(layoutPath, "utf-8");
    expect(content).toContain("admin/help-videos");
  });

  it("DashboardLayout includes Help Analytics admin nav item", () => {
    const layoutPath = path.resolve(__dirname, "../client/src/components/DashboardLayout.tsx");
    const content = fs.readFileSync(layoutPath, "utf-8");
    expect(content).toContain("admin/help-analytics");
  });

  it("App.tsx has route for /admin/help-videos", () => {
    const appPath = path.resolve(__dirname, "../client/src/App.tsx");
    const content = fs.readFileSync(appPath, "utf-8");
    expect(content).toContain("/admin/help-videos");
  });

  it("App.tsx has route for /admin/help-analytics", () => {
    const appPath = path.resolve(__dirname, "../client/src/App.tsx");
    const content = fs.readFileSync(appPath, "utf-8");
    expect(content).toContain("/admin/help-analytics");
  });
});
