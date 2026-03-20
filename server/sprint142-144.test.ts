/**
 * Sprint 142-144 RED Phase Tests
 *
 * Sprint 142 — Disclosure status auto-update on acknowledgement
 *   When borrower hits /ack/:token, acknowledgeDisclosure already flips status
 *   to "acknowledged". Sprint 142 ensures DisclosuresTab reflects this without
 *   a manual refresh by adding refetchInterval polling (or a refetch button).
 *
 * Sprint 143 — Score trend history modal on Deals list
 *   Clicking the ↑/↓/→ trend badge opens a Dialog with the full scoring_history
 *   AreaChart for that deal (reuses listEvaluations data).
 *
 * Sprint 144 — Policy template search filter
 *   A text input above the "Load from template" dropdown filters RULE_TEMPLATES
 *   by name or description keyword.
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

// ─── Sprint 142: Disclosure status auto-update on acknowledgement ─────────────
describe("Sprint 142 — Disclosure status auto-update on acknowledgement", () => {
  const tabSrc = read("client/src/components/DisclosuresTab.tsx");

  describe("A: listDisclosures query has polling or refetch mechanism", () => {
    it("A1: listDisclosures useQuery call is present in DisclosuresTab", () => {
      expect(tabSrc).toMatch(/listDisclosures\.useQuery/i);
    });
    it("A2: query options include refetchInterval or a manual refetch trigger", () => {
      // Must have refetchInterval (polling) OR a refetch function call
      const block = section(tabSrc, "listDisclosures", 600);
      expect(block).toMatch(/refetchInterval|refetch\b|refetchOnWindowFocus/i);
    });
    it("A3: refetchInterval is a reasonable polling value (5000-60000ms)", () => {
      // Should poll between 5s and 60s to catch remote acknowledgements
      const block = section(tabSrc, "listDisclosures", 600);
      const match = block.match(/refetchInterval\s*:\s*(\d+)/);
      if (match) {
        const ms = parseInt(match[1], 10);
        expect(ms).toBeGreaterThanOrEqual(5000);
        expect(ms).toBeLessThanOrEqual(60000);
      } else {
        // Alternatively a refetch button is acceptable
        expect(block).toMatch(/refetch\b/i);
      }
    });
    it("A4: STATUS_COLORS map includes acknowledged → green styling", () => {
      expect(tabSrc).toMatch(/acknowledged.*green|green.*acknowledged/i);
    });
  });

  describe("B: AckDisclosure page calls acknowledgeDisclosure which sets status", () => {
    const ackSrc = read("client/src/pages/AckDisclosure.tsx");
    const disclosuresSrc = read("server/routers/disclosures.ts");

    it("B1: AckDisclosure page calls acknowledgeDisclosure mutation", () => {
      expect(ackSrc).toMatch(/acknowledgeDisclosure/i);
    });
    it("B2: acknowledgeDisclosure procedure sets status to 'acknowledged'", () => {
      const block = section(disclosuresSrc, "acknowledgeDisclosure", 600);
      expect(block).toMatch(/status.*acknowledged|acknowledged.*status/i);
    });
    it("B3: AckDisclosure shows a success state after mutation", () => {
      expect(ackSrc).toMatch(/success|Acknowledged|Thank You/i);
    });
  });
});

// ─── Sprint 143: Score trend history modal on Deals list ──────────────────────
describe("Sprint 143 — Score trend history modal on Deals list", () => {
  const dealsSrc = read("client/src/pages/Deals.tsx");

  describe("A: scoreTrendDeal state controls the modal", () => {
    it("A1: scoreTrendDeal state variable is declared", () => {
      expect(dealsSrc).toMatch(/scoreTrendDeal|trendModalDeal|scoreTrendModal/i);
    });
    it("A2: scoreTrendDeal state is set when trend badge is clicked", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 800);
      expect(block).toMatch(/setScoreTrendDeal|setTrendModalDeal/i);
    });
    it("A3: trend badge click handler calls e.stopPropagation()", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 1200);
      expect(block).toMatch(/stopPropagation/i);
    });
  });

  describe("B: Score trend modal Dialog renders the chart", () => {
    it("B1: Dialog is opened when scoreTrendDeal is set", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 1200);
      expect(block).toMatch(/Dialog|dialog/i);
    });
    it("B2: modal uses listEvaluations to fetch scoring history", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 2000);
      expect(block).toMatch(/listEvaluations|ScoreTrendModalContent|ScoreTrendChart/i);
    });
    it("B3: modal renders an AreaChart or LineChart from recharts", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 3000);
      expect(block).toMatch(/AreaChart|LineChart|recharts/i);
    });
    it("B4: modal has a close handler that resets scoreTrendDeal to null", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 1200);
      expect(block).toMatch(/null|setScoreTrendDeal\(null\)|setTrendModalDeal\(null\)/i);
    });
  });

  describe("C: trend badge is clickable (has onClick)", () => {
    it("C1: uwScoreTrend badge has an onClick handler", () => {
      const block = section(dealsSrc, "uwScoreTrend", 800);
      expect(block).toMatch(/onClick/i);
    });
    it("C2: onClick sets scoreTrendDeal with deal id", () => {
      const block = section(dealsSrc, "uwScoreTrend", 1200);
      expect(block).toMatch(/setScoreTrendDeal|setTrendModalDeal/i);
    });
  });
});

// ─── Sprint 144: Policy template search filter ────────────────────────────────
describe("Sprint 144 — Policy template search filter", () => {
  const policySrc = read("client/src/pages/PolicyBuilder.tsx");

  describe("A: templateSearch state and filter logic", () => {
    it("A1: templateSearch (or templateFilter) state variable is declared", () => {
      expect(policySrc).toMatch(/templateSearch|templateFilter|templateQuery/i);
    });
    it("A2: filteredTemplates is derived from RULE_TEMPLATES filtered by search", () => {
      expect(policySrc).toMatch(/filteredTemplates|filtered.*RULE_TEMPLATES|RULE_TEMPLATES.*filter/i);
    });
    it("A3: filter checks both name and description fields", () => {
      const block = section(policySrc, "filteredTemplates", 600);
      expect(block).toMatch(/name.*description|description.*name/i);
    });
    it("A4: filter is case-insensitive (toLowerCase or toLocaleLowerCase)", () => {
      const block = section(policySrc, "filteredTemplates", 600);
      expect(block).toMatch(/toLowerCase|toLocaleLowerCase/i);
    });
  });

  describe("B: Search input is rendered above the template dropdown", () => {
    it("B1: an Input element is rendered for template search", () => {
      const block = section(policySrc, "templateSearch", 1200);
      expect(block).toMatch(/<Input|<input/i);
    });
    it("B2: Input has a placeholder mentioning search or filter", () => {
      const block = section(policySrc, "templateSearch", 1200);
      expect(block).toMatch(/placeholder.*search|placeholder.*filter|Search template|Filter template/i);
    });
    it("B3: Input onChange updates templateSearch state", () => {
      const block = section(policySrc, "templateSearch", 1200);
      expect(block).toMatch(/setTemplateSearch|setTemplateFilter|setTemplateQuery/i);
    });
  });

  describe("C: filteredTemplates is used in the SelectItem render loop", () => {
    it("C1: SelectItem loop uses filteredTemplates instead of RULE_TEMPLATES directly", () => {
      // The .map() call for SelectItems should reference filteredTemplates
      const block = section(policySrc, "filteredTemplates", 2000);
      expect(block).toMatch(/filteredTemplates\.map|filteredTemplates\)\.map/i);
    });
    it("C2: empty state is shown when no templates match the search", () => {
      const block = section(policySrc, "filteredTemplates", 2000);
      expect(block).toMatch(/No templates|no match|length.*0|0.*length/i);
    });
  });
});
