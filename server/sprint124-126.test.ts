/**
 * Sprint 124–126 RED phase tests
 *
 * Sprint 124 — Policy schema + evaluation engine:
 *   Add underwriting_policies and underwriting_evaluations tables to schema.ts,
 *   create server/routers/uwPolicy.ts with evaluate procedure, and register it
 *   in routers.ts as uwPolicy.
 *
 * Sprint 125 — Policy Builder UI:
 *   Create client/src/pages/PolicyBuilder.tsx with a list of policies and a
 *   rule editor, wired to trpc.uwPolicy procedures. Register route in App.tsx
 *   and add nav item in AppLayout.tsx.
 *
 * Sprint 126 — Evaluation badge on Deal Detail header + Deals list:
 *   Show an evaluation outcome badge (Approved / Conditional / Declined / Pending)
 *   in the DealDetail header and in the Deals list row, fetched from the latest
 *   underwriting_evaluations row for the deal.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function read(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

/** Extract a window of text around the first occurrence of `anchor` */
function section(src: string, anchor: string, size = 2000): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + size);
}

// ─── Sprint 124 ───────────────────────────────────────────────────────────────
describe("Sprint 124 — Policy schema + evaluation engine", () => {
  describe("A — underwriting_policies table in schema.ts", () => {
    let schema: string;
    beforeAll(() => { schema = read("drizzle/schema.ts"); });

    it("A1: underwriting_policies table is exported from schema.ts", () => {
      expect(schema).toMatch(/underwritingPolicies|underwriting_policies/);
    });

    it("A2: the table has a name field and a rules JSON field", () => {
      const block = section(schema, "underwriting_policies", 1000);
      expect(block).toMatch(/name.*varchar|varchar.*name/);
      expect(block).toMatch(/rules.*json|json.*rules/);
    });

    it("A3: the table has an isActive boolean field", () => {
      const block = section(schema, "underwriting_policies", 1000);
      expect(block).toMatch(/isActive|is_active/);
    });

    it("A4: the table has a tenantId foreign key", () => {
      const block = section(schema, "underwriting_policies", 1000);
      expect(block).toMatch(/tenantId/);
    });
  });

  describe("B — underwriting_evaluations table in schema.ts", () => {
    let schema: string;
    beforeAll(() => { schema = read("drizzle/schema.ts"); });

    it("B1: underwriting_evaluations table is exported from schema.ts", () => {
      expect(schema).toMatch(/underwritingEvaluations|underwriting_evaluations/);
    });

    it("B2: the table has a dealId foreign key", () => {
      const block = section(schema, "underwriting_evaluations", 1000);
      expect(block).toMatch(/dealId/);
    });

    it("B3: the table has an outcome enum (approve / conditional / decline)", () => {
      const block = section(schema, "underwriting_evaluations", 1000);
      expect(block).toMatch(/approve|conditional|decline/);
    });

    it("B4: the table has a ruleResults JSON field for per-rule detail", () => {
      const block = section(schema, "underwriting_evaluations", 1000);
      expect(block).toMatch(/ruleResults|rule_results/);
    });
  });

  describe("C — uwPolicy router file exists with evaluate procedure", () => {
    let routerSrc: string;
    beforeAll(() => { routerSrc = read("server/routers/uwPolicy.ts"); });

    it("C1: server/routers/uwPolicy.ts exists and is non-empty", () => {
      expect(routerSrc.length).toBeGreaterThan(200);
    });

    it("C2: evaluate procedure is defined", () => {
      expect(routerSrc).toMatch(/evaluate\s*:/);
    });

    it("C3: evaluate accepts a dealId input", () => {
      const block = section(routerSrc, "evaluate", 800);
      expect(block).toMatch(/dealId/);
    });

    it("C4: evaluate returns an outcome field (approve/conditional/decline)", () => {
      const block = section(routerSrc, "evaluate", 1500);
      expect(block).toMatch(/approve|conditional|decline/);
    });

    it("C5: evaluate persists the result to underwriting_evaluations", () => {
      const block = section(routerSrc, "evaluate", 1500);
      expect(block).toMatch(/underwritingEvaluations|underwriting_evaluations/);
    });
  });

  describe("D — uwPolicy router is registered in routers.ts", () => {
    let routersSrc: string;
    beforeAll(() => { routersSrc = read("server/routers.ts"); });

    it("D1: uwPolicyRouter is imported in routers.ts", () => {
      expect(routersSrc).toMatch(/uwPolicy.*Router|uwPolicyRouter/);
    });

    it("D2: uwPolicy is registered as a sub-router", () => {
      expect(routersSrc).toMatch(/uwPolicy\s*:/);
    });
  });
});

