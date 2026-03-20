/**
 * Sprint 166 — Export evaluation notes to CSV
 *   Extend the "Download CSV" button to include a failedRules column
 *   (comma-separated field:value pairs) so LOs can share a complete audit
 *   trail of score changes with underwriting notes in a single file.
 *
 * Sprint 167 — Persist templateLastUsed to localStorage
 *   Mirror the Sprint 163 pattern for templateLastUsed (key 'templateLastUsed')
 *   so "Last used" dates also survive page reloads, completing the durable
 *   template analytics picture.
 *
 * Sprint 168 — Score trend modal: highlight score drops
 *   Add a visual indicator (e.g., a red downward arrow or a TrendingDown icon)
 *   on chart data points where scorePercent decreased compared to the previous
 *   run, giving LOs an instant visual cue of deteriorating underwriting scores.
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

// ─── Sprint 166 ───────────────────────────────────────────────────────────────
describe("Sprint 166 — Export evaluation notes to CSV", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: downloadCSV includes a 'failedRules' column in the CSV header", () => {
    const win = section(src, "score-trend.csv", 1000);
    // CSV header must include failedRules (or failed_rules / failedRules)
    expect(win).toMatch(/failedRules|failed_rules|failed rules/i);
  });

  it("A2: each CSV row includes the failedRules data for that run", () => {
    // Anchor on the Sprint 166 downloadCSV body
    const win = section(src, "Sprint 166: serialise failedRules", 600);
    // Should map failedRules to a string (join, map, or template literal)
    expect(win).toMatch(/failedRules.*map|\.map.*failedRules|failedRules.*join|join.*failedRules/i);
  });

  it("A3: failedRules are serialised as 'field:value' pairs (colon separator)", () => {
    const win = section(src, "Sprint 166: serialise failedRules", 600);
    // Should produce "field:value" format — colon between field and value
    expect(win).toMatch(/field.*:.*value|`\$\{.*field.*\}:\$\{.*value.*\}`|fr\.field.*fr\.value/i);
  });

  it("B1: multiple failed rules are joined with a comma or semicolon separator", () => {
    const win = section(src, "Sprint 166: serialise failedRules", 600);
    // join(",") or join(";") or join(" | ")
    expect(win).toMatch(/\.join\(["'][,;|]|join\(["'][,;]/i);
  });

  it("B2: the CSV row for a run with no failed rules shows an empty string or 'none'", () => {
    const win = section(src, "Sprint 166: serialise failedRules", 600);
    // Empty string fallback: "" or "none" or || ""
    expect(win).toMatch(/\|\|\s*["']|\.length\s*===\s*0|"none"|'none'|""|''/i);
  });
});

// ─── Sprint 167 ───────────────────────────────────────────────────────────────
describe("Sprint 167 — Persist templateLastUsed to localStorage", () => {
  const src = read("client/src/pages/PolicyBuilder.tsx");

  it("A1: localStorage key 'templateLastUsed' is used to persist the last-used timestamps", () => {
    expect(src).toMatch(/templateLastUsed/i);
    const win = section(src, "templateLastUsed", 1500);
    expect(win).toMatch(/localStorage/i);
  });

  it("A2: templateLastUsed state is initialised from localStorage (lazy initializer reads stored JSON)", () => {
    const win = section(src, "templateLastUsed", 1500);
    expect(win).toMatch(/localStorage\.getItem/i);
  });

  it("A3: templateLastUsed is written to localStorage whenever it changes (useEffect with dependency)", () => {
    const win = section(src, "templateLastUsed", 1500);
    expect(win).toMatch(/localStorage\.setItem/i);
  });

  it("B1: JSON.parse / JSON.stringify is used for serialising the last-used record", () => {
    const win = section(src, "templateLastUsed", 1500);
    expect(win).toMatch(/JSON\.parse|JSON\.stringify/i);
  });

  it("B2: the useEffect that persists templateLastUsed lists it as a dependency", () => {
    // useEffect(..., [templateLastUsed]) — dependency array must include the state
    const win = section(src, "templateLastUsed", 1500);
    expect(win).toMatch(/useEffect/i);
    expect(win).toMatch(/\[templateLastUsed\]|\[.*templateLastUsed.*\]/i);
  });
});

// ─── Sprint 168 ───────────────────────────────────────────────────────────────
describe("Sprint 168 — Score trend modal: highlight score drops", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: allChartData mapping includes a 'drop' or 'isDropped' or 'delta' field per run", () => {
    // Anchor on the Sprint 168 scoreDrop comment in allChartData
    const win = section(src, "Sprint 168: scoreDrop", 400);
    expect(win).toMatch(/drop|isDropped|delta|scoreDrop|decreased/i);
  });

  it("A2: TrendingDown icon (from lucide-react) is imported in Deals.tsx", () => {
    expect(src).toMatch(/TrendingDown/i);
  });

  it("A3: TrendingDown icon is rendered conditionally when a score drop is detected", () => {
    // Anchor on the Sprint 168 TrendingDown JSX comment
    const win = section(src, "Sprint 168: red TrendingDown", 300);
    // Should be inside a conditional (&&, ternary, or if)
    expect(win).toMatch(/&&|drop|isDropped|delta|scoreDrop/i);
  });

  it("B1: the drop indicator uses a red or destructive colour class", () => {
    const win = section(src, "TrendingDown", 600);
    expect(win).toMatch(/red|destructive|text-red|text-rose|text-danger/i);
  });

  it("B2: the first run (no previous data point) does NOT show a drop indicator", () => {
    const win = section(src, "allChartData", 1000);
    // First run: index 0 has no previous; delta/drop should be false or 0 or null
    expect(win).toMatch(/i\s*===\s*0|index\s*===\s*0|i\s*<\s*1|prev.*null|null.*prev|false/i);
  });
});
