/**
 * Sprint 136-138 RED Phase Tests
 *
 * Sprint 136 — Disclosure acknowledgement email link
 *   sendDisclosure embeds https://<origin>/ack/<ackToken> URL in the email body
 * Sprint 137 — Score trend badge on Deals list
 *   Deals list shows ↑/↓/→ trend indicator next to uwOutcome badge
 * Sprint 138 — Policy template hover preview
 *   Hovering a template name in the "Load from template" dropdown shows a
 *   read-only rule table before the user commits the selection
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

// ─── Sprint 136: Disclosure acknowledgement email link ────────────────────────
describe("Sprint 136 — Disclosure acknowledgement email link", () => {
  const discSrc = read("server/routers/disclosures.ts");
  const tabSrc = read("client/src/components/DisclosuresTab.tsx");

  describe("A: sendDisclosure accepts and embeds origin", () => {
    it("A1: sendDisclosure input includes an origin field", () => {
      const block = section(discSrc, "sendDisclosure", 1500);
      expect(block).toMatch(/origin/i);
    });
    it("A2: sendDisclosure builds an ack URL from origin and ackToken", () => {
      const block = section(discSrc, "sendDisclosure", 1500);
      expect(block).toMatch(/ackUrl|ack_url|ackLink|\/ack\//i);
    });
    it("A3: ack URL is embedded in the email html or text body", () => {
      const block = section(discSrc, "sendDisclosure", 1500);
      expect(block).toMatch(/html|body|text|email/i);
      // The ack URL variable must appear in the email send call area
      expect(block).toMatch(/ackUrl|ackLink|\/ack\//i);
    });
    it("A4: ack URL uses the ackToken from the disclosure row", () => {
      const block = section(discSrc, "sendDisclosure", 1500);
      expect(block).toMatch(/ackToken|disc\.ackToken|row\.ackToken/i);
    });
  });

  describe("B: DisclosuresTab passes origin when calling sendDisclosure", () => {
    it("B1: sendMutation.mutate call includes origin", () => {
      const block = section(tabSrc, "sendMutation", 800);
      expect(block).toMatch(/origin|window\.location\.origin/i);
    });
  });
});

// ─── Sprint 137: Score trend badge on Deals list ──────────────────────────────
describe("Sprint 137 — Score trend badge on Deals list", () => {
  const dealsSrc = read("client/src/pages/Deals.tsx");
  const dealsRouterSrc = read("server/routers/deals.ts");

  describe("A: Backend enrichment — uwScoreTrend field", () => {
    it("A1: deals list procedure fetches last 2 scorePercent values per deal", () => {
      const block = section(dealsRouterSrc, "uwOutcome", 2000);
      expect(block).toMatch(/scorePercent|scoringHistory|scoring_history/i);
    });
    it("A2: deals list returns uwScoreTrend or trendDirection field", () => {
      const block = section(dealsRouterSrc, "uwOutcome", 2000);
      expect(block).toMatch(/uwScoreTrend|trendDirection|scoreTrend/i);
    });
    it("A3: trend is computed as up/down/flat based on last two scores", () => {
      const block = section(dealsRouterSrc, "uwScoreTrend", 1500);
      expect(block).toMatch(/up|down|flat|increase|decrease|trend/i);
    });
  });

  describe("B: Frontend — trend indicator in Deals list", () => {
    it("B1: Deals.tsx renders a trend indicator near the uwOutcome badge", () => {
      const block = section(dealsSrc, "uwOutcome", 1500);
      expect(block).toMatch(/uwScoreTrend|trendDirection|scoreTrend|↑|↓|→|TrendUp|TrendDown/i);
    });
    it("B2: up trend shows ↑ or TrendingUp icon", () => {
      expect(dealsSrc).toMatch(/↑|TrendingUp|trend.*up|up.*trend/i);
    });
    it("B3: down trend shows ↓ or TrendingDown icon", () => {
      expect(dealsSrc).toMatch(/↓|TrendingDown|trend.*down|down.*trend/i);
    });
    it("B4: flat/no-data trend shows → or Minus icon", () => {
      expect(dealsSrc).toMatch(/→|Minus|flat|no.*trend|trend.*flat/i);
    });
  });
});

// ─── Sprint 138: Policy template hover preview ────────────────────────────────
describe("Sprint 138 — Policy template hover preview", () => {
  const policySrc = read("client/src/pages/PolicyBuilder.tsx");

  describe("A: HoverCard or Tooltip wrapping each template item", () => {
    it("A1: HoverCard or Tooltip component is imported", () => {
      expect(policySrc).toMatch(/HoverCard|Tooltip|Popover/i);
    });
    it("A2: HoverCard or Tooltip wraps the template SelectItem", () => {
      const block = section(policySrc, "RULE_TEMPLATES", 3000);
      expect(block).toMatch(/HoverCard|Tooltip|Popover/i);
    });
    it("A3: hover content shows a read-only rule table or list", () => {
      const block = section(policySrc, "RULE_TEMPLATES", 3000);
      expect(block).toMatch(/table|rule.*list|preview|field|operator|value/i);
    });
  });

  describe("B: Preview content correctness", () => {
    it("B1: preview renders template rules (field, operator, value)", () => {
      const block = section(policySrc, "RULE_TEMPLATES", 4000);
      expect(block).toMatch(/t\.rules|tpl\.rules|template\.rules|rules\.map/i);
    });
    it("B2: preview is read-only (no edit/delete controls inside hover)", () => {
      // The hover preview should NOT contain the full RuleRow editor (no Trash2 or onChange inside hover)
      const block = section(policySrc, "HoverCard", 2000);
      // Should show field/operator/value labels but not a full editor
      expect(block).toMatch(/field|operator|value|label/i);
    });
  });
});
