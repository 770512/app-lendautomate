/**
 * Tests for suggestion chip polish improvements:
 *   A) Debounce: useDebounce hook exists and WorkflowBuilder uses debouncedSuggestionFilter
 *   B) Sort by updatedAt DESC: suggestDealsForField orders by updatedAt descending
 *   C) localStorage cleanup: deleteRule.onSuccess removes the branch-preview-deal key
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── File paths ─────────────────────────────────────────────────────────────────
const AGENT_ROUTER   = path.resolve(__dirname, "routers/agent.ts");
const WORKFLOW_BUILDER = path.resolve(__dirname, "../client/src/pages/WorkflowBuilder.tsx");
const DEBOUNCE_HOOK  = path.resolve(__dirname, "../client/src/hooks/useDebounce.ts");

// ── Helpers ────────────────────────────────────────────────────────────────────
function section(filePath: string, anchor: string, windowSize = 500): string {
  const content = fs.readFileSync(filePath, "utf8");
  const idx = content.indexOf(anchor);
  if (idx === -1) return "";
  return content.slice(idx, idx + windowSize);
}

// ── Block A: Debounce ──────────────────────────────────────────────────────────
describe("Block A — Debounce: 300ms filter debounce", () => {
  it("A1: useDebounce hook file exists", () => {
    expect(fs.existsSync(DEBOUNCE_HOOK)).toBe(true);
  });

  it("A2: useDebounce hook exports a useDebounce function", () => {
    const content = fs.readFileSync(DEBOUNCE_HOOK, "utf8");
    expect(content).toMatch(/export function useDebounce/);
  });

  it("A3: useDebounce hook uses setTimeout with the delay parameter", () => {
    const content = fs.readFileSync(DEBOUNCE_HOOK, "utf8");
    expect(content).toMatch(/setTimeout/);
    expect(content).toMatch(/delay/);
  });

  it("A4: useDebounce hook clears the timer on cleanup (clearTimeout)", () => {
    const content = fs.readFileSync(DEBOUNCE_HOOK, "utf8");
    expect(content).toMatch(/clearTimeout/);
  });

  it("A5: WorkflowBuilder imports useDebounce from @/hooks/useDebounce", () => {
    const win = section(WORKFLOW_BUILDER, "useDebounce", 200);
    expect(win).toMatch(/useDebounce/);
    expect(win).toMatch(/hooks\/useDebounce/);
  });

  it("A6: WorkflowBuilder creates debouncedSuggestionFilter using the tenant-configured delay", () => {
    const win = section(WORKFLOW_BUILDER, "debouncedSuggestionFilter", 200);
    // Now uses the tenant-driven suggestionDebounceMs variable (from getSuggestionDebounceMs query)
    expect(win).toMatch(/useDebounce\(suggestionFilter,\s*suggestionDebounceMs\)/);
  });

  it("A7: WorkflowBuilder passes debouncedSuggestionFilter (not raw suggestionFilter) to the query", () => {
    const win = section(WORKFLOW_BUILDER, "suggestDealsForField.useQuery", 400);
    expect(win).toMatch(/debouncedSuggestionFilter/);
    // Must NOT pass the raw suggestionFilter directly as fieldValueFilter
    expect(win).not.toMatch(/fieldValueFilter:\s*suggestionFilter/);
  });
});

// ── Block B: Sort by updatedAt DESC ───────────────────────────────────────────
describe("Block B — Sort: most recently updated deals first", () => {
  it("B1: suggestDealsForField selects updatedAt from deals table", () => {
    const win = section(AGENT_ROUTER, "updatedAt: deals.updatedAt", 200);
    expect(win).toMatch(/updatedAt:\s*deals\.updatedAt/);
  });

  it("B2: suggestDealsForField orders by desc(deals.updatedAt)", () => {
    const win = section(AGENT_ROUTER, "orderBy(desc(deals.updatedAt))", 200);
    expect(win).toMatch(/orderBy\(desc\(deals\.updatedAt\)\)/);
  });

  it("B3: the old orderBy(desc(deals.id)) is no longer used in suggestDealsForField", () => {
    // The suggestDealsForField procedure should not order by id anymore
    const content = fs.readFileSync(AGENT_ROUTER, "utf8");
    const procStart = content.indexOf("const suggestDealsForField");
    const procEnd   = content.indexOf("const previewBranch", procStart);
    const procBody  = content.slice(procStart, procEnd);
    // Should not contain orderBy(desc(deals.id)) in this procedure
    expect(procBody).not.toMatch(/orderBy\(desc\(deals\.id\)\)/);
  });

  it("B4: the sort comment mentions 'most recently updated'", () => {
    const win = section(AGENT_ROUTER, "most recently updated", 200);
    expect(win).toMatch(/most recently updated/);
  });
});

// ── Block C: localStorage cleanup on deletion ─────────────────────────────────
describe("Block C — localStorage cleanup: clear key on rule deletion", () => {
  it("C1: deleteRule.onSuccess receives variables (the mutation input)", () => {
    const win = section(WORKFLOW_BUILDER, "deleteRule = trpc.automation.deleteRule.useMutation", 400);
    expect(win).toMatch(/onSuccess.*_data.*variables/);
  });

  it("C2: deleteRule.onSuccess looks up the deleted rule by id from stageRules", () => {
    const win = section(WORKFLOW_BUILDER, "deletedRule", 400);
    expect(win).toMatch(/stageRules\.find/);
    expect(win).toMatch(/variables\.id/);
  });

  it("C3: deleteRule.onSuccess calls localStorage.removeItem with the branch-preview-deal key", () => {
    const win = section(WORKFLOW_BUILDER, "localStorage.removeItem(`branch-preview-deal:", 300);
    expect(win).toMatch(/localStorage\.removeItem\(`branch-preview-deal:/);
    expect(win).toMatch(/deletedRule\.name/);
  });

  it("C4: the removeItem call is guarded by a try/catch block", () => {
    // Use a wider anchor that starts before the try block
    const win = section(WORKFLOW_BUILDER, "if (deletedRule?.name)", 300);
    // The try block should appear before the removeItem call
    const tryIdx = win.indexOf("try");
    const removeIdx = win.indexOf("localStorage.removeItem");
    expect(tryIdx).toBeGreaterThanOrEqual(0);
    expect(removeIdx).toBeGreaterThan(tryIdx);
  });

  it("C5: deleteRule.onSuccess still calls toast.success, refetch, and setDeleteId(null)", () => {
    const win = section(WORKFLOW_BUILDER, "deleteRule = trpc.automation.deleteRule.useMutation", 600);
    expect(win).toMatch(/toast\.success/);
    expect(win).toMatch(/refetch\(\)/);
    expect(win).toMatch(/setDeleteId\(null\)/);
  });
});
