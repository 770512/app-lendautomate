/**
 * UX Round 5R — Help Panel Copy Section Link
 *
 * UX-69: "Copy link" button on each search result that copies a deep-link
 *         URL (origin + route + #section-slug) to the clipboard.
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const HELP_PANEL_PATH = path.join(ROOT, "client/src/components/HelpPanel.tsx");

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

// ─── UX-69: Copy Section Link ─────────────────────────────────────────────────

describe("UX-69: Copy link button on search results", () => {
  it("HelpPanel defines a slugify utility function", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function slugify(title: string): string");
  });

  it("slugify converts spaces to hyphens and lowercases the title", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain(".replace(/\\s+/g, \"-\")");
    expect(src).toContain(".toLowerCase()");
  });

  it("slugify strips non-alphanumeric characters", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("replace(/[^a-z0-9\\s-]/g, \"\")");
  });

  it("copyLinkToSection accepts an optional route parameter for cross-page links", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("function copyLinkToSection(sectionTitle: string, route?: string)");
  });

  it("copyLinkToSection builds a hash-based URL using slugify", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const slug = slugify(sectionTitle)");
    expect(src).toContain("const url = `${window.location.origin}${targetRoute}#${slug}`");
  });

  it("copyLinkToSection falls back to current location when route is omitted", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const targetRoute = route ?? location");
  });

  it("HelpPanel tracks a copiedSection state variable", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const [copiedSection, setCopiedSection] = useState<string | null>(null)");
  });

  it("copyLinkToSection sets copiedSection to the route#slug key on success", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("const key = `${targetRoute}#${slug}`");
    expect(src).toContain("setCopiedSection(key)");
  });

  it("copiedSection auto-resets after 2 seconds", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("setTimeout(() => setCopiedSection");
    expect(src).toContain("2000");
  });

  it("HelpPanel imports CheckCheck icon from lucide-react for copy-success state", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("CheckCheck,");
  });

  it("Current-page accordion copy button shows CheckCheck when section is copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("? <CheckCheck className=\"w-3.5 h-3.5\" />");
  });

  it("Current-page accordion copy button shows Link2 when not copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain(": <Link2 className=\"w-3.5 h-3.5\" />}");
  });

  it("Current-page accordion copy button turns green when copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("text-green-500");
  });

  it("Current-page accordion copy button is hidden until hover (opacity-0 / group-hover)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("group-hover/item:opacity-100");
  });

  it("Global search result rows are wrapped in a group/gresult div for hover detection", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("group/gresult");
  });

  it("Global search result copy button calls copyLinkToSection with the page route", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("copyLinkToSection(s.title, pg.route)");
  });

  it("Global search result copy button shows CheckCheck when that section is copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("? <CheckCheck className=\"w-3 h-3\" />");
  });

  it("Global search result copy button shows Link2 when not copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain(": <Link2 className=\"w-3 h-3\" />}");
  });

  it("Global search result copy button is hidden until hover (group-hover/gresult)", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("group-hover/gresult:opacity-100");
  });

  it("Copy button has accessible aria-label that changes when copied", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("aria-label={isCopied ? \"Link copied!\" : \"Copy link to this section\"}");
  });

  it("Copy button title changes to 'Link copied!' when in copied state", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("title={isCopied ? \"Link copied!\" : \"Copy link to this section\"}");
  });

  it("copyLinkToSection shows a toast on success with paste instruction", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("paste it in Slack or email");
  });

  it("copyLinkToSection shows an error toast on clipboard failure", () => {
    const src = readFile(HELP_PANEL_PATH);
    expect(src).toContain("toast.error(\"Could not copy link\")");
  });
});
