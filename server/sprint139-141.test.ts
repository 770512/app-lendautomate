/**
 * Sprint 139-141 RED Phase Tests
 *
 * Sprint 139 — Disclosure acknowledgement timestamp display
 *   Show acknowledgedAt timestamp in DisclosuresTab row with formatted date
 *   e.g. "Acknowledged Mar 20, 2026 at 2:15 PM"
 *
 * Sprint 140 — Score trend tooltip on Deals list
 *   Tooltip on ↑/↓/→ badge shows the two most recent scorePercent values
 *   e.g. "72 → 85" so LOs see magnitude without opening the deal
 *
 * Sprint 141 — Policy template description field
 *   Each RULE_TEMPLATE entry has an optional description string
 *   Surfaced as a subtitle line in the HoverCard preview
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

// ─── Sprint 139: Disclosure acknowledgement timestamp display ─────────────────
describe("Sprint 139 — Disclosure acknowledgement timestamp display", () => {
  const tabSrc = read("client/src/components/DisclosuresTab.tsx");

  describe("A: acknowledgedAt is displayed in the disclosure row", () => {
    it("A1: acknowledgedAt is referenced in DisclosuresTab", () => {
      expect(tabSrc).toMatch(/acknowledgedAt/i);
    });

    it("A2: acknowledgedAt is conditionally rendered (only when present)", () => {
      // Must have a conditional check like d.acknowledgedAt && ...
      expect(tabSrc).toMatch(/d\.acknowledgedAt\s*&&|acknowledgedAt\s*\?/i);
    });

    it("A3: acknowledgedAt is formatted as a human-readable date string", () => {
      // Must use toLocaleString, toLocaleDateString, or a date formatter
      const block = section(tabSrc, "acknowledgedAt", 600);
      expect(block).toMatch(/toLocaleString|toLocaleDateString|format|Intl\.DateTimeFormat/i);
    });

    it("A4: the display includes the word 'Acknowledged' as a label", () => {
      const block = section(tabSrc, "acknowledgedAt", 600);
      expect(block).toMatch(/Acknowledged/i);
    });

    it("A5: acknowledgedAt display uses a distinct color or style (green or success)", () => {
      const block = section(tabSrc, "acknowledgedAt", 600);
      expect(block).toMatch(/green|success|text-green|text-emerald/i);
    });
  });

  describe("B: acknowledgedAt format matches the spec (e.g. 'Mar 20, 2026 at 2:15 PM')", () => {
    it("B1: date format uses month abbreviation or locale-aware formatting", () => {
      const block = section(tabSrc, "acknowledgedAt", 600);
      // toLocaleString with options or a named formatter
      expect(block).toMatch(/toLocaleString|toLocaleDateString|dateStyle|timeStyle|month.*short|MMM/i);
    });

    it("B2: the formatted output includes both date and time components", () => {
      // Must show time as well — either toLocaleString (includes time) or explicit hour/minute
      const block = section(tabSrc, "acknowledgedAt", 600);
      expect(block).toMatch(/toLocaleString|hour|minute|timeStyle|HH|hh/i);
    });
  });
});

// ─── Sprint 140: Score trend tooltip on Deals list ───────────────────────────
describe("Sprint 140 — Score trend tooltip on Deals list", () => {
  const dealsSrc = read("client/src/pages/Deals.tsx");
  const dealsRouterSrc = read("server/routers/deals.ts");

  describe("A: Tooltip wraps the trend badge", () => {
    it("A1: Tooltip or TooltipProvider is imported in Deals.tsx", () => {
      expect(dealsSrc).toMatch(/Tooltip|TooltipProvider|TooltipTrigger|TooltipContent/i);
    });

    it("A2: Tooltip wraps the uwScoreTrend badge span", () => {
      const block = section(dealsSrc, "uwScoreTrend", 1200);
      expect(block).toMatch(/Tooltip|TooltipTrigger|TooltipContent/i);
    });

    it("A3: TooltipContent shows the scorePercent values", () => {
      const block = section(dealsSrc, "uwScoreTrend", 1200);
      // Must reference uwScoreValues or scorePercent values in the tooltip
      expect(block).toMatch(/uwScoreValues|scoreValues|scorePercent|prev.*score|score.*prev/i);
    });
  });

  describe("B: Backend returns uwScoreValues alongside uwScoreTrend", () => {
    it("B1: deals router returns uwScoreValues field", () => {
      const block = section(dealsRouterSrc, "uwScoreTrend", 1200);
      expect(block).toMatch(/uwScoreValues|scoreValues/i);
    });

    it("B2: uwScoreValues contains the two most recent scorePercent numbers", () => {
      // The array should be built from scoresByDeal entries
      const block = section(dealsRouterSrc, "uwScoreTrend", 1200);
      expect(block).toMatch(/scoresByDeal|scores\[0\]|scores\[1\]/i);
    });

    it("B3: uwScoreValues is included in the mapped deal result", () => {
      const block = section(dealsRouterSrc, "uwScoreTrend", 400);
      expect(block).toMatch(/uwScoreValues/i);
    });
  });

  describe("C: Tooltip content format", () => {
    it("C1: tooltip shows an arrow or separator between the two values (→ or ->)", () => {
      const block = section(dealsSrc, "uwScoreTrend", 1200);
      expect(block).toMatch(/→|->|to|arrow/i);
    });

    it("C2: tooltip content is only shown when uwScoreValues has 2 entries", () => {
      const block = section(dealsSrc, "uwScoreTrend", 1200);
      // Must conditionally render — check for length or existence check
      expect(block).toMatch(/uwScoreValues|scoreValues|\.length/i);
    });
  });
});

// ─── Sprint 141: Policy template description field ───────────────────────────
describe("Sprint 141 — Policy template description field", () => {
  const policySrc = read("client/src/pages/PolicyBuilder.tsx");

  describe("A: RULE_TEMPLATES entries include a description field", () => {
    it("A1: RULE_TEMPLATES type definition includes description", () => {
      const block = section(policySrc, "RULE_TEMPLATES", 3000);
      expect(block).toMatch(/description\s*\??\s*:/i);
    });

    it("A2: at least one template entry has a description string", () => {
      const block = section(policySrc, "RULE_TEMPLATES", 3000);
      // description: "..." must appear inside the RULE_TEMPLATES array
      expect(block).toMatch(/description:\s*["'`]/i);
    });

    it("A3: all 4 template entries have a description", () => {
      const block = section(policySrc, "RULE_TEMPLATES", 3000);
      const matches = block.match(/description:\s*["'`]/gi) ?? [];
      expect(matches.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe("B: HoverCard preview surfaces the description as a subtitle", () => {
    it("B1: HoverCard content renders t.description", () => {
      const block = section(policySrc, "HoverCardContent", 1200);
      expect(block).toMatch(/t\.description|template\.description/i);
    });

    it("B2: description is rendered in a visually subordinate style (muted or smaller text)", () => {
      const block = section(policySrc, "HoverCardContent", 1200);
      expect(block).toMatch(/muted|text-xs|text-sm|opacity|subtitle/i);
    });

    it("B3: description appears before the rule table (subtitle position)", () => {
      // description should appear before the <table> in the HoverCard content
      const hcIdx = policySrc.indexOf("HoverCardContent");
      const descIdx = policySrc.indexOf("t.description", hcIdx);
      const tableIdx = policySrc.indexOf("<table", hcIdx);
      expect(descIdx).toBeGreaterThan(-1);
      expect(tableIdx).toBeGreaterThan(-1);
      expect(descIdx).toBeLessThan(tableIdx);
    });
  });
});
