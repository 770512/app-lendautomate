/**
 * Ask AI Header Search Bar — Navigation Fix Tests
 *
 * Verifies:
 * A. AppLayout imports useCopilotQuery and navigates to /copilot-search?q= on pendingQuery
 * B. CopilotSearch reads ?q= URL param on mount and pre-fills the query state
 * C. SimpleSearchBar calls submitQuery (not navigate directly)
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "..");

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

// ─── A. AppLayout navigation ──────────────────────────────────────────────────
describe("A. AppLayout — navigates to /copilot-search on pendingQuery", () => {
  const layout = read("client/src/components/AppLayout.tsx");

  it("A1: imports useCopilotQuery", () => {
    expect(layout).toContain("useCopilotQuery");
  });

  it("A2: destructures pendingQuery and setPendingQuery from useCopilotQuery", () => {
    expect(layout).toContain("pendingQuery");
    expect(layout).toContain("setPendingQuery");
  });

  it("A3: navigates to /copilot-search?q= with encoded query", () => {
    expect(layout).toContain("/copilot-search?q=");
    expect(layout).toContain("encodeURIComponent");
  });

  it("A4: clears pendingQuery after navigation (setPendingQuery(null))", () => {
    expect(layout).toContain("setPendingQuery(null)");
  });

  it("A5: navigation is inside a useEffect that depends on pendingQuery", () => {
    expect(layout).toContain("}, [pendingQuery])");
  });
});

// ─── B. CopilotSearch — reads ?q= on mount ────────────────────────────────────
describe("B. CopilotSearch — pre-fills query from ?q= URL param", () => {
  const page = read("client/src/pages/CopilotSearch.tsx");

  it("B1: imports useSearch from wouter", () => {
    expect(page).toContain("useSearch");
  });

  it("B2: reads q param from URLSearchParams", () => {
    expect(page).toContain("URLSearchParams");
    expect(page).toContain(".get(\"q\")");
  });

  it("B3: initialises query state with the URL param value", () => {
    expect(page).toContain("initialQuery");
    expect(page).toContain("useState(initialQuery)");
  });
});

// ─── C. SimpleSearchBar — calls submitQuery ───────────────────────────────────
describe("C. SimpleSearchBar — calls submitQuery on submit", () => {
  const bar = read("client/src/components/SimpleSearchBar.tsx");

  it("C1: imports useCopilotQuery", () => {
    expect(bar).toContain("useCopilotQuery");
  });

  it("C2: calls submitQuery with the query string", () => {
    expect(bar).toContain("submitQuery(query)");
  });

  it("C3: does NOT navigate directly (navigation is handled by AppLayout)", () => {
    expect(bar).not.toContain("useLocation");
    expect(bar).not.toContain("navigate(");
  });
});
