/**
 * TDD tests for:
 * 1. Expanded help content for /workflow-builder, /integrations, /tax-forms
 * 2. markChangelogRead called on panel open (badge auto-reset)
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const helpPanelPath = resolve(__dirname, "../client/src/components/HelpPanel.tsx");
const helpContent = readFileSync(helpPanelPath, "utf-8");
const helpContextPath = resolve(__dirname, "../client/src/contexts/HelpContext.tsx");
const helpContextContent = readFileSync(helpContextPath, "utf-8");

function getSectionContent(path: string): string {
  const escaped = path.replace(/\//g, "\\/");
  const regex = new RegExp(`"${escaped}":\\s*\\{([\\s\\S]*?)\\},\\s*(?:"\/|const |};)`, "m");
  const match = helpContent.match(regex);
  return match ? match[1] : "";
}

function countSections(path: string): number {
  const body = getSectionContent(path);
  // Sections use unquoted key: title: "..."
  return (body.match(/\btitle:/g) || []).length;
}

function countTips(path: string): number {
  const body = getSectionContent(path);
  return (body.match(/"[^"]*tip[^"]*":/gi) || []).length + (body.match(/tips:\s*\[/g) || []).length;
}

// ── /workflow-builder ────────────────────────────────────────────────────────
describe("/workflow-builder help content — expanded", () => {
  it("has at least 7 sections", () => {
    expect(countSections("/workflow-builder")).toBeGreaterThanOrEqual(7);
  });

  it("covers execution history / run log", () => {
    const body = getSectionContent("/workflow-builder");
    expect(body.toLowerCase()).toMatch(/execut|run log|history|log/);
  });

  it("covers template library / pre-built templates", () => {
    const body = getSectionContent("/workflow-builder");
    expect(body.toLowerCase()).toMatch(/template|pre-built|library/);
  });

  it("covers error handling / failure notifications", () => {
    const body = getSectionContent("/workflow-builder");
    expect(body.toLowerCase()).toMatch(/error|fail|retry|notif/);
  });

  it("has at least 4 tips", () => {
    const body = getSectionContent("/workflow-builder");
    const tipMatches = (body.match(/"[^"]+",\s*\n/g) || []).length;
    // Count items in the tips array
    const tipsSection = body.match(/tips:\s*\[([\s\S]*?)\]/);
    const tipCount = tipsSection ? (tipsSection[1].match(/"[^"]+"/g) || []).length : 0;
    expect(tipCount).toBeGreaterThanOrEqual(4);
  });
});

// ── /integrations ─────────────────────────────────────────────────────────────
describe("/integrations help content — expanded", () => {
  it("has at least 6 sections", () => {
    expect(countSections("/integrations")).toBeGreaterThanOrEqual(6);
  });

  it("covers masked API key / credential security", () => {
    const body = getSectionContent("/integrations");
    expect(body.toLowerCase()).toMatch(/mask|credential|secur|key/);
  });

  it("covers webhook event log", () => {
    const body = getSectionContent("/integrations");
    expect(body.toLowerCase()).toMatch(/webhook.*log|event.*log|log.*webhook|delivery/);
  });

  it("covers test connection / live status", () => {
    const body = getSectionContent("/integrations");
    expect(body.toLowerCase()).toMatch(/test.*connect|live.*status|status.*badge|active.*badge/);
  });

  it("covers CSV export of webhook events", () => {
    const body = getSectionContent("/integrations");
    expect(body.toLowerCase()).toMatch(/csv|export/);
  });

  it("has at least 4 tips", () => {
    const tipsSection = getSectionContent("/integrations").match(/tips:\s*\[([\s\S]*?)\]/);
    const tipCount = tipsSection ? (tipsSection[1].match(/"[^"]+"/g) || []).length : 0;
    expect(tipCount).toBeGreaterThanOrEqual(4);
  });
});

// ── /tax-forms ────────────────────────────────────────────────────────────────
describe("/tax-forms help content — expanded", () => {
  it("has at least 6 sections", () => {
    expect(countSections("/tax-forms")).toBeGreaterThanOrEqual(6);
  });

  it("covers 1098 / Canadian T5 forms", () => {
    const body = getSectionContent("/tax-forms");
    expect(body.toLowerCase()).toMatch(/1098|t5|canadian/);
  });

  it("covers batch generation", () => {
    const body = getSectionContent("/tax-forms");
    expect(body.toLowerCase()).toMatch(/batch|bulk.*generat|generat.*bulk/);
  });

  it("covers loan detail tax summary widget", () => {
    const body = getSectionContent("/tax-forms");
    expect(body.toLowerCase()).toMatch(/loan.*detail|detail.*loan|loan.*tab|summary.*widget|widget/);
  });

  it("covers year filter / year selector", () => {
    const body = getSectionContent("/tax-forms");
    expect(body.toLowerCase()).toMatch(/year.*filter|filter.*year|year.*select|select.*year/);
  });

  it("has at least 4 tips", () => {
    const tipsSection = getSectionContent("/tax-forms").match(/tips:\s*\[([\s\S]*?)\]/);
    const tipCount = tipsSection ? (tipsSection[1].match(/"[^"]+"/g) || []).length : 0;
    expect(tipCount).toBeGreaterThanOrEqual(4);
  });
});

// ── Badge auto-reset on panel open ───────────────────────────────────────────
describe("HelpPanel badge auto-reset on open", () => {
  it("HelpPanel calls markChangelogRead when panel opens (useEffect on open prop)", () => {
    // The HelpPanel component should have a useEffect that calls markChangelogRead
    // when the `open` prop becomes true
    expect(helpContent).toMatch(/useEffect[\s\S]{0,200}markChangelogRead/);
  });

  it("HelpContext exposes markChangelogRead in its interface", () => {
    expect(helpContextContent).toMatch(/markChangelogRead/);
  });

  it("markChangelogRead sets localStorage key to LATEST_CHANGELOG_VERSION", () => {
    expect(helpContextContent).toMatch(/localStorage\.setItem[\s\S]{0,100}LATEST_CHANGELOG_VERSION/);
  });

  it("markChangelogRead sets unreadCount to 0", () => {
    expect(helpContextContent).toMatch(/setUnreadCount\(0\)/);
  });
});
