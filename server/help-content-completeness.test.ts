/**
 * TDD tests for contextual help content completeness.
 * These tests verify that Dashboard, Deals, and Loans help sections
 * cover all major features of each page.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const helpPanelPath = resolve(
  __dirname,
  "../client/src/components/HelpPanel.tsx"
);
const helpPanelContent = readFileSync(helpPanelPath, "utf-8");

// ─── Dashboard ────────────────────────────────────────────────────────────────
describe("Dashboard help content", () => {
  it("covers the LO Workload widget", () => {
    expect(helpPanelContent).toMatch(/LO Workload/i);
  });

  it("covers Pending Submissions card", () => {
    expect(helpPanelContent).toMatch(/Pending Submissions/i);
  });

  it("covers Pending Capital Calls card", () => {
    expect(helpPanelContent).toMatch(/Pending Capital Calls/i);
  });

  it("covers the Portfolio Breakdown donut chart", () => {
    expect(helpPanelContent).toMatch(/Portfolio Breakdown/i);
  });

  it("covers Recent Activity feed", () => {
    expect(helpPanelContent).toMatch(/Recent Activity/i);
  });

  it("has at least 6 dashboard sections", () => {
    // Extract the /dashboard block and count section titles
    const dashboardBlock = helpPanelContent.match(
      /"\/dashboard":\s*\{[\s\S]*?"\/leads":/
    )?.[0] ?? "";
    const sectionCount = (dashboardBlock.match(/title:/g) ?? []).length;
    expect(sectionCount).toBeGreaterThanOrEqual(6);
  });

  it("has at least 4 dashboard tips", () => {
    const dashboardBlock = helpPanelContent.match(
      /"\/dashboard":\s*\{[\s\S]*?"\/leads":/
    )?.[0] ?? "";
    const tipsBlock = dashboardBlock.match(/tips:\s*\[[\s\S]*?\]/)?.[0] ?? "";
    const tipCount = (tipsBlock.match(/"/g) ?? []).length / 2;
    expect(tipCount).toBeGreaterThanOrEqual(4);
  });
});

// ─── Deals ────────────────────────────────────────────────────────────────────
describe("Deals help content", () => {
  it("covers Deal Syndication / Co-Lending", () => {
    const dealsBlock =
      helpPanelContent.match(/"\/deals":\s*\{[\s\S]*?"\/deals\/new":/)?.[0] ??
      "";
    expect(dealsBlock).toMatch(/[Ss]yndication|[Cc]o-[Ll]ending/);
  });

  it("covers Credit Decisioning / scorecard", () => {
    const dealsBlock =
      helpPanelContent.match(/"\/deals":\s*\{[\s\S]*?"\/deals\/new":/)?.[0] ??
      "";
    expect(dealsBlock).toMatch(/[Cc]redit [Dd]ecision|[Ss]corecard/);
  });

  it("covers Doc Template / document generation", () => {
    const dealsBlock =
      helpPanelContent.match(/"\/deals":\s*\{[\s\S]*?"\/deals\/new":/)?.[0] ??
      "";
    expect(dealsBlock).toMatch(/[Dd]oc [Tt]emplate|[Gg]enerate [Dd]oc/);
  });

  it("covers E-Sign from deal", () => {
    const dealsBlock =
      helpPanelContent.match(/"\/deals":\s*\{[\s\S]*?"\/deals\/new":/)?.[0] ??
      "";
    expect(dealsBlock).toMatch(/[Ee]-[Ss]ign|[Ee]lectronic [Ss]ign/);
  });

  it("has at least 6 deals sections", () => {
    const dealsBlock =
      helpPanelContent.match(/"\/deals":\s*\{[\s\S]*?"\/deals\/new":/)?.[0] ??
      "";
    const sectionCount = (dealsBlock.match(/title:/g) ?? []).length;
    expect(sectionCount).toBeGreaterThanOrEqual(6);
  });

  it("has at least 4 deals tips", () => {
    const dealsBlock =
      helpPanelContent.match(/"\/deals":\s*\{[\s\S]*?"\/deals\/new":/)?.[0] ??
      "";
    const tipsBlock = dealsBlock.match(/tips:\s*\[[\s\S]*?\]/)?.[0] ?? "";
    const tipCount = (tipsBlock.match(/"/g) ?? []).length / 2;
    expect(tipCount).toBeGreaterThanOrEqual(4);
  });
});

// ─── Loans ────────────────────────────────────────────────────────────────────
describe("Loans help content", () => {
  it("covers Draw management", () => {
    const loansBlock =
      helpPanelContent.match(/"\/loans":\s*\{[\s\S]*?"\/loans\/delinquent":/)?.[0] ??
      "";
    expect(loansBlock).toMatch(/[Dd]raw/);
  });

  it("covers Payoff Requests", () => {
    const loansBlock =
      helpPanelContent.match(/"\/loans":\s*\{[\s\S]*?"\/loans\/delinquent":/)?.[0] ??
      "";
    expect(loansBlock).toMatch(/[Pp]ayoff/);
  });

  it("covers Tax Forms (1098 / T5)", () => {
    const loansBlock =
      helpPanelContent.match(/"\/loans":\s*\{[\s\S]*?"\/loans\/delinquent":/)?.[0] ??
      "";
    expect(loansBlock).toMatch(/[Tt]ax [Ff]orm|1098|T5/);
  });

  it("covers Copilot AI assistant on loans", () => {
    const loansBlock =
      helpPanelContent.match(/"\/loans":\s*\{[\s\S]*?"\/loans\/delinquent":/)?.[0] ??
      "";
    expect(loansBlock).toMatch(/[Cc]opilot|AI [Aa]ssistant/);
  });

  it("has at least 6 loans sections", () => {
    const loansBlock =
      helpPanelContent.match(/"\/loans":\s*\{[\s\S]*?"\/loans\/delinquent":/)?.[0] ??
      "";
    const sectionCount = (loansBlock.match(/title:/g) ?? []).length;
    expect(sectionCount).toBeGreaterThanOrEqual(6);
  });

  it("has at least 4 loans tips", () => {
    const loansBlock =
      helpPanelContent.match(/"\/loans":\s*\{[\s\S]*?"\/loans\/delinquent":/)?.[0] ??
      "";
    const tipsBlock = loansBlock.match(/tips:\s*\[[\s\S]*?\]/)?.[0] ?? "";
    const tipCount = (tipsBlock.match(/"/g) ?? []).length / 2;
    expect(tipCount).toBeGreaterThanOrEqual(4);
  });
});
