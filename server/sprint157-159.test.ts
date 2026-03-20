/**
 * Sprint 157 — Re-send cooldown timer
 *   After clicking Re-send, disable the button for 60 minutes and show a countdown
 *   ("Re-send available in 47 min") to prevent accidental spam within the same session.
 *
 * Sprint 158 — Score trend modal export
 *   Add a "Download CSV" button in the score trend modal footer that exports the visible
 *   (zoomed) chartData rows as a CSV file for offline analysis.
 *
 * Sprint 159 — Policy template last-used timestamp
 *   Record and display a "Last used: Mar 20" label in the HoverCard preview for each
 *   template so admins can see which templates are actively being applied.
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
// ─── Sprint 157 ───────────────────────────────────────────────────────────────
describe("Sprint 157 — Re-send cooldown timer", () => {
  const src = read("client/src/components/DisclosuresTab.tsx");

  it("A1: cooldown state (resendCooldowns) is declared as a Map or Record keyed by disclosureId", () => {
    const win = section(src, "resendCooldown");
    expect(win).toMatch(/resendCooldown/i);
    // Should be a useState with Map or Record / object
    expect(win).toMatch(/useState|useRef/i);
  });

  it("A2: Re-send button is disabled when a cooldown is active for that disclosureId", () => {
    const win = section(src, "resendCooldown", 1200);
    // disabled prop should reference cooldown state
    expect(win).toMatch(/disabled/i);
    expect(win).toMatch(/cooldown/i);
  });

  it("A3: countdown text shows 'available in N min' when cooldown is active", () => {
    const win = section(src, "resendCooldown", 1200);
    expect(win).toMatch(/available in/i);
    expect(win).toMatch(/min/i);
  });

  it("A4: Re-send onClick sets cooldown for 60 minutes (3600000 ms or 60 * 60 * 1000)", () => {
    const win = section(src, "resendCooldown", 1200);
    expect(win).toMatch(/3600000|60\s*\*\s*60\s*\*\s*1000/);
  });

  it("B1: useEffect or useInterval clears expired cooldowns (checks Date.now vs cooldown expiry)", () => {
    const win = section(src, "resendCooldown", 1200);
    expect(win).toMatch(/useEffect|setInterval/i);
    expect(win).toMatch(/Date\.now\(\)/);
  });
});

// ─── Sprint 158 ───────────────────────────────────────────────────────────────
describe("Sprint 158 — Score trend modal export", () => {
  const src = read("client/src/pages/Deals.tsx");

  it("A1: downloadCSV function is defined in ScoreTrendModalContent", () => {
    const win = section(src, "ScoreTrendModalContent", 2000);
    expect(win).toMatch(/downloadCSV|exportCSV|handleDownload/i);
  });

  it("A2: CSV generation uses chartData (the zoomed slice, not allChartData)", () => {
    const win = section(src, "downloadCSV", 1000);
    expect(win).toMatch(/chartData/);
  });

  it("A3: CSV includes date and scorePercent columns", () => {
    const win = section(src, "downloadCSV", 1000);
    expect(win).toMatch(/date/i);
    expect(win).toMatch(/scorePercent|score/i);
  });

  it("B1: Download CSV button is rendered in the modal footer area", () => {
    const win = section(src, "ScoreTrendModalContent", 2000);
    expect(win).toMatch(/Download CSV|download.*csv/i);
  });

  it("B2: CSV download uses a blob URL and anchor click pattern (URL.createObjectURL or data: URI)", () => {
    const win = section(src, "downloadCSV", 1000);
    expect(win).toMatch(/createObjectURL|data:text\/csv|Blob/i);
  });
});

// ─── Sprint 159 ───────────────────────────────────────────────────────────────
describe("Sprint 159 — Policy template last-used timestamp", () => {
  const src = read("client/src/pages/PolicyBuilder.tsx");

  it("A1: templateLastUsed state is declared (Map or Record keyed by template name)", () => {
    const win = section(src, "templateLastUsed");
    expect(win).toMatch(/templateLastUsed/i);
    expect(win).toMatch(/useState|useRef/i);
  });

  it("A2: Load from template handler updates templateLastUsed with Date.now() when a template is applied", () => {
    const win = section(src, "templateLastUsed", 1200);
    expect(win).toMatch(/Date\.now\(\)/);
  });

  it("A3: HoverCard preview renders 'Last used:' label when templateLastUsed has an entry", () => {
    const win = section(src, "templateLastUsed", 1200);
    expect(win).toMatch(/Last used/i);
  });

  it("B1: 'Last used' date is formatted with toLocaleDateString or similar (not raw timestamp)", () => {
    const win = section(src, "templateLastUsed", 1200);
    expect(win).toMatch(/toLocaleDateString|toLocaleString|format/i);
  });

  it("B2: 'Last used: Never' or similar fallback is shown when templateLastUsed has no entry", () => {
    const win = section(src, "templateLastUsed", 1200);
    expect(win).toMatch(/Never|not.*used|no.*record/i);
  });
});
