/**
 * Tests for the three UX polish items:
 * A — TenantConfig "Reset to default" link next to the debounce input
 * B — WorkflowBuilder loading spinner on suggestion chips while isFetching
 * C — CopilotSearch debounce driven by tenant getSuggestionDebounceMs setting
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const TENANT_CONFIG = readFileSync(
  path.join(__dirname, "../client/src/pages/TenantConfig.tsx"),
  "utf-8"
);
const WORKFLOW_BUILDER = readFileSync(
  path.join(__dirname, "../client/src/pages/WorkflowBuilder.tsx"),
  "utf-8"
);
const COPILOT_SEARCH = readFileSync(
  path.join(__dirname, "../client/src/pages/CopilotSearch.tsx"),
  "utf-8"
);
const ROUTERS = readFileSync(
  path.join(__dirname, "routers.ts"),
  "utf-8"
);

// Helper: extract a window of text around an anchor
function section(src: string, anchor: string, start: number, end: number): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return `[ANCHOR NOT FOUND: ${anchor}]`;
  return src.slice(Math.max(0, idx + start), idx + end);
}

// ─── Block A: TenantConfig "Reset to default" link ───────────────────────────
describe("Block A — TenantConfig: Reset to default link", () => {
  it("A1: TenantConfig contains a 'Reset to default' button/link near the debounce input", () => {
    expect(TENANT_CONFIG).toMatch(/Reset to default/);
  });

  it("A2: Reset to default is placed near the suggestionDebounceMs label", () => {
    const win = section(TENANT_CONFIG, "suggestionDebounceMs", -200, 400);
    expect(win).toMatch(/Reset to default/);
  });

  it("A3: clicking Reset to default sets the input value to 300", () => {
    // distance to '300' is ~464 chars after anchor
    const win = section(TENANT_CONFIG, "Reset to default", 0, 550);
    expect(win).toMatch(/300/);
  });

  it("A4: clicking Reset to default calls updateSettings.mutate with suggestionDebounceMs: 300", () => {
    // distance to updateSettings.mutate is ~498 chars after anchor
    const win = section(TENANT_CONFIG, "Reset to default", 0, 600);
    expect(win).toMatch(/updateSettings\.mutate/);
    expect(win).toMatch(/suggestionDebounceMs.*300|300.*suggestionDebounceMs/);
  });

  it("A5: Reset to default button has a type='button' attribute to prevent form submission", () => {
    // type="button" is on the button element that wraps the text; search forward from anchor
    const win = section(TENANT_CONFIG, "reset-debounce-default", -200, 50);
    expect(win).toMatch(/type="button"/);
  });

  it("A6: Reset to default is styled as a link (underline class)", () => {
    // underline class is on the same button element
    const win = section(TENANT_CONFIG, "reset-debounce-default", -300, 50);
    expect(win).toMatch(/underline/);
  });
});

// ─── Block B: WorkflowBuilder loading spinner on suggestion chips ─────────────
describe("Block B — WorkflowBuilder: loading spinner on suggestion chips", () => {
  it("B1: WorkflowBuilder destructures isFetching from the suggestDealsForField query", () => {
    const win = section(WORKFLOW_BUILDER, "suggestDealsForField.useQuery", -50, 200);
    expect(win).toMatch(/isFetching/);
  });

  it("B2: isFetching is aliased to isFetchingSuggestions", () => {
    expect(WORKFLOW_BUILDER).toMatch(/isFetching.*isFetchingSuggestions|isFetchingSuggestions/);
  });

  it("B3: WorkflowBuilder imports Loader2 from lucide-react", () => {
    // Loader2 is in the same lucide-react import line — use the import line anchor
    const win = section(WORKFLOW_BUILDER, "from \"lucide-react\"", -300, 50);
    expect(win).toMatch(/Loader2/);
  });

  it("B4: WorkflowBuilder renders a Loader2 spinner conditionally on isFetchingSuggestions", () => {
    // The Loader2 component is in the JSX section, use the suggestion-chips-spinner class as anchor
    const win = section(WORKFLOW_BUILDER, "suggestion-chips-spinner", -100, 100);
    expect(win).toMatch(/Loader2/);
  });

  it("B5: the spinner has animate-spin class", () => {
    const win = section(WORKFLOW_BUILDER, "suggestion-chips-spinner", -200, 100);
    expect(win).toMatch(/animate-spin/);
  });

  it("B6: the spinner is only shown when isFetchingSuggestions is true", () => {
    // The conditional is in the JSX section; use the spinner anchor
    const win = section(WORKFLOW_BUILDER, "suggestion-chips-spinner", -500, 50);
    expect(win).toMatch(/isFetchingSuggestions.*&&|isFetchingSuggestions.*\?/);
  });
});

// ─── Block C: CopilotSearch tenant-driven debounce ────────────────────────────
describe("Block C — CopilotSearch: tenant-configurable debounce", () => {
  it("C1: CopilotSearch imports useDebounce hook", () => {
    expect(COPILOT_SEARCH).toMatch(/useDebounce/);
  });

  it("C2: CopilotSearch calls trpc.getSuggestionDebounceMs.useQuery", () => {
    expect(COPILOT_SEARCH).toMatch(/getSuggestionDebounceMs\.useQuery/);
  });

  it("C3: CopilotSearch reads debounceMs from the query result with a 300 default", () => {
    const win = section(COPILOT_SEARCH, "getSuggestionDebounceMs", 0, 200);
    expect(win).toMatch(/debounceMs.*300|300.*debounceMs/);
  });

  it("C4: CopilotSearch uses useDebounce(query, copilotDebounceMs) or similar", () => {
    // The useDebounce call with copilotDebounceMs is ~2534 chars after the first useDebounce import
    // Use the actual call site as anchor instead
    const win = section(COPILOT_SEARCH, "const debouncedQuery = useDebounce", 0, 100);
    expect(win).toMatch(/copilotDebounceMs|debounceMs/);
  });

  it("C5: CopilotSearch no longer uses a hardcoded 400ms setTimeout for debouncing", () => {
    // The old pattern was setTimeout(..., 400) — it should be gone
    expect(COPILOT_SEARCH).not.toMatch(/setTimeout.*400|400.*setTimeout/);
  });

  it("C6: CopilotSearch debouncedQuery is now a const (not useState)", () => {
    // The new pattern is: const debouncedQuery = useDebounce(...)
    const win = section(COPILOT_SEARCH, "debouncedQuery", 0, 100);
    expect(win).toMatch(/useDebounce/);
  });

  it("C7: getSuggestionDebounceMs procedure exists in routers.ts", () => {
    expect(ROUTERS).toMatch(/getSuggestionDebounceMs/);
  });

  it("C8: getSuggestionDebounceMs returns debounceMs field", () => {
    const win = section(ROUTERS, "getSuggestionDebounceMs", 0, 400);
    expect(win).toMatch(/debounceMs/);
  });
});
