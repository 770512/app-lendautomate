/**
 * UX Round 5S — Help Panel Hash-Scroll on Page Load
 *
 * UX-70: When a URL contains a #section-slug hash, the Help Panel should
 *         auto-open, expand the matching accordion item, and scroll it into view.
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const HELP_PANEL_PATH = path.join(ROOT, "client/src/components/HelpPanel.tsx");
const APP_LAYOUT_PATH = path.join(ROOT, "client/src/components/AppLayout.tsx");
const ACCORDION_PATH = path.join(ROOT, "client/src/components/ui/accordion.tsx");

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-70: Hash-Scroll on Page Load ─────────────────────────────────────────

describe("UX-70: Hash-scroll on page load", () => {
  // ── AppLayout: hash detection ──────────────────────────────────────────────
  it("AppLayout reads window.location.hash on mount", () => {
    const src = readFile(APP_LAYOUT_PATH);
    expect(src).toContain("window.location.hash");
  });

  it("AppLayout strips the leading # from the hash before passing to openHelpWithSection", () => {
    const src = readFile(APP_LAYOUT_PATH);
    expect(src).toContain("window.location.hash.slice(1)");
  });

  it("AppLayout calls openHelpWithSection with the raw hash slug", () => {
    const src = readFile(APP_LAYOUT_PATH);
    expect(src).toContain("openHelpWithSection(hash)");
  });

  it("AppLayout still handles legacy ?section= query param (exact title)", () => {
    const src = readFile(APP_LAYOUT_PATH);
    expect(src).toContain("params.get(\"section\")");
    expect(src).toContain("openHelpWithSection(decodeURIComponent(sectionParam))");
  });

  it("AppLayout returns early after handling ?section= so hash is not also processed", () => {
    const src = readFile(APP_LAYOUT_PATH);
    // The return; after ?section= handling ensures mutual exclusivity
    const sectionBlock = src.match(/if \(sectionParam\) \{[\s\S]*?return;[\s\S]*?\}/);
    expect(sectionBlock).not.toBeNull();
  });

  // ── HelpPanel: slug resolution ─────────────────────────────────────────────
  it("HelpPanel exports HELP_CONTENT so it can be used for slug resolution", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("export const HELP_CONTENT");
  });

  it("HelpPanel exports slugify so it can be reused for resolution", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("export function slugify");
  });

  it("HelpPanel defines resolvedInitialSection memo that resolves slug to title", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const resolvedInitialSection = useMemo<string | null>");
  });

  it("resolvedInitialSection tries exact title match first (legacy ?section= support)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("pageHelp.sections.find((s) => s.title === ctxInitialSection)");
  });

  it("resolvedInitialSection falls back to slug match for new #hash links", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("pageHelp.sections.find(");
    expect(src).toContain("slugify(s.title) === ctxInitialSection");
  });

  it("resolvedInitialSection returns the raw value when no match is found (graceful fallback)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("return bySlug ? bySlug.title : ctxInitialSection");
  });

  // ── HelpPanel: DOM ref map ─────────────────────────────────────────────────
  it("HelpPanel maintains a sectionItemRefs Map for DOM scroll targets", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const sectionItemRefs = useRef<Map<string, HTMLDivElement>>(new Map())");
  });

  it("AccordionItem receives a ref callback that registers the element in sectionItemRefs", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("sectionItemRefs.current.set(section.title, el");
  });

  it("AccordionItem ref callback cleans up the entry when the element unmounts", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("sectionItemRefs.current.delete(section.title)");
  });

  // ── HelpPanel: scroll useEffect ────────────────────────────────────────────
  it("HelpPanel has a useEffect that triggers scroll when open and resolvedInitialSection are set", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("if (!open || !resolvedInitialSection) return");
  });

  it("HelpPanel calls scrollIntoView on the resolved section element", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("el.scrollIntoView({ behavior: \"smooth\", block: \"start\" })");
  });

  it("HelpPanel delays the scroll by 350 ms to let the Sheet animation complete", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("350");
    // Scroll timer uses setTimeout
    expect(src).toContain("const timer = setTimeout(() => {");
  });

  it("HelpPanel clears the scroll timer on cleanup to avoid memory leaks", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("return () => clearTimeout(timer)");
  });

  it("Accordion defaultValue uses resolvedInitialSection (not raw ctxInitialSection)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("...(resolvedInitialSection ? [resolvedInitialSection] : [])");
  });

  // ── AccordionItem: forwardRef ──────────────────────────────────────────────
  it("AccordionItem is wrapped with React.forwardRef to support scroll refs", () => {
    const src = readFile(ACCORDION_PATH);
    expect(src).toContain("React.forwardRef<");
    expect(src).toContain("AccordionPrimitive.Item");
  });

  it("AccordionItem passes the forwarded ref to AccordionPrimitive.Item", () => {
    const src = readFile(ACCORDION_PATH);
    expect(src).toContain("ref={ref}");
  });

  it("AccordionItem has a displayName set for React DevTools", () => {
    const src = readFile(ACCORDION_PATH);
    expect(src).toContain("AccordionItem.displayName = \"AccordionItem\"");
  });
});
