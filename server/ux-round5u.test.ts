/**
 * UX Round 5U — Help Panel Power Features
 *
 * UX-74: Pinned/starred sections — star any section, persist in localStorage, show Pinned group at top
 * UX-75: Search result count badge on Guide tab label when search is active
 * UX-76: Keyboard navigation for recent search chips (arrow keys + Delete)
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const HELP_PANEL_PATH = path.join(ROOT, "client/src/components/HelpPanel.tsx");

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-74: Pinned / starred sections ────────────────────────────────────────

describe("UX-74: Pinned/starred sections", () => {
  it("defines PINNED_SECTIONS_KEY localStorage constant", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("PINNED_SECTIONS_KEY");
    expect(src).toContain("help_panel_pinned_sections");
  });

  it("loadPinnedSectionsLocal reads from localStorage and parses JSON array", () => {
    const src = readFile(HELP_PANEL_PATH);
    // Function was renamed to loadPinnedSectionsLocal to avoid naming conflict with server sync
    expect(src).toContain("function loadPinnedSectionsLocal");
    expect(src).toContain("localStorage.getItem(PINNED_SECTIONS_KEY)");
  });

  it("loadPinnedSectionsLocal returns empty array on parse error", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function loadPinnedSectionsLocal");
    // Graceful fallback in catch block
    const catchIdx = src.indexOf("function loadPinnedSectionsLocal");
    const snippet = src.slice(catchIdx, catchIdx + 300);
    expect(snippet).toContain("} catch {");
    expect(snippet).toContain("return []");
  });

  it("savePinnedSectionsLocal writes to localStorage as JSON", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function savePinnedSectionsLocal");
    expect(src).toContain("localStorage.setItem(PINNED_SECTIONS_KEY, JSON.stringify(pins))");
  });

  it("pinnedSections state is initialized lazily from localStorage", () => {
    const src = readFile(HELP_PANEL_PATH);
    // State initialized with local loader function
    expect(src).toContain("useState<string[]>(() => loadPinnedSectionsLocal())");
  });

  it("makePinKey creates a composite key from route and section title", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function makePinKey(route: string, sectionTitle: string)");
    expect(src).toContain("`${route}::${sectionTitle}`");
  });

  it("isSectionPinned checks if the composite key exists in pinnedSections", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function isSectionPinned(route: string, sectionTitle: string)");
    expect(src).toContain("pinnedSections.includes(makePinKey(route, sectionTitle))");
  });

  it("togglePinSection adds the key when not pinned", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function togglePinSection(route: string, sectionTitle: string)");
    expect(src).toContain("prev.includes(key)");
    expect(src).toContain("prev.filter((k) => k !== key)");
    expect(src).toContain("[...prev, key]");
  });

  it("togglePinSection persists the new pin list to localStorage", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("savePinnedSections(next)");
  });

  it("pinnedForPage derives pinned sections for the current route", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const pinnedForPage = useMemo(");
    expect(src).toContain("isSectionPinned(location, s.title)");
  });

  it("Pinned group is only shown when not searching and pinnedForPage is non-empty", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("!search.trim() && pinnedForPage.length > 0");
  });

  it("Pinned group header shows a filled amber Star icon", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("fill-amber-500");
    expect(src).toContain("Pinned");
  });

  it("pinned accordion items have amber border styling", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("border-amber-200/60");
  });

  it("Unpin button in pinned group calls togglePinSection with StarOff icon", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<StarOff className=\"w-3.5 h-3.5\" />");
    expect(src).toContain("Unpin this section");
  });

  it("star button on regular accordion items calls togglePinSection", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("togglePinSection(location, section.title)");
  });

  it("star button shows filled star when section is already pinned", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("<Star className=\"w-3.5 h-3.5 fill-amber-500\" />");
  });

  it("star button calls e.stopPropagation to prevent accordion toggle", () => {
    const src = readFile(HELP_PANEL_PATH);
    // There should be at least two stopPropagation calls (star + copy-link)
    const count = (src.match(/e\.stopPropagation\(\)/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(2);
  });
});

// ─── UX-75: Search result count badge ────────────────────────────────────────

describe("UX-75: Search result count badge on Guide tab", () => {
  it("count badge is only shown when search.trim() is non-empty", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("{search.trim() && (");
  });

  it("count badge sums filteredSections and globalResults", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("filteredSections.length + globalResults.length");
  });

  it("count badge is placed inside the Guide TabsTrigger", () => {
    const src = readFile(HELP_PANEL_PATH);
    // Find the Guide trigger block and confirm the badge is within it
    const guideIdx = src.indexOf("value=\"guide\"");
    const nextTriggerIdx = src.indexOf("value=\"videos\"");
    const guideBlock = src.slice(guideIdx, nextTriggerIdx);
    expect(guideBlock).toContain("filteredSections.length + globalResults.length");
  });

  it("count badge uses the same pill style as the Videos and What's New badges", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("rounded-full bg-primary/15 text-primary text-[10px] font-bold");
  });
});

// ─── UX-76: Keyboard navigation for chips ────────────────────────────────────

describe("UX-76: Keyboard navigation for recent search chips", () => {
  it("focusedChipIndex state is initialized to -1 (no chip focused)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("useState<number>(-1)");
  });

  it("chipRefs holds an array of button refs for programmatic focus", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("chipRefs = useRef<(HTMLButtonElement | null)[]>([])");
  });

  it("handleChipsKeyDown is defined and handles ArrowRight", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function handleChipsKeyDown");
    expect(src).toContain("e.key === \"ArrowRight\"");
  });

  it("handleChipsKeyDown handles ArrowLeft", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("e.key === \"ArrowLeft\"");
  });

  it("handleChipsKeyDown handles Delete key to remove focused chip", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("e.key === \"Delete\"");
    expect(src).toContain("e.key === \"Backspace\"");
  });

  it("handleChipsKeyDown handles Escape to return focus to search input", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("e.key === \"Escape\"");
    expect(src).toContain("searchRef.current?.focus()");
  });

  it("chips container has role=group and aria-label for accessibility", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("role=\"group\"");
    expect(src).toContain("aria-label=\"Recent searches\"");
  });

  it("chips container has onKeyDown wired to handleChipsKeyDown", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("onKeyDown={handleChipsKeyDown}");
  });

  it("each chip button has a ref callback that stores it in chipRefs", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("ref={(el) => { chipRefs.current[idx] = el; }}");
  });

  it("each chip button has onFocus that sets focusedChipIndex", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("onFocus={() => setFocusedChipIndex(idx)}");
  });

  it("each chip button has onBlur that resets focusedChipIndex to -1", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("onBlur={() => setFocusedChipIndex(-1)}");
  });

  it("each chip button has an accessible aria-label", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("aria-label={`Search for ${q}`}");
  });

  it("ArrowRight wraps around from last chip to first", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("focusedChipIndex < last ? focusedChipIndex + 1 : 0");
  });

  it("ArrowLeft wraps around from first chip to last", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("focusedChipIndex > 0 ? focusedChipIndex - 1 : last");
  });
});
