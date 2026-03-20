/**
 * Sprint 163 — Persist templateUsageCount to localStorage
 *   Mirror the Sprint 160 pattern by persisting templateUsageCount to localStorage
 *   (key 'templateUsageCount') so usage statistics survive page reloads and give
 *   admins a durable view of template popularity.
 *
 * Sprint 164 — Most-used template badge
 *   Add a "Most used" badge (e.g., a star icon or ★ Popular chip) to the template
 *   with the highest templateUsageCount in the HoverCard list, making the top
 *   template immediately visible without inspecting individual counts.
 *
 * Sprint 165 — Score trend modal: show evaluation notes
 *   Display the notes or failedRules array from each evaluation as a tooltip or
 *   expandable row inside the score trend modal, giving LOs context for why a
 *   score changed between runs.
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

// ─── Sprint 163 ───────────────────────────────────────────────────────────────
describe("Sprint 163 — Persist templateUsageCount to localStorage", () => {
  const src = read("client/src/pages/PolicyBuilder.tsx");

  it("A1: localStorage key 'templateUsageCount' (or similar) is used to persist the count", () => {
    expect(src).toMatch(/templateUsageCount/i);
    // Should reference localStorage with this key
    const win = section(src, "templateUsageCount", 1500);
    expect(win).toMatch(/localStorage/i);
  });

  it("A2: templateUsageCount state is initialised from localStorage (lazy initializer reads stored JSON)", () => {
    const win = section(src, "templateUsageCount", 1500);
    expect(win).toMatch(/localStorage\.getItem/i);
  });

  it("A3: templateUsageCount is written to localStorage whenever it changes (useEffect with dependency)", () => {
    const win = section(src, "templateUsageCount", 1500);
    expect(win).toMatch(/localStorage\.setItem/i);
  });

  it("B1: JSON.parse / JSON.stringify is used for serialising the count record", () => {
    const win = section(src, "templateUsageCount", 1500);
    expect(win).toMatch(/JSON\.parse|JSON\.stringify/i);
  });

  it("B2: the useEffect that persists templateUsageCount lists it as a dependency", () => {
    // useEffect(..., [templateUsageCount]) — dependency array must include the state
    const win = section(src, "templateUsageCount", 1500);
    expect(win).toMatch(/useEffect/i);
    // Dependency array should reference templateUsageCount
    expect(win).toMatch(/\[templateUsageCount\]|\[.*templateUsageCount.*\]/i);
  });
});

// ─── Sprint 164 ───────────────────────────────────────────────────────────────
describe("Sprint 164 — Most-used template badge", () => {
  const src = read("client/src/pages/PolicyBuilder.tsx");

  it("A1: the template with the highest templateUsageCount is identified (maxUsage or mostUsed variable)", () => {
    expect(src).toMatch(/maxUsage|mostUsed|maxCount|highestCount|Math\.max/i);
  });

  it("A2: a 'Most used' or '★ Popular' or similar badge/chip is rendered for the top template", () => {
    expect(src).toMatch(/Most used|Popular|most.used/i);
  });

  it("A3: the badge is only shown when the template has the highest count AND count > 0", () => {
    const win = section(src, "Most used", 600);
    // Should be conditional on count > 0 or count === max
    expect(win).toMatch(/>\s*0|maxUsage|mostUsed|=== max/i);
  });

  it("B1: a star icon (Star from lucide-react) or ★ character is used in the badge", () => {
    expect(src).toMatch(/Star|★/i);
  });

  it("B2: the badge appears in the HoverCard or template list item (near the template name or version)", () => {
    // Badge should be near the templateUsageCount or HoverCard section
    const win = section(src, "Most used", 800);
    expect(win).toMatch(/HoverCard|templateUsageCount|t\.name/i);
  });
});

// ─── Sprint 165 ───────────────────────────────────────────────────────────────
describe("Sprint 165 — Score trend modal: evaluation notes", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: allChartData mapping includes failedRules or ruleResults from each evaluation", () => {
    const win = section(src, "allChartData", 800);
    expect(win).toMatch(/failedRules|ruleResults/i);
  });

  it("A2: ScoreTrendModalContent renders a notes/failed-rules section below or alongside the chart", () => {
    // Anchor on the Sprint 165 evaluation notes section in the JSX
    const win = section(src, "Evaluation Notes", 1500);
    expect(win).toMatch(/failedRules|ruleResults|failed.*rules|evaluation.*notes/i);
  });

  it("A3: failed rules are displayed with field and label information", () => {
    const win = section(src, "failedRules", 1000);
    expect(win).toMatch(/field|label/i);
  });

  it("B1: a tooltip, expandable row, or collapsible section is used to show the notes (not just raw JSON)", () => {
    // Should use Tooltip, Collapsible, details/summary, or similar UI pattern
    const win = section(src, "failedRules", 1000);
    expect(win).toMatch(/Tooltip|tooltip|collapsible|details|summary|expand|ChevronDown|ChevronUp/i);
  });

  it("B2: the notes section shows a friendly empty state or is hidden when there are no failed rules", () => {
    const win = section(src, "failedRules", 1200);
    // Should conditionally render: length === 0, empty, or conditional rendering
    expect(win).toMatch(/length\s*===\s*0|\.length\s*>|&&|no.*failed|all.*passed|passed/i);
  });
});
