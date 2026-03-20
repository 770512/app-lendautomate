/**
 * Sprint 160 — Cooldown persistence across page reloads
 *   Persist resendCooldowns to localStorage so the 60-minute block survives a
 *   browser refresh, preventing LOs from bypassing the cap by reloading the page.
 *
 * Sprint 161 — CSV filename with deal context
 *   Prefix the downloaded CSV filename with the deal's loan number
 *   (e.g., LN-2024-0042-score-trend.csv) so exported files are immediately
 *   identifiable in a downloads folder.
 *
 * Sprint 162 — Template usage count
 *   Track how many times each template has been loaded (add useCount alongside
 *   templateLastUsed) and display it as a "(used 3×)" label in the HoverCard,
 *   helping admins identify the most popular templates.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// ─── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, radius = 800): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + radius);
}
function read(rel: string): string {
  try {
    return fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");
  } catch {
    return "";
  }
}

// ─── Sprint 160 ───────────────────────────────────────────────────────────────
describe("Sprint 160 — Cooldown persistence across page reloads", () => {
  const src = read("client/src/components/DisclosuresTab.tsx");

  it("A1: localStorage key is used to persist resendCooldowns (e.g. 'resendCooldowns' or similar)", () => {
    expect(src).toMatch(/localStorage/i);
    expect(src).toMatch(/resendCooldown/i);
  });

  it("A2: resendCooldowns state is initialised from localStorage (lazy initializer or useEffect read)", () => {
    // The useState initializer or a useEffect should read from localStorage
    const win = section(src, "resendCooldown", 1500);
    expect(win).toMatch(/localStorage\.getItem|localStorage\.get/i);
  });

  it("A3: resendCooldowns is written to localStorage whenever it changes (useEffect or direct set)", () => {
    const win = section(src, "resendCooldown", 1500);
    expect(win).toMatch(/localStorage\.setItem|localStorage\.set/i);
  });

  it("A4: expired entries are pruned from localStorage on load (entries with expiry < Date.now() are dropped)", () => {
    // On initialisation, stale entries should not be loaded
    const win = section(src, "localStorage", 1500);
    expect(win).toMatch(/Date\.now\(\)/);
    // Pruning: filter or delete entries where expiry < now
    expect(win).toMatch(/filter|delete|prune|expired|< now|<= now|< Date\.now/i);
  });

  it("B1: cooldown expiry is stored as a numeric timestamp in localStorage (JSON.parse / JSON.stringify)", () => {
    const win = section(src, "localStorage", 1500);
    expect(win).toMatch(/JSON\.parse|JSON\.stringify/i);
  });
});

// ─── Sprint 161 ───────────────────────────────────────────────────────────────
describe("Sprint 161 — CSV filename with deal loan number", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: downloadCSV filename includes the deal's loanNumber (not just a static 'score-trend.csv')", () => {
    const win = section(src, "downloadCSV", 1200);
    // Should reference loanNumber in the filename construction
    expect(win).toMatch(/loanNumber/i);
  });

  it("A2: filename is constructed dynamically using the loanNumber prop or variable", () => {
    // Anchor on the score-trend download section (not the generic exportToCsv)
    const win = section(src, "score-trend.csv", 400);
    // The a.download assignment should include a variable (not just a string literal)
    expect(win).toMatch(/loanNumber|\$\{/i);
  });

  it("A3: ScoreTrendModalContent receives loanNumber as a prop", () => {
    // The component signature should accept loanNumber
    const win = section(src, "function ScoreTrendModalContent", 400);
    expect(win).toMatch(/loanNumber/i);
  });

  it("B1: the generated filename follows the pattern '<loanNumber>-score-trend.csv' or similar", () => {
    const win = section(src, "score-trend.csv", 400);
    expect(win).toMatch(/score.?trend.*\.csv|\.csv/i);
    // Should include loanNumber variable in the string
    expect(win).toMatch(/loanNumber/i);
  });

  it("B2: ScoreTrendModalContent is called with loanNumber at the call site in the JSX", () => {
    // Look for the JSX call site where ScoreTrendModalContent is rendered with props
    const win = section(src, "scoreTrendDeal.loanNumber", 400);
    // The JSX usage of ScoreTrendModalContent should pass loanNumber
    expect(win).toMatch(/loanNumber\s*=\s*\{/i);
  });
});

// ─── Sprint 162 ───────────────────────────────────────────────────────────────
describe("Sprint 162 — Template usage count", () => {
  const src = read("client/src/pages/PolicyBuilder.tsx");

  it("A1: templateUsageCount state is declared (Record or Map keyed by template name)", () => {
    expect(src).toMatch(/templateUsageCount|usageCount|useCount/i);
    const win = section(src, "templateUsageCount", 600);
    expect(win).toMatch(/useState/i);
  });

  it("A2: loadFromTemplate increments the usage count for the loaded template", () => {
    // Anchor on the Sprint 162 increment comment inside loadFromTemplate
    const win = section(src, "Sprint 162: increment usage count", 400);
    expect(win).toMatch(/templateUsageCount|usageCount|useCount/i);
    // Should increment: prev[name] + 1 or (prev[name] ?? 0) + 1
    expect(win).toMatch(/\+\s*1|\+\+/i);
  });

  it("A3: HoverCard preview renders '(used N×)' or '(used N times)' label", () => {
    const win = section(src, "templateUsageCount", 1200);
    expect(win).toMatch(/used.*×|used.*times|×/i);
  });

  it("B1: usage count label is only shown when count > 0 (no '(used 0×)' displayed)", () => {
    const win = section(src, "templateUsageCount", 1200);
    // Should have a conditional: count > 0 or count && ...
    expect(win).toMatch(/>\s*0|&&\s*\(|count\s*&&/i);
  });

  it("B2: usage count is displayed alongside the 'Last used:' label in the HoverCard", () => {
    // Anchor on the Sprint 162 used-N× JSX comment in the HoverCard
    const win = section(src, "Sprint 162: (used N×)", 400);
    expect(win).toMatch(/used.*×|usageCount|useCount/i);
  });
});
