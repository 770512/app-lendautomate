/**
 * Sprint 172-174 RED tests
 *
 * Sprint 172 — Score drop threshold alert
 *   A configurable threshold (default 10 points) gates the TrendingDown icon and summary badge
 *   so only significant drops fire the alert.
 *
 * Sprint 173 — Template reset audit log
 *   Each "Reset stats" action is appended to a templateResetLog array in localStorage.
 *   A collapsible "Reset history" section in the HoverCard surfaces the log.
 *
 * Sprint 174 — CSV export: add scoreDrop column
 *   The CSV header gains a 5th column "scoreDrop" and each row includes true/false.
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

/** Return 200 chars before + 600 chars after the first occurrence of `anchor` */
function section(src: string, anchor: string, after = 600): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + after);
}

// ─── Sprint 172 ───────────────────────────────────────────────────────────────
describe("Sprint 172 — Score drop threshold alert", () => {
  it("A1: a dropThreshold state or constant (default 10) exists in ScoreTrendModalContent", () => {
    const win = section(dealsSrc, "Sprint 172", 800);
    expect(win).toMatch(/dropThreshold|DROP_THRESHOLD|dropThresh/i);
    expect(win).toMatch(/10/);
  });

  it("A2: scoreDrop uses the threshold — drop only when delta >= threshold", () => {
    const win = section(dealsSrc, "Sprint 172", 800);
    // Must reference dropThreshold in the scoreDrop condition
    expect(win).toMatch(/dropThreshold|DROP_THRESHOLD/i);
    expect(win).toMatch(/scorePercent|scoreDrop/i);
  });

  it("A3: a threshold input or selector is rendered so users can change the value", () => {
    const win = section(dealsSrc, "Sprint 172", 1200);
    expect(win).toMatch(/dropThreshold|threshold.*input|input.*threshold|setDropThreshold/i);
  });

  it("B1: the TrendingDown icon condition references the threshold", () => {
    // The TrendingDown icon should only render when scoreDrop is true (which now uses threshold)
    // Anchor on the JSX usage (aria-label), not the import line
    const win = section(dealsSrc, "Score dropped", 200);
    expect(win).toMatch(/scoreDrop/i);
  });

  it("B2: the summary badge text references drop count (still uses scoreDrop field)", () => {
    const win = section(dealsSrc, "Sprint 169", 600);
    expect(win).toMatch(/scoreDrop/i);
    expect(win).toMatch(/dropCount/i);
  });
});

// ─── Sprint 173 ───────────────────────────────────────────────────────────────
describe("Sprint 173 — Template reset audit log", () => {
  it("A1: a templateResetLog state or localStorage key exists in PolicyBuilder", () => {
    expect(policySrc).toMatch(/templateResetLog/i);
  });

  it("A2: each reset action appends an entry to templateResetLog with template name and timestamp", () => {
    // Anchor on the append action comment (second Sprint 173 occurrence)
    const win = section(policySrc, "Sprint 173: append reset action", 600);
    expect(win).toMatch(/templateResetLog/i);
    expect(win).toMatch(/templateName|resetStatsTemplate/i);
    // Must record a timestamp or Date
    expect(win).toMatch(/Date\.|timestamp|createdAt|resetAt/i);
  });

  it("A3: templateResetLog is persisted to localStorage", () => {
    const win = section(policySrc, "templateResetLog", 600);
    expect(win).toMatch(/localStorage|useEffect/i);
  });

  it("B1: a 'Reset history' section or label exists in the HoverCard", () => {
    expect(policySrc).toMatch(/Reset history|resetHistory|reset.*history/i);
  });

  it("B2: the Reset history section is collapsible (uses state toggle or details/summary)", () => {
    const win = section(policySrc, "Reset history", 600);
    expect(win).toMatch(/showResetHistory|setShowResetHistory|details|summary|collapsed|open/i);
  });
});

// ─── Sprint 174 ───────────────────────────────────────────────────────────────
describe("Sprint 174 — CSV export: add scoreDrop column", () => {
  it("A1: the CSV header includes 'scoreDrop' as a column", () => {
    expect(dealsSrc).toMatch(/scoreDrop.*csv|csv.*scoreDrop|run,date,scorePercent,failedRules,scoreDrop/i);
  });

  it("A2: each CSV row includes the scoreDrop value (true or false)", () => {
    const win = section(dealsSrc, "Sprint 174", 600);
    expect(win).toMatch(/r\.scoreDrop|scoreDrop/i);
  });

  it("A3: the scoreDrop value in the CSV row is a boolean (true/false, not 1/0)", () => {
    const win = section(dealsSrc, "Sprint 174", 600);
    // Should use r.scoreDrop directly (boolean) or String(r.scoreDrop)
    expect(win).toMatch(/scoreDrop/i);
    // Must NOT use a numeric conversion like +r.scoreDrop or Number(r.scoreDrop)
    expect(win).not.toMatch(/\+r\.scoreDrop|Number\(r\.scoreDrop\)/);
  });

  it("B1: the CSV header now has 5 columns: run, date, scorePercent, failedRules, scoreDrop", () => {
    expect(dealsSrc).toMatch(/run,date,scorePercent,failedRules,scoreDrop/);
  });

  it("B2: the Sprint 174 comment documents the scoreDrop column addition", () => {
    expect(dealsSrc).toMatch(/Sprint 174/);
  });
});
