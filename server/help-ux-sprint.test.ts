/**
 * TDD tests for the UX sprint:
 * 1. Keyboard shortcut cheat sheet popover (ShortcutCheatSheet component)
 * 2. Funds help entry — expanded with NAV calculation, fund performance, investor statements
 * 3. Investors help entry — expanded with investor statements, capital call tracking, accreditation alerts
 * 4. Copy-link button on each help section (HelpPanel)
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const helpPanelPath = resolve(__dirname, "../client/src/components/HelpPanel.tsx");
const helpContent = readFileSync(helpPanelPath, "utf-8");

const appLayoutPath = resolve(__dirname, "../client/src/components/AppLayout.tsx");
const appLayoutContent = readFileSync(appLayoutPath, "utf-8");

// ── Helper: extract body of a HELP_CONTENT entry ─────────────────────────────
function getSectionContent(path: string): string {
  const escaped = path.replace(/\//g, "\\/");
  const regex = new RegExp(`"${escaped}":\\s*\\{([\\s\\S]*?)\\},\\s*(?:"\/|const |};)`, "m");
  const match = helpContent.match(regex);
  if (match) return match[1];
  const regex2 = new RegExp(`"${escaped}":\\s*\\{([\\s\\S]*?)\\}\\s*\\n\\};`, "m");
  const match2 = helpContent.match(regex2);
  return match2 ? match2[1] : "";
}

function countSections(path: string): number {
  const body = getSectionContent(path);
  return (body.match(/\btitle:/g) || []).length;
}

function countTips(path: string): number {
  const body = getSectionContent(path);
  const tipsSection = body.match(/tips:\s*\[([\s\S]*?)\]/);
  if (!tipsSection) return 0;
  return (tipsSection[1].match(/"[^"]+"/g) || []).length;
}

// ── 1. Keyboard Shortcut Cheat Sheet ─────────────────────────────────────────
describe("Keyboard Shortcut Cheat Sheet", () => {
  it("ShortcutCheatSheet component file exists", () => {
    const componentPath = resolve(__dirname, "../client/src/components/ShortcutCheatSheet.tsx");
    expect(existsSync(componentPath)).toBe(true);
  });

  it("ShortcutCheatSheet is imported in AppLayout", () => {
    expect(appLayoutContent).toMatch(/ShortcutCheatSheet/);
  });

  it("AppLayout renders ShortcutCheatSheet component", () => {
    expect(appLayoutContent).toMatch(/<ShortcutCheatSheet/);
  });

  it("ShortcutCheatSheet lists the ? shortcut for Help", () => {
    const componentPath = resolve(__dirname, "../client/src/components/ShortcutCheatSheet.tsx");
    const content = readFileSync(componentPath, "utf-8");
    expect(content.toLowerCase()).toMatch(/\?.*help|help.*\?/);
  });

  it("ShortcutCheatSheet lists N shortcut for New Lead", () => {
    const componentPath = resolve(__dirname, "../client/src/components/ShortcutCheatSheet.tsx");
    const content = readFileSync(componentPath, "utf-8");
    expect(content.toLowerCase()).toMatch(/new lead|lead/);
  });

  it("ShortcutCheatSheet lists D shortcut for New Deal", () => {
    const componentPath = resolve(__dirname, "../client/src/components/ShortcutCheatSheet.tsx");
    const content = readFileSync(componentPath, "utf-8");
    expect(content.toLowerCase()).toMatch(/new deal|deal/);
  });

  it("AppLayout registers N and D keyboard shortcuts", () => {
    // Should handle 'n' for New Lead and 'd' for New Deal
    expect(appLayoutContent).toMatch(/key.*['"](n|N)['"]|['"](n|N)['"].*key/);
    expect(appLayoutContent).toMatch(/key.*['"](d|D)['"]|['"](d|D)['"].*key/);
  });

  it("ShortcutCheatSheet is triggered by a keyboard icon or shortcut hint in the UI", () => {
    // The cheat sheet should be accessible — either via a Keyboard icon or a visible hint
    const componentPath = resolve(__dirname, "../client/src/components/ShortcutCheatSheet.tsx");
    const content = readFileSync(componentPath, "utf-8");
    expect(content).toMatch(/Keyboard|keyboard|shortcut|Shortcut|⌘|Ctrl/i);
  });
});

// ── 2. Funds help entry — expanded ───────────────────────────────────────────
describe("/funds help content — expanded", () => {
  it("has at least 7 sections", () => {
    expect(countSections("/funds")).toBeGreaterThanOrEqual(7);
  });

  it("covers NAV (Net Asset Value) calculation", () => {
    const body = getSectionContent("/funds");
    expect(body.toLowerCase()).toMatch(/nav|net asset value/);
  });

  it("covers fund performance metrics (IRR, MOIC, or yield)", () => {
    const body = getSectionContent("/funds");
    expect(body.toLowerCase()).toMatch(/irr|moic|yield|performance|return/);
  });

  it("covers investor statement generation", () => {
    const body = getSectionContent("/funds");
    expect(body.toLowerCase()).toMatch(/statement|investor.*report|report.*investor|quarterly/);
  });

  it("covers capital call tracking / status", () => {
    const body = getSectionContent("/funds");
    expect(body.toLowerCase()).toMatch(/capital call|call.*status|funded.*status|pending.*funded/);
  });

  it("has at least 4 tips", () => {
    expect(countTips("/funds")).toBeGreaterThanOrEqual(4);
  });
});

// ── 3. Investors help entry — expanded ───────────────────────────────────────
describe("/investors help content — expanded", () => {
  it("has at least 7 sections", () => {
    expect(countSections("/investors")).toBeGreaterThanOrEqual(7);
  });

  it("covers investor statement generation / download", () => {
    const body = getSectionContent("/investors");
    expect(body.toLowerCase()).toMatch(/statement|generate.*statement|download.*statement|statement.*pdf/);
  });

  it("covers capital call history per investor", () => {
    const body = getSectionContent("/investors");
    expect(body.toLowerCase()).toMatch(/capital call|call.*history|history.*call/);
  });

  it("covers accreditation expiry alerts", () => {
    const body = getSectionContent("/investors");
    expect(body.toLowerCase()).toMatch(/accreditation|expir|alert|remind/);
  });

  it("covers investor portal access / login link", () => {
    const body = getSectionContent("/investors");
    expect(body.toLowerCase()).toMatch(/portal.*access|investor.*portal|portal.*login|magic.*link|login.*link/);
  });

  it("has at least 4 tips", () => {
    expect(countTips("/investors")).toBeGreaterThanOrEqual(4);
  });
});

// ── 4. Copy-link button on help sections ─────────────────────────────────────
describe("Copy-link button on help sections", () => {
  it("HelpPanel imports a clipboard or copy icon (Link, Copy, or Clipboard)", () => {
    expect(helpContent).toMatch(/Link2|LinkIcon|Copy|Clipboard|clipboard/);
  });

  it("HelpPanel has a copy-link click handler that writes to clipboard", () => {
    expect(helpContent).toMatch(/navigator\.clipboard|writeText|copy.*link|copyLink|handleCopy/);
  });

  it("HelpPanel shows a toast or visual feedback after copy", () => {
    // Should use toast() or similar to confirm the link was copied
    expect(helpContent).toMatch(/toast\(|copied|Link copied/i);
  });

  it("Copy button is rendered inside each AccordionItem (section-level)", () => {
    // The copy button should be co-located with AccordionTrigger or AccordionItem
    expect(helpContent).toMatch(/copy.*section|section.*copy|AccordionTrigger[\s\S]{0,300}copy|copy[\s\S]{0,300}AccordionTrigger/i);
  });

  it("Copy link includes the section title as a URL hash or query param", () => {
    // The deep link should encode the section so it can be shared and opened
    expect(helpContent).toMatch(/section=|#section|encodeURIComponent|section.*title|title.*section/i);
  });
});
