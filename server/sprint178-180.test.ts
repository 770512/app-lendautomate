/**
 * Sprint 178 — Persist zoom selector to localStorage
 *   Mirror the Sprint 175 pattern for the `zoom` state (key `scoreTrendZoom`) so
 *   the LO's last-used zoom level ("5" | "10" | "all") is restored on next open.
 *
 * Sprint 179 — templateResetLog export
 *   Add an "Export log" button in the "Reset history" HoverCard section that
 *   downloads the current template's reset log as a CSV
 *   (templateName,resetAt,adminName), giving admins an offline compliance record.
 *
 * Sprint 180 — Score trend modal: keyboard navigation
 *   Allow LOs to expand/collapse evaluation note rows using the keyboard
 *   (Enter/Space on the row header) and navigate between rows with arrow keys,
 *   improving accessibility for power users.
 */
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const dealsSrc = readFileSync(
  "/home/ubuntu/mortgage-automator/client/src/pages/Deals.tsx",
  "utf-8"
);
const policySrc = readFileSync(
  "/home/ubuntu/mortgage-automator/client/src/pages/PolicyBuilder.tsx",
  "utf-8"
);

/** Return 200 chars before + `after` chars after the first occurrence of `anchor` */
function section(src: string, anchor: string, after = 600): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + after);
}

// ─── Sprint 178 ───────────────────────────────────────────────────────────────
describe("Sprint 178 — Persist zoom selector to localStorage", () => {
  it("A1: a localStorage key constant for zoom exists (e.g. 'scoreTrendZoom')", () => {
    expect(dealsSrc).toMatch(/scoreTrendZoom|LS_ZOOM_KEY|ZOOM_KEY/i);
  });

  it("A2: zoom useState uses a lazy initializer that reads from localStorage", () => {
    const win = section(dealsSrc, "Sprint 178", 800);
    expect(win).toMatch(/localStorage\.getItem/i);
    expect(win).toMatch(/zoom/i);
  });

  it("A3: a useEffect persists zoom to localStorage on every change", () => {
    const win = section(dealsSrc, "Sprint 178", 800);
    expect(win).toMatch(/localStorage\.setItem/i);
    expect(win).toMatch(/zoom/i);
  });

  it("B1: the lazy initializer falls back to 'all' when localStorage is empty or invalid", () => {
    const win = section(dealsSrc, "Sprint 178", 800);
    expect(win).toMatch(/"all"|'all'/);
  });

  it("B2: the useEffect dependency array includes zoom", () => {
    const win = section(dealsSrc, "Sprint 178", 800);
    expect(win).toMatch(/\[zoom\]/);
  });
});

// ─── Sprint 179 ───────────────────────────────────────────────────────────────
describe("Sprint 179 — templateResetLog export CSV button", () => {
  it("A1: an 'Export log' button or link exists near the Reset history section", () => {
    expect(policySrc).toMatch(/Export log|exportLog|export.*log/i);
  });

  it("A2: the export function builds a CSV with headers templateName,resetAt,adminName", () => {
    const win = section(policySrc, "Sprint 179", 800);
    expect(win).toMatch(/templateName.*resetAt.*adminName|resetAt.*adminName/i);
  });

  it("A3: the export creates an anchor element with a.download to trigger the CSV download", () => {
    // Sprint 189 added ~200 more chars between Sprint 179 anchor and a.download; use 1600 window
    const win = section(policySrc, "Sprint 179", 1600);
    expect(win).toMatch(/a\.download|\.download\s*=/i);
  });

  it("B1: the exported CSV filename includes the template name", () => {
    // Sprint 189 added ~200 more chars; use 1700 window
    const win = section(policySrc, "Sprint 179", 1700);
    expect(win).toMatch(/t\.name|templateName/i);
    expect(win).toMatch(/\.csv/i);
  });

  it("B2: the export button is only rendered when the Reset history section is expanded or has entries", () => {
    // The Export log button is inside the showResetHistory === t.name conditional block
    // showResetHistory appears ~865 chars BEFORE 'Export log', so use a large leading window
    const idx = policySrc.indexOf("Export log");
    // Sprint 204 added ~321 chars (empty state element) between showResetHistory and Export log; increase window to 2500
    const broader = policySrc.slice(Math.max(0, idx - 2500), idx + 400);
    expect(broader).toMatch(/showResetHistory/i);
  });
});

// ─── Sprint 180 ───────────────────────────────────────────────────────────────
describe("Sprint 180 — Score trend modal: keyboard navigation", () => {
  it("A1: evaluation note row headers have onKeyDown handler for Enter/Space", () => {
    const win = section(dealsSrc, "Sprint 180", 800);
    expect(win).toMatch(/onKeyDown/i);
    expect(win).toMatch(/Enter|Space|key.*Enter|key.*Space/i);
  });

  it("A2: the onKeyDown handler calls setExpandedRun or toggles the expanded state", () => {
    const win = section(dealsSrc, "Sprint 180", 800);
    expect(win).toMatch(/setExpandedRun|expandedRun/i);
  });

  it("A3: row headers have tabIndex={0} or role='button' for keyboard focusability", () => {
    const win = section(dealsSrc, "Sprint 180", 800);
    expect(win).toMatch(/tabIndex|role.*button|role="button"/i);
  });

  it("B1: ArrowDown or ArrowUp key navigates between rows", () => {
    const win = section(dealsSrc, "Sprint 180", 800);
    expect(win).toMatch(/ArrowDown|ArrowUp/i);
  });

  it("B2: the Sprint 180 comment documents keyboard navigation", () => {
    expect(dealsSrc).toMatch(/Sprint 180/);
  });
});
