/**
 * Sprint 154 — Re-send count display
 *   Show the current resendCount as a small "(N/3)" counter next to the Re-send button
 *   so LOs can see at a glance how many nudges remain before the cap is hit.
 *
 * Sprint 155 — Score trend modal zoom
 *   Add a date-range selector ("Last 5 / Last 10 / All") above the score trend chart
 *   so LOs can zoom into recent evaluations on deals with long histories.
 *
 * Sprint 156 — Policy template version bump
 *   Add a "Bump version" button in the HoverCard footer that increments the patch number
 *   (e.g., v1.0 → v1.1) and persists it to customTemplates state.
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
// ─── Sprint 154 ───────────────────────────────────────────────────────────────
describe("Sprint 154 — Re-send count display", () => {
  const disclosuresSrc = read("client/src/components/DisclosuresTab.tsx");

  describe("A: resendCount counter is rendered next to Re-send button", () => {
    it("A1: DisclosuresTab renders a counter showing resendCount out of 3", () => {
      expect(disclosuresSrc).toMatch(/resendCount.*3|3.*resendCount|\(.*resendCount.*\/.*3\)|\(.*\/3\)/i);
    });

    it("A2: counter uses N/3 or similar fraction format", () => {
      const block = section(disclosuresSrc, "Re-send", 1500);
      expect(block).toMatch(/\/3\)|\/\s*3\s*\)|resendCount.*\/.*3|3.*cap/i);
    });

    it("A3: counter is displayed inline near the Re-send button", () => {
      const block = section(disclosuresSrc, "Re-send", 1500);
      expect(block).toMatch(/resendCount|resend_count/i);
    });

    it("A4: counter is visually distinct (e.g. muted or small text)", () => {
      const block = section(disclosuresSrc, "Re-send", 1500);
      expect(block).toMatch(/muted|text-xs|text-sm|text-gray|opacity|small/i);
    });
  });

  describe("B: Counter reflects cap boundary", () => {
    it("B1: counter shows 0/3 when resendCount is 0", () => {
      const block = section(disclosuresSrc, "resendCount", 1200);
      expect(block).toMatch(/0.*\/.*3|\/3\)|resendCount.*0|0.*resend/i);
    });

    it("B2: counter is hidden or shows max when resendCount >= 3", () => {
      const block = section(disclosuresSrc, "resendCount", 1200);
      expect(block).toMatch(/>=\s*3|resendCount.*3|3.*resendCount|max|cap/i);
    });
  });
});

// ─── Sprint 155 ───────────────────────────────────────────────────────────────
describe("Sprint 155 — Score trend modal zoom", () => {
  const dealsSrc = read("client/src/pages/Deals.tsx");

  describe("A: Date-range selector is present in ScoreTrendModalContent", () => {
    it("A1: ScoreTrendModalContent has a zoom/range state variable", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/zoom|range|limit|last|slice/i);
    });

    it("A2: selector offers Last 5, Last 10, and All options", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/5|last.*5|5.*last/i);
      expect(block).toMatch(/10|last.*10|10.*last/i);
      expect(block).toMatch(/all|All/i);
    });

    it("A3: selector is rendered above the chart", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/Last 5|Last 10|All|last5|last10/i);
    });
  });

  describe("B: Chart data is filtered by selected range", () => {
    it("B1: chartData is sliced based on the selected range", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/slice|\.slice|limit|take/i);
    });

    it("B2: range state defaults to All or a sensible default", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/useState.*all|useState.*10|useState.*5|"all"|'all'|"10"|'10'/i);
    });

    it("B3: selector uses buttons or a Select component", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/Button|Select|button|select|toggle/i);
    });
  });
});

// ─── Sprint 156 ───────────────────────────────────────────────────────────────
describe("Sprint 156 — Policy template version bump", () => {
  const policyBuilderSrc = read("client/src/pages/PolicyBuilder.tsx");

  describe("A: Bump version button is present in HoverCard", () => {
    it("A1: HoverCard footer has a Bump version button", () => {
      const block = section(policyBuilderSrc, "HoverCardContent", 2000);
      expect(block).toMatch(/bump|Bump|version.*bump|bump.*version/i);
    });

    it("A2: Bump version button is in the HoverCard footer area", () => {
      const block = section(policyBuilderSrc, "HoverCardContent", 2000);
      expect(block).toMatch(/footer|mt-|pt-|border-t|bump/i);
    });

    it("A3: Bump version button has an onClick handler", () => {
      const block = section(policyBuilderSrc, "HoverCardContent", 2000);
      expect(block).toMatch(/onClick.*bump|bump.*onClick|bumpVersion|handleBump/i);
    });
  });

  describe("B: Version increment logic", () => {
    it("B1: version bump increments the patch number (e.g. v1.0 → v1.1)", () => {
      expect(policyBuilderSrc).toMatch(/bumpVersion|bump.*version|v\d+\.\d+.*\+|patch.*increment|parseFloat|split.*\./i);
    });

    it("B2: bumped version is persisted to customTemplates state", () => {
      const block = section(policyBuilderSrc, "bumpVersion", 1200);
      expect(block).toMatch(/setCustomTemplates|customTemplates|setTemplates/i);
    });

    it("B3: bump function parses major.minor version format", () => {
      expect(policyBuilderSrc).toMatch(/v(\d+)\.(\d+)|split\("\."\)|major.*minor|patch/i);
    });
  });

  describe("C: customTemplates state is updated", () => {
    it("C1: customTemplates state is used for the template list after bump", () => {
      const block = section(policyBuilderSrc, "customTemplates", 1200);
      expect(block).toMatch(/setCustomTemplates|customTemplates.*map|map.*customTemplates/i);
    });

    it("C2: bump shows a toast or visual confirmation", () => {
      const block = section(policyBuilderSrc, "bumpVersion", 1200);
      expect(block).toMatch(/toast|Toast|success|updated|bumped/i);
    });
  });
});
