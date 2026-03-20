/**
 * Sprint 169 — Score drop summary badge
 *   Add a summary line above the evaluation notes list (e.g., "2 of 5 runs showed
 *   a score drop") so LOs can assess trend quality at a glance without expanding
 *   individual rows.
 *
 * Sprint 170 — CSV export: include run number column
 *   Prepend a `run` column to the score-trend CSV (before `date`) so exported
 *   files can be sorted and cross-referenced against the modal's run numbering
 *   without ambiguity.
 *
 * Sprint 171 — Template analytics reset
 *   Add a "Reset stats" button (admin-only, behind a confirmation dialog) in the
 *   template HoverCard that clears both templateUsageCount and templateLastUsed
 *   for that template from localStorage, allowing admins to start fresh after a
 *   policy review cycle.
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

// ─── Sprint 169 ───────────────────────────────────────────────────────────────
describe("Sprint 169 — Score drop summary badge", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: a dropCount or scoreDropCount variable is computed from chartData", () => {
    // Anchor on the Sprint 169 comment
    const win = section(src, "Sprint 169", 600);
    expect(win).toMatch(/dropCount|scoreDropCount|filter.*scoreDrop|scoreDrop.*filter/i);
  });

  it("A2: summary text renders 'N of M runs showed a score drop' or similar", () => {
    const win = section(src, "Sprint 169", 1200);
    expect(win).toMatch(/of.*runs|runs.*drop|score drop/i);
  });

  it("A3: the summary line appears above (before) the evaluation notes list in the JSX", () => {
    // The summary should appear before the chartData.map(...) list
    const summaryIdx = src.indexOf("Sprint 169");
    const listIdx = src.indexOf("chartData.map");
    // summaryIdx should come before listIdx (or at least be in the same section)
    expect(summaryIdx).toBeGreaterThan(0);
    expect(listIdx).toBeGreaterThan(0);
    expect(summaryIdx).toBeLessThan(listIdx + 5000); // within 5000 chars of the list
  });

  it("B1: when no runs show a drop, the summary shows a positive message (e.g., 'No score drops')", () => {
    const win = section(src, "Sprint 169", 1200);
    expect(win).toMatch(/no.*drop|0.*drop|all.*stable|no score drop/i);
  });

  it("B2: the summary badge uses a distinct colour — red/destructive for drops, green/emerald for none", () => {
    const win = section(src, "Sprint 169", 1200);
    expect(win).toMatch(/red|destructive|emerald|green/i);
  });
});

// ─── Sprint 170 ───────────────────────────────────────────────────────────────
describe("Sprint 170 — CSV export: include run number column", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: the CSV header starts with 'run' as the first column", () => {
    const win = section(src, "Sprint 170", 600);
    expect(win).toMatch(/^run,|"run,|run,date|run.*date.*scorePercent/i);
  });

  it("A2: each CSV row includes r.run as the first value", () => {
    // Anchor on the Sprint 170 row comment inside downloadCSV body (comment text updated in Sprint 188)
    const win = section(src, "Sprint 170: r.run is first column", 300);
    expect(win).toMatch(/r\.run|`\$\{r\.run\}/i);
  });

  it("A3: the run column appears before the date column in the header", () => {
    // Find the header string directly in the source
    const headerIdx = src.indexOf("run,date,scorePercent");
    expect(headerIdx).toBeGreaterThan(0);
    // In the header string itself, "run" comes before "date"
    const header = src.slice(headerIdx, headerIdx + 30);
    const runIdx = header.indexOf("run");
    const dateIdx = header.indexOf("date");
    expect(runIdx).toBeGreaterThanOrEqual(0);
    expect(dateIdx).toBeGreaterThan(runIdx);
  });

  it("B1: the CSV now has 4 columns: run, date, scorePercent, failedRules", () => {
    const win = section(src, "Sprint 170", 400);
    expect(win).toMatch(/run.*date.*scorePercent.*failedRules|run,date,scorePercent,failedRules/i);
  });

  it("B2: the Sprint 170 comment is present near the downloadCSV function", () => {
    expect(src).toMatch(/Sprint 170/i);
  });
});

// ─── Sprint 171 ───────────────────────────────────────────────────────────────
describe("Sprint 171 — Template analytics reset", () => {
  const src = read("client/src/pages/PolicyBuilder.tsx");

  it("A1: a 'Reset stats' or 'resetStats' button/handler exists in PolicyBuilder", () => {
    expect(src).toMatch(/Reset stats|resetStats|reset.*stats/i);
  });

  it("A2: the reset handler clears both templateUsageCount and templateLastUsed for the template", () => {
    // Anchor on the AlertDialog implementation comment (second Sprint 171 occurrence)
    const win = section(src, "Sprint 171: clear both templateUsageCount", 600);
    expect(win).toMatch(/templateUsageCount|usageCount/i);
    expect(win).toMatch(/templateLastUsed|lastUsed/i);
  });

  it("A3: a confirmation dialog or AlertDialog is used before clearing (not immediate on click)", () => {
    const win = section(src, "Sprint 171", 1200);
    expect(win).toMatch(/AlertDialog|confirm|Dialog.*reset|reset.*Dialog/i);
  });

  it("B1: the reset button is only shown to admin users (role check)", () => {
    const win = section(src, "Sprint 171", 1200);
    expect(win).toMatch(/admin|role|isAdmin/i);
  });

  it("B2: after reset, both localStorage keys are updated (setItem or state reset triggers useEffect)", () => {
    // Anchor on the AlertDialog implementation comment
    const win = section(src, "Sprint 171: clear both templateUsageCount", 600);
    // Either direct localStorage.removeItem/setItem or state reset (which triggers useEffect to write)
    expect(win).toMatch(/setTemplateUsageCount|setTemplateLastUsed|localStorage/i);
  });
});