// ─── Sprint 125 ───────────────────────────────────────────────────────────────
describe("Sprint 125 — Policy Builder UI", () => {
  describe("A — PolicyBuilder.tsx page exists and calls uwPolicy procedures", () => {
    let src: string;
    beforeAll(() => { src = read("client/src/pages/PolicyBuilder.tsx"); });

    it("A1: PolicyBuilder.tsx exists and is non-empty", () => {
      expect(src.length).toBeGreaterThan(200);
    });

    it("A2: calls trpc.uwPolicy.listPolicies or similar list query", () => {
      expect(src).toMatch(/uwPolicy\.(list|getPolicies|listPolicies)/);
    });

    it("A3: has a create or save mutation for policies", () => {
      expect(src).toMatch(/uwPolicy\.(create|save|upsert|update)/);
    });

    it("A4: renders a list of policies with name and isActive status", () => {
      const block = section(src, "uwPolicy", 2000);
      expect(block).toMatch(/\.name|policy\.name|p\.name/);
      expect(block).toMatch(/isActive|is_active|active/i);
    });
  });

  describe("B — Route and nav item are wired up", () => {
    it("B1: /policy-builder route is registered in App.tsx", () => {
      const appSrc = read("client/src/App.tsx");
      expect(appSrc).toMatch(/policy-builder/);
    });

    it("B2: PolicyBuilder is imported (lazy or direct) in App.tsx", () => {
      const appSrc = read("client/src/App.tsx");
      expect(appSrc).toMatch(/PolicyBuilder/);
    });

    it("B3: Policy Builder nav item exists in AppLayout.tsx", () => {
      const layoutSrc = read("client/src/components/AppLayout.tsx");
      expect(layoutSrc).toMatch(/policy-builder|Policy Builder/i);
    });
  });
});

// ─── Sprint 126 ───────────────────────────────────────────────────────────────
describe("Sprint 126 — Evaluation badge on Deal Detail + Deals list", () => {
  describe("A — DealDetail.tsx shows evaluation badge in header", () => {
    let src: string;
    beforeAll(() => { src = read("client/src/pages/DealDetail.tsx"); });

    it("A1: trpc.uwPolicy.getLatestEvaluation or similar query is called", () => {
      expect(src).toMatch(/uwPolicy\.(getLatest|latestEval|getEvaluation|getLatestEvaluation)/);
    });

    it("A2: evaluation outcome badge is rendered in the header area", () => {
      const block = section(src, "uwPolicy", 2000);
      expect(block).toMatch(/approve|conditional|decline|Approved|Conditional|Declined/i);
    });

    it("A3: a 'Run Evaluation' button is present in the header or overview tab", () => {
      expect(src).toMatch(/Run Evaluation|runEvaluation|run.*eval/i);
    });
  });

  describe("B — Deals list shows evaluation outcome column/badge", () => {
    let src: string;
    beforeAll(() => { src = read("client/src/pages/Deals.tsx"); });

    it("B1: uwPolicy.getLatestEvaluation or a batch evaluation query is called", () => {
      expect(src).toMatch(/uwPolicy\.(getLatest|latestEval|getEvaluation|listEvaluations|batchEval)/);
    });

    it("B2: evaluation outcome is rendered per deal row", () => {
      const block = section(src, "uwPolicy", 2000);
      expect(block).toMatch(/approve|conditional|decline|Approved|Conditional|Declined|evaluation/i);
    });
  });

  describe("C — uwPolicy router has getLatestEvaluation procedure", () => {
    let routerSrc: string;
    beforeAll(() => { routerSrc = read("server/routers/uwPolicy.ts"); });

    it("C1: getLatestEvaluation procedure is defined", () => {
      expect(routerSrc).toMatch(/getLatestEvaluation\s*:|latestEval\s*:|getEvaluation\s*:/);
    });

    it("C2: getLatestEvaluation accepts a dealId and returns outcome", () => {
      const block = section(routerSrc, "getLatestEvaluation", 800);
      expect(block).toMatch(/dealId/);
    });
  });
});
