/**
 * UX Round 5T — Help Panel Triple Improvement
 *
 * UX-71: Recent searches — persist last 5 queries in localStorage and show as chips
 * UX-72: Copy link on all accordion items (not just search results)
 * UX-73: Hash-aware navigation for global results "Go to page" links
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const HELP_PANEL_PATH = path.join(ROOT, "client/src/components/HelpPanel.tsx");

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-71: Recent searches ───────────────────────────────────────────────────

describe("UX-71: Recent searches in Help Panel", () => {
  it("defines RECENT_SEARCHES_KEY localStorage key constant", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("RECENT_SEARCHES_KEY");
    expect(src).toContain("help_panel_recent_searches");
  });

  it("caps recent searches at MAX_RECENT = 5", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("MAX_RECENT = 5");
  });

  it("loadRecentSearches reads from localStorage and parses JSON", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function loadRecentSearches()");
    expect(src).toContain("localStorage.getItem(RECENT_SEARCHES_KEY)");
    expect(src).toContain("JSON.parse(raw)");
  });

  it("loadRecentSearches returns empty array on parse error (graceful fallback)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("} catch {");
    expect(src).toContain("return []");
  });

  it("saveRecentSearches writes to localStorage as JSON", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function saveRecentSearches");
    expect(src).toContain("localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(");
  });

  it("recentSearches state is initialized from localStorage via lazy initializer", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("useState<string[]>(() => loadRecentSearches())");
  });

  it("addRecentSearch deduplicates and prepends the new query", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function addRecentSearch(query: string)");
    expect(src).toContain("prev.filter((s) => s !== q)");
  });

  it("addRecentSearch trims whitespace and ignores empty strings", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const q = query.trim()");
    expect(src).toContain("if (!q) return");
  });

  it("removeRecentSearch filters out the specified query and persists", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function removeRecentSearch(query: string)");
    expect(src).toContain("prev.filter((s) => s !== query)");
    expect(src).toContain("saveRecentSearches(updated)");
  });

  it("clearRecentSearches empties state and removes localStorage key", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function clearRecentSearches()");
    expect(src).toContain("localStorage.removeItem(RECENT_SEARCHES_KEY)");
  });

  it("search Input calls addRecentSearch on Enter key", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("e.key === \"Enter\" && search.trim()");
    expect(src).toContain("addRecentSearch(search.trim())");
  });

  it("search Input calls addRecentSearch on blur", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("onBlur={() => { if (search.trim()) addRecentSearch(search.trim()); }}");
  });

  it("recent chips are only shown when search bar is empty", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("!search.trim() && recentSearches.length > 0");
  });

  it("clicking a chip populates the search bar with that query", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("onClick={() => { setSearch(q); trackSearch(q); }}");
  });

  it("each chip has an individual remove button that calls removeRecentSearch", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("removeRecentSearch(q)");
  });

  it("Clear all button calls clearRecentSearches", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("onClick={clearRecentSearches}");
    expect(src).toContain("Clear all");
  });

  it("History icon is used in the Recent label", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<History className=\"w-3 h-3\" />");
    expect(src).toContain("Recent");
  });

  it("X icon is used for the per-chip remove button", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<X className=\"w-2.5 h-2.5\" />");
  });
});

// ─── UX-72: Copy link on all accordion items ─────────────────────────────────

describe("UX-72: Copy link on all accordion items", () => {
  it("copy-link button is present in the current-page accordion (not just search results)", () => {
    const src = readFile(HELP_PANEL_PATH);
    // The button should appear inside the AccordionTrigger for every section
    expect(src).toContain("copyLinkToSection(section.title)");
  });

  it("copy-link button uses group-hover/item to show on hover over any accordion item", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("group-hover/item:opacity-100");
  });

  it("copy-link button shows CheckCheck icon when copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<CheckCheck className=\"w-3.5 h-3.5\" />");
  });

  it("copy-link button shows Link2 icon by default", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<Link2 className=\"w-3.5 h-3.5\" />");
  });

  it("copy-link button calls e.stopPropagation to prevent accordion toggle", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("e.stopPropagation()");
  });
});

// ─── UX-73: Hash-aware navigation for global results ─────────────────────────

describe("UX-73: Hash-aware navigation for global search results", () => {
  it("Go to page button computes a slug from the first matching section title", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const firstSlug = pg.sections[0] ? slugify(pg.sections[0].title) : null");
  });

  it("Go to page button builds target URL as route#slug when a slug is available", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const target = firstSlug ? `${pg.route}#${firstSlug}` : pg.route");
  });

  it("Go to page button navigates to the hash-aware target URL", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("navigate(target)");
  });

  it("Go to page button falls back to plain route when no sections are matched", () => {
    const src = readFile(HELP_PANEL_PATH);
    // The ternary: firstSlug ? `${pg.route}#${firstSlug}` : pg.route
    expect(src).toContain(": pg.route");
  });

  it("Go to page button still clears search and closes panel after navigation", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("setSearch(\"\")");
    expect(src).toContain("onClose()");
  });
});
