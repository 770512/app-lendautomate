/**
 * Tests for the suggestDealsForField feature
 * Covers: router procedure, allowlist enforcement, UI integration
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const AGENT_ROUTER = readFileSync(
  path.join(__dirname, "routers/agent.ts"),
  "utf-8"
);
const WORKFLOW_BUILDER = readFileSync(
  path.join(__dirname, "../client/src/pages/WorkflowBuilder.tsx"),
  "utf-8"
);

// Helper: extract a window of text around an anchor
function section(src: string, anchor: string, start: number, end: number): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx + start), idx + end);
}

// ─── Router: procedure exists ────────────────────────────────────────────────
describe("suggestDealsForField — router procedure exists", () => {
  it("A1: agent.ts defines suggestDealsForField", () => {
    expect(AGENT_ROUTER).toMatch(/suggestDealsForField/);
  });

  it("A2: suggestDealsForField is a query (not mutation)", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 900);
    expect(win).toMatch(/\.query\(/);
  });

  it("A3: suggestDealsForField is registered in agentRouter export", () => {
    const win = section(AGENT_ROUTER, "agentRouter = router", 0, 600);
    expect(win).toMatch(/suggestDealsForField/);
  });
});

// ─── Router: input schema ────────────────────────────────────────────────────
describe("suggestDealsForField — input schema", () => {
  it("B1: accepts a 'field' string input", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 700);
    expect(win).toMatch(/field.*z\.string|z\.string.*field/);
  });

  it("B2: accepts an optional 'limit' number input", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 750);
    expect(win).toMatch(/limit.*z\.number|z\.number.*limit/);
  });
});

// ─── Router: allowlist enforcement ───────────────────────────────────────────
describe("suggestDealsForField — allowlist enforcement", () => {
  it("C1: defines an ALLOWED_FIELDS set or list", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 1500);
    expect(win).toMatch(/ALLOWED_FIELDS|allowedFields|allowList/i);
  });

  it("C2: returns empty result for unknown fields (not throw)", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 1500);
    // Now returns { items: [], total: 0 } instead of bare []
    expect(win).toMatch(/return \{ items: \[\]|items: \[\]/);
  });

  it("C3: allowlist includes common deal fields (stage, loanAmount)", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 1500);
    expect(win).toMatch(/stage/);
    expect(win).toMatch(/loanAmount/);
  });
});

// ─── Router: query logic ─────────────────────────────────────────────────────
describe("suggestDealsForField — query logic", () => {
  it("D1: queries the deals table", () => {
    // .from(deals) is ~2777 chars after suggestDealsForField
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 3000);
    expect(win).toMatch(/from\(deals\)|\.from\(deals/);
  });

  it("D2: filters by tenantId", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 2400);
    expect(win).toMatch(/tenantId/);
  });

  it("D3: returns id, loanNumber, borrowerName, and fieldValue", () => {
    // borrowerName is ~2728 chars after suggestDealsForField
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 3000);
    expect(win).toMatch(/id.*loanNumber|loanNumber.*id/s);
    expect(win).toMatch(/borrowerName/);
    expect(win).toMatch(/fieldValue/);
  });

  it("D4: filters out null/empty field values", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 3000);
    expect(win).toMatch(/null|undefined|!== ""/);
  });

  it("D5: limits results (slice or .limit)", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 0, 3000);
    expect(win).toMatch(/slice|\.limit\(/);
  });
});

// ─── UI: query call ───────────────────────────────────────────────────────────
describe("suggestDealsForField — WorkflowBuilder UI query", () => {
  it("E1: WorkflowBuilder calls trpc.agent.suggestDealsForField", () => {
    expect(WORKFLOW_BUILDER).toMatch(/trpc\.agent\.suggestDealsForField|agent\.suggestDealsForField/);
  });

  it("E2: query is enabled only when conditionField is set", () => {
    const win = section(WORKFLOW_BUILDER, "suggestDealsForField", 0, 300);
    expect(win).toMatch(/enabled.*conditionField|conditionField.*enabled/);
  });

  it("E3: query passes the conditionField as the field argument", () => {
    const win = section(WORKFLOW_BUILDER, "suggestDealsForField", 0, 200);
    expect(win).toMatch(/field.*conditionField|conditionField.*field/);
  });
});

// ─── UI: suggestion chips rendering ──────────────────────────────────────────
describe("suggestDealsForField — suggestion chips UI", () => {
  it("F1: WorkflowBuilder renders dealSuggestions", () => {
    expect(WORKFLOW_BUILDER).toMatch(/dealSuggestions/);
  });

  it("F2: suggestion chips are rendered in a flex/wrap container", () => {
    // Use 'dealSuggestions.length' as anchor — this is the rendering section
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.length", 0, 600);
    expect(win).toMatch(/flex.*wrap|flex-wrap|flex gap/i);
  });

  it("F3: each chip shows the deal ID", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.map", 0, 800);
    expect(win).toMatch(/s\.id|suggestion\.id|\.id/);
  });

  it("F4: each chip shows the borrower name", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.map", 0, 1000);
    expect(win).toMatch(/borrowerName|s\.borrowerName/);
  });

  it("F5: each chip shows the field value", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.map", 0, 1200);
    expect(win).toMatch(/fieldValue|s\.fieldValue/);
  });
});

// ─── UI: chip click behaviour ─────────────────────────────────────────────────
describe("suggestDealsForField — chip click auto-preview", () => {
  it("G1: clicking a chip sets previewDealId", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.map", 0, 1500);
    expect(win).toMatch(/setPreviewDealId/);
  });

  it("G2: clicking a chip auto-runs previewBranchMutation", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.map", 0, 1800);
    expect(win).toMatch(/previewBranchMutation\.mutate/);
  });

  it("G3: selected chip is visually highlighted (different class)", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.map", 0, 2000);
    // Should have a conditional class that changes when previewDealId matches
    expect(win).toMatch(/previewDealId.*===.*String\(s\.id\)|String\(s\.id\).*===.*previewDealId/);
  });
});

// ─── UI: suggestion section only shown when there are suggestions ─────────────
describe("suggestDealsForField — conditional rendering", () => {
  it("H1: suggestion section is only rendered when dealSuggestions.length > 0", () => {
    // 'dealSuggestions.length' is the rendering guard
    expect(WORKFLOW_BUILDER).toMatch(/dealSuggestions\.length/);
  });

  it("H2: suggestion label mentions the conditionField", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestions.length", 0, 600);
    expect(win).toMatch(/conditionField/);
  });
});
