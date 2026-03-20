/**
 * Sprint 133-135 RED Phase Tests
 *
 * Sprint 133 — Disclosure acknowledgement token
 * Sprint 134 — Scoring history sparkline chart
 * Sprint 135 — Policy Builder rule templates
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

// ─── Sprint 133: Disclosure acknowledgement token ─────────────────────────────
describe("Sprint 133 — Disclosure acknowledgement token", () => {
  const disclosuresPath = path.resolve(
    __dirname,
    "../server/routers/disclosures.ts"
  );
  const ackPagePath = path.resolve(
    __dirname,
    "../client/src/pages/AckDisclosure.tsx"
  );
  const appPath = path.resolve(__dirname, "../client/src/App.tsx");
  const disclosuresTabPath = path.resolve(
    __dirname,
    "../client/src/components/DisclosuresTab.tsx"
  );

  let discSrc = "";
  let ackSrc = "";
  let appSrc = "";
  let tabSrc = "";

  try { discSrc = fs.readFileSync(disclosuresPath, "utf8"); } catch {}
  try { ackSrc = fs.readFileSync(ackPagePath, "utf8"); } catch {}
  try { appSrc = fs.readFileSync(appPath, "utf8"); } catch {}
  try { tabSrc = fs.readFileSync(disclosuresTabPath, "utf8"); } catch {}

  describe("A: acknowledgeDisclosure procedure in disclosures router", () => {
    it("A1: acknowledgeDisclosure procedure exists", () => {
      expect(discSrc).toMatch(/acknowledgeDisclosure/);
    });

    it("A2: procedure accepts a token input", () => {
      const block = section(discSrc, "acknowledgeDisclosure", 1200);
      expect(block).toMatch(/token|ackToken/i);
    });

    it("A3: procedure stamps acknowledgedAt on the disclosure row", () => {
      const block = section(discSrc, "acknowledgeDisclosure", 1200);
      expect(block).toMatch(/acknowledgedAt/);
    });

    it("A4: procedure is a publicProcedure (no auth required)", () => {
      const block = section(discSrc, "acknowledgeDisclosure", 1200);
      expect(block).toMatch(/publicProcedure/);
    });
  });

  describe("B: AckDisclosure public page", () => {
    it("B1: AckDisclosure.tsx page file exists", () => {
      expect(fs.existsSync(ackPagePath)).toBe(true);
    });

    it("B2: page reads token from URL params", () => {
      expect(ackSrc).toMatch(/token|useParams|useRoute/i);
    });

    it("B3: page calls acknowledgeDisclosure mutation", () => {
      expect(ackSrc).toMatch(/acknowledgeDisclosure/);
    });

    it("B4: page shows a confirmation message on success", () => {
      expect(ackSrc).toMatch(/acknowledged|confirmed|success|thank/i);
    });
  });

  describe("C: Route and DisclosuresTab integration", () => {
    it("C1: /ack/:token route is registered in App.tsx", () => {
      expect(appSrc).toMatch(/\/ack\/:token|AckDisclosure/);
    });

    it("C2: DisclosuresTab shows Acknowledged badge when acknowledgedAt is set", () => {
      expect(tabSrc).toMatch(/acknowledgedAt|Acknowledged/i);
    });
  });
});

// ─── Sprint 134: Scoring history sparkline chart ──────────────────────────────
describe("Sprint 134 — Scoring history sparkline chart", () => {
  const aiScoresPath = path.resolve(
    __dirname,
    "../client/src/components/AIScoresTab.tsx"
  );

  let src = "";
  try { src = fs.readFileSync(aiScoresPath, "utf8"); } catch {}

  describe("A: Chart component above the history timeline", () => {
    it("A1: recharts or chart library is imported", () => {
      expect(src).toMatch(/recharts|LineChart|AreaChart|ResponsiveContainer|Chart\.js|chartjs/i);
    });

    it("A2: scorePercent data is used in the chart", () => {
      const block = section(src, "scorePercent", 1500);
      expect(block).toMatch(/LineChart|AreaChart|data|dataKey|chart/i);
    });

    it("A3: chart renders above the history list", () => {
      expect(src).toMatch(/scorePercent.*chart|chart.*scorePercent|ScoreChart|ScoreSparkline|HistoryChart/is);
    });

    it("A4: chart has a label or title indicating it shows score over time", () => {
      expect(src).toMatch(/score.*over time|score.*trend|Score History|score.*chart/i);
    });
  });

  describe("B: Data wiring", () => {
    it("B1: listEvaluations data is used as chart data source", () => {
      const block = section(src, "listEvaluations", 2000);
      expect(block).toMatch(/scorePercent|chart|data/i);
    });

    it("B2: chart handles empty data gracefully", () => {
      expect(src).toMatch(/\.length|empty|no.*data|evaluations\.length/i);
    });
  });
});

// ─── Sprint 135: Policy Builder rule templates ────────────────────────────────
describe("Sprint 135 — Policy Builder rule templates", () => {
  const policyBuilderPath = path.resolve(
    __dirname,
    "../client/src/pages/PolicyBuilder.tsx"
  );

  let src = "";
  try { src = fs.readFileSync(policyBuilderPath, "utf8"); } catch {}

  describe("A: Template dropdown in PolicyFormDialog", () => {
    it("A1: RULE_TEMPLATES or ruleTemplates constant exists", () => {
      expect(src).toMatch(/RULE_TEMPLATES|ruleTemplates|POLICY_TEMPLATES/i);
    });

    it("A2: at least 3 named templates are defined", () => {
      const templateCount = (src.match(/Conservative|Standard DSCR|High-LTV|Bridge|Rehab/g) || []).length;
      expect(templateCount).toBeGreaterThanOrEqual(3);
    });

    it("A3: a Select or dropdown for loading templates is rendered", () => {
      const block = section(src, "RULE_TEMPLATES", 3000);
      expect(block).toMatch(/Select|select|dropdown|template/i);
    });

    it("A4: selecting a template populates the rules state", () => {
      const block = section(src, "RULE_TEMPLATES", 3000);
      expect(block).toMatch(/setRules|rules.*template|template.*rules/i);
    });
  });

  describe("B: Template content", () => {
    it("B1: Conservative Bridge template has LTV rule", () => {
      const block = section(src, "Conservative", 1500);
      expect(block).toMatch(/ltv|LTV/);
    });

    it("B2: Standard DSCR template has dscr rule", () => {
      const block = section(src, "Standard DSCR", 1500);
      expect(block).toMatch(/dscr|DSCR/);
    });

    it("B3: templates include operator and threshold fields", () => {
      const block = section(src, "RULE_TEMPLATES", 3000);
      expect(block).toMatch(/operator|threshold|value/i);
    });
  });
});
