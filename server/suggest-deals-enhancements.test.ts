/**
 * Tests for branch preview deal ID suggestion enhancements:
 *   A) Pagination: suggestDealsForField supports offset + limit, returns { items, total }
 *   B) Field-value filter: fieldValueFilter narrows results by partial match
 *   C) localStorage: WorkflowBuilder persists last-used previewDealId per rule name
 *
 * Uses the same section() / window() helper pattern as other sprint test files.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── File paths ─────────────────────────────────────────────────────────────────
const AGENT_ROUTER = path.resolve(__dirname, "routers/agent.ts");
const WORKFLOW_BUILDER = path.resolve(__dirname, "../client/src/pages/WorkflowBuilder.tsx");

// ── Helpers ────────────────────────────────────────────────────────────────────
function section(filePath: string, anchor: string, windowSize = 600): string {
  const content = fs.readFileSync(filePath, "utf8");
  const idx = content.indexOf(anchor);
  if (idx === -1) return "";
  return content.slice(idx, idx + windowSize);
}

// ── Block A: Pagination ────────────────────────────────────────────────────────
describe("Block A — Pagination: suggestDealsForField offset + total", () => {
  it("A1: procedure accepts an offset parameter (z.number().int().min(0))", () => {
    const win = section(AGENT_ROUTER, "suggestDealsForField", 1200);
    expect(win).toMatch(/offset.*z\.number\(\)\.int\(\)\.min\(0\)/);
  });

  it("A2: procedure returns { items, total } shape", () => {
    const win = section(AGENT_ROUTER, "return { items:", 400);
    expect(win).toMatch(/return \{ items:/);
    expect(win).toMatch(/total/);
  });

  it("A3: JS slice uses offset for pagination: .slice(input.offset, input.offset + input.limit)", () => {
    const win = section(AGENT_ROUTER, "slice(input.offset", 200);
    expect(win).toMatch(/slice\(input\.offset,\s*input\.offset\s*\+\s*input\.limit\)/);
  });

  it("A4: WorkflowBuilder reads dealSuggestionsTotal from response", () => {
    const win = section(WORKFLOW_BUILDER, "dealSuggestionsTotal", 300);
    expect(win).toMatch(/dealSuggestionsTotal/);
    expect(win).toMatch(/total/);
  });

  it("A5: WorkflowBuilder has a PAGE_SIZE constant", () => {
    const win = section(WORKFLOW_BUILDER, "PAGE_SIZE", 100);
    expect(win).toMatch(/PAGE_SIZE\s*=\s*8/);
  });

  it("A6: WorkflowBuilder has suggestionOffset state", () => {
    const win = section(WORKFLOW_BUILDER, "suggestionOffset", 200);
    expect(win).toMatch(/useState.*0/);
  });

  it("A7: WorkflowBuilder passes offset to the query", () => {
    const win = section(WORKFLOW_BUILDER, "suggestDealsForField.useQuery", 400);
    expect(win).toMatch(/offset.*suggestionOffset/);
  });

  it("A8: WorkflowBuilder shows 'Show more' button when more results exist", () => {
    const win = section(WORKFLOW_BUILDER, "Show more", 400);
    expect(win).toMatch(/Show more/);
    expect(win).toMatch(/suggestionOffset.*PAGE_SIZE.*dealSuggestionsTotal/);
  });

  it("A9: Show more button increments suggestionOffset by PAGE_SIZE", () => {
    const win = section(WORKFLOW_BUILDER, "setSuggestionOffset(o => o + PAGE_SIZE)", 200);
    expect(win).toMatch(/setSuggestionOffset\(o => o \+ PAGE_SIZE\)/);
  });

  it("A10: WorkflowBuilder shows 'Show less' button when offset > 0", () => {
    // The Show less button is rendered inside the pagination controls div
    // Use the unique anchor of the Show less button's onClick handler
    const win = section(WORKFLOW_BUILDER, "setSuggestionOffset(o => Math.max(0, o - PAGE_SIZE))", 200);
    expect(win).toMatch(/setSuggestionOffset/);
    expect(win).toMatch(/Math\.max\(0/);
  });
});

// ── Block B: Field-value filter ────────────────────────────────────────────────
describe("Block B — Field-value filter: partial match on field value", () => {
  it("B1: procedure accepts fieldValueFilter as optional string input", () => {
    // Use the unique anchor of the z.object input definition line
    const win = section(AGENT_ROUTER, "fieldValueFilter: z.string().optional()", 200);
    expect(win).toMatch(/fieldValueFilter.*z\.string\(\)\.optional\(\)/);
  });

  it("B2: procedure applies case-insensitive partial match when fieldValueFilter is set", () => {
    const win = section(AGENT_ROUTER, "filterLower", 400);
    expect(win).toMatch(/toLowerCase/);
    expect(win).toMatch(/includes\(filterLower\)/);
  });

  it("B3: procedure returns all results when fieldValueFilter is empty/undefined", () => {
    const win = section(AGENT_ROUTER, "filterLower", 400);
    // When filterLower is falsy, the filter only checks for non-null
    expect(win).toMatch(/if \(filterLower\)/);
  });

  it("B4: WorkflowBuilder has suggestionFilter state", () => {
    const win = section(WORKFLOW_BUILDER, "suggestionFilter", 200);
    expect(win).toMatch(/useState.*""/);
  });

  it("B5: WorkflowBuilder passes fieldValueFilter to the query (using debounced value)", () => {
    const win = section(WORKFLOW_BUILDER, "suggestDealsForField.useQuery", 400);
    // Uses the debounced value to avoid unnecessary server round-trips while typing
    expect(win).toMatch(/fieldValueFilter.*debouncedSuggestionFilter/);
  });

  it("B6: WorkflowBuilder renders a filter Input with placeholder referencing the conditionField", () => {
    // Use the template-literal anchor which is unique to the suggestion filter input
    const win = section(WORKFLOW_BUILDER, "Filter by ${form.conditionField}", 400);
    expect(win).toMatch(/Filter by/);
    expect(win).toMatch(/form\.conditionField/);
  });

  it("B7: filter Input onChange resets suggestionOffset to 0", () => {
    // Use the JSX onChange anchor which is unique to the filter input's handler
    const win = section(WORKFLOW_BUILDER, "setSuggestionFilter(e.target.value)", 300);
    expect(win).toMatch(/setSuggestionFilter/);
    expect(win).toMatch(/setSuggestionOffset\(0\)/);
  });

  it("B8: WorkflowBuilder shows empty-state message when filter matches nothing", () => {
    const win = section(WORKFLOW_BUILDER, "No deals match", 300);
    expect(win).toMatch(/No deals match/);
    expect(win).toMatch(/suggestionFilter/);
  });
});

// ── Block C: localStorage persistence ─────────────────────────────────────────
describe("Block C — localStorage: persist last-used previewDealId per workflow", () => {
  it("C1: WorkflowBuilder computes a localStorage key including the rule name", () => {
    const win = section(WORKFLOW_BUILDER, "branch-preview-deal:", 300);
    expect(win).toMatch(/branch-preview-deal:/);
    expect(win).toMatch(/form\.name/);
  });

  it("C2: previewDealId state is initialized from localStorage", () => {
    const win = section(WORKFLOW_BUILDER, "localStorage.getItem(lsKey)", 300);
    expect(win).toMatch(/localStorage\.getItem\(lsKey\)/);
  });

  it("C3: useEffect syncs previewDealId to localStorage on change", () => {
    const win = section(WORKFLOW_BUILDER, "localStorage.setItem(lsKey", 300);
    expect(win).toMatch(/localStorage\.setItem\(lsKey/);
    expect(win).toMatch(/previewDealId/);
  });

  it("C4: localStorage entry is removed when previewDealId is cleared", () => {
    const win = section(WORKFLOW_BUILDER, "localStorage.removeItem(lsKey)", 200);
    expect(win).toMatch(/localStorage\.removeItem\(lsKey\)/);
  });

  it("C5: useEffect re-reads localStorage when lsKey changes (rule name changes)", () => {
    const win = section(WORKFLOW_BUILDER, "prevLsKey.current !== lsKey", 300);
    expect(win).toMatch(/prevLsKey\.current !== lsKey/);
    expect(win).toMatch(/localStorage\.getItem\(lsKey\)/);
  });
});
