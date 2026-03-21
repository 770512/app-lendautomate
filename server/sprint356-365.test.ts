/**
 * Sprint 356-365: PDF Viewer — Thumbnail Strip Navigation
 *
 * Sprint 356 — thumbnailCanvases state: an array of canvas refs (one per page)
 *   stored in PdfViewer to drive thumbnail rendering.
 * Sprint 357 — renderThumbnail helper: renders a given page number at a fixed
 *   small scale (≤ 100px wide) onto a thumbnail canvas element.
 * Sprint 358 — renderAllThumbnails: on document load, iterates pages 1..numPages
 *   and calls renderThumbnail for each, populating the thumbnail strip.
 * Sprint 359 — showThumbnails state: boolean (default true) controlling sidebar
 *   visibility; toggled by a collapse/expand button.
 * Sprint 360 — ThumbnailSidebar sub-component: renders a scrollable column of
 *   thumbnail canvases with page-number labels below each.
 * Sprint 361 — clicking a thumbnail sets currentPage to that page number.
 * Sprint 362 — active thumbnail highlighted: the thumbnail for currentPage gets
 *   a ring or border accent to indicate the active page.
 * Sprint 363 — collapse toggle button: renders a button (e.g. "‹" / "›") that
 *   toggles showThumbnails; aria-label "Toggle thumbnail sidebar".
 * Sprint 364 — ThumbnailSidebar hidden when showThumbnails === false.
 * Sprint 365 — PdfViewer layout: when showThumbnails is true the sidebar and
 *   main canvas are laid out side-by-side (flex-row or grid).
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const panelPath = path.resolve(
  __dirname,
  "../client/src/components/DocIngestionPanel.tsx"
);
const panelSrc = fs.readFileSync(panelPath, "utf8");

/** Extract a window of text starting at the first occurrence of `anchor`. */
function section(src: string, anchor: string, before = 0, after = 1200): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Sprint 356 ───────────────────────────────────────────────────────────────
describe("Sprint 356: thumbnailCanvases state in PdfViewer", () => {
  it("A1 — Sprint 356 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 356");
  });
  it("B1 — thumbnailCanvases or thumbnailRefs state is declared in PdfViewer", () => {
    const win = section(panelSrc, "Sprint 356", 0, 800);
    expect(win).toMatch(/thumbnailCanvas(es)?|thumbnailRef(s)?|thumbCanvas(es)?/i);
  });
  it("B2 — the thumbnail state is an array (useRef or useState with array)", () => {
    const win = section(panelSrc, "Sprint 356", 0, 3300);
    expect(win).toMatch(/\[\]|Array|useRef.*\[\]|useState.*\[\]/);
  });
});

// ─── Sprint 357 ───────────────────────────────────────────────────────────────
describe("Sprint 357: renderThumbnail helper renders a page at small scale", () => {
  it("A1 — Sprint 357 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 357");
  });
  it("B1 — renderThumbnail function is defined", () => {
    const win = section(panelSrc, "Sprint 357", 0, 1200);
    expect(win).toMatch(/renderThumbnail|function.*thumbnail|const.*thumbnail.*=.*\(/i);
  });
  it("B2 — renderThumbnail uses a small scale (≤ 100px width)", () => {
    const win = section(panelSrc, "Sprint 357", 0, 1500);
    expect(win).toMatch(/THUMB_WIDTH|thumbWidth|80|90|96|100/);
  });
});

// ─── Sprint 358 ───────────────────────────────────────────────────────────────
describe("Sprint 358: renderAllThumbnails iterates all pages on document load", () => {
  it("A1 — Sprint 358 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 358");
  });
  it("B1 — renderAllThumbnails or equivalent loop iterates numPages", () => {
    const win = section(panelSrc, "Sprint 358", 0, 1500);
    expect(win).toMatch(/renderAllThumbnails|for.*numPages|Array\.from.*numPages|\.map.*numPages|numPages.*map/i);
  });
  it("B2 — renderAllThumbnails is called after document loads", () => {
    const win = section(panelSrc, "Sprint 358", 0, 2000);
    expect(win).toMatch(/renderAllThumbnails|renderThumbnail.*for|for.*renderThumbnail/i);
  });
});

// ─── Sprint 359 ───────────────────────────────────────────────────────────────
describe("Sprint 359: showThumbnails state controls sidebar visibility", () => {
  it("A1 — Sprint 359 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 359");
  });
  it("B1 — showThumbnails state is declared in PdfViewer", () => {
    const win = section(panelSrc, "Sprint 359", 0, 600);
    expect(win).toMatch(/showThumbnails|showThumb/i);
  });
  it("B2 — showThumbnails defaults to true", () => {
    const win = section(panelSrc, "Sprint 359", 0, 600);
    expect(win).toMatch(/showThumbnails.*true|useState\(true\)/i);
  });
});

// ─── Sprint 360 ───────────────────────────────────────────────────────────────
describe("Sprint 360: ThumbnailSidebar sub-component", () => {
  it("A1 — Sprint 360 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 360");
  });
  it("A2 — ThumbnailSidebar component or equivalent is defined", () => {
    expect(panelSrc).toMatch(/ThumbnailSidebar|thumbnailSidebar|ThumbSidebar/i);
  });
  it("B1 — ThumbnailSidebar renders a scrollable container", () => {
    const win = section(panelSrc, "Sprint 360", 0, 2000);
    expect(win).toMatch(/overflow.*scroll|overflow-y.*auto|overflow-y.*scroll|scrollable/i);
  });
  it("B2 — ThumbnailSidebar renders page number labels", () => {
    const win = section(panelSrc, "Sprint 360", 0, 2000);
    expect(win).toMatch(/pageNum|page.*num|pageIndex|page.*label|Page.*\{/i);
  });
});

// ─── Sprint 361 ───────────────────────────────────────────────────────────────
describe("Sprint 361: clicking a thumbnail sets currentPage", () => {
  it("A1 — Sprint 361 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 361");
  });
  it("B1 — onClick handler on thumbnail sets currentPage", () => {
    const win = section(panelSrc, "Sprint 361", 0, 1200);
    expect(win).toMatch(/onClick.*setCurrentPage|setCurrentPage.*onClick|onThumbnailClick|onClick.*currentPage/i);
  });
});

// ─── Sprint 362 ───────────────────────────────────────────────────────────────
describe("Sprint 362: active thumbnail gets a ring or border accent", () => {
  it("A1 — Sprint 362 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 362");
  });
  it("B1 — active thumbnail has a ring, border, or accent class", () => {
    const win = section(panelSrc, "Sprint 362", 0, 1200);
    expect(win).toMatch(/ring|border.*primary|border.*accent|outline.*primary|active.*border|border.*active/i);
  });
  it("B2 — active state is conditional on currentPage", () => {
    const win = section(panelSrc, "Sprint 362", 0, 1200);
    expect(win).toMatch(/currentPage|activePage|selectedPage/i);
  });
});

// ─── Sprint 363 ───────────────────────────────────────────────────────────────
describe("Sprint 363: collapse toggle button with aria-label", () => {
  it("A1 — Sprint 363 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 363");
  });
  it("B1 — a toggle button with aria-label 'Toggle thumbnail sidebar' is rendered", () => {
    const win = section(panelSrc, "Sprint 363", 0, 1200);
    expect(win).toMatch(/Toggle thumbnail sidebar|toggle.*thumbnail|thumbnail.*toggle/i);
  });
  it("B2 — toggle button calls setShowThumbnails", () => {
    const win = section(panelSrc, "Sprint 363", 0, 6600);
    expect(win).toMatch(/setShowThumbnails|showThumbnails.*!/i);
  });
});

// ─── Sprint 364 ───────────────────────────────────────────────────────────────
describe("Sprint 364: ThumbnailSidebar hidden when showThumbnails === false", () => {
  it("A1 — Sprint 364 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 364");
  });
  it("B1 — ThumbnailSidebar is conditionally rendered based on showThumbnails", () => {
    const win = section(panelSrc, "Sprint 364", 0, 1200);
    expect(win).toMatch(/showThumbnails.*&&|showThumbnails.*\?|hidden.*showThumbnails/i);
  });
});

// ─── Sprint 365 ───────────────────────────────────────────────────────────────
describe("Sprint 365: PdfViewer side-by-side layout when thumbnails shown", () => {
  it("A1 — Sprint 365 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 365");
  });
  it("B1 — flex-row or grid layout is applied to the PdfViewer container", () => {
    const win = section(panelSrc, "Sprint 365", 0, 1500);
    expect(win).toMatch(/flex.*row|flex-row|grid.*cols|side.*by.*side|flex.*gap/i);
  });
  it("B2 — ThumbnailSidebar is placed alongside the main canvas", () => {
    const win = section(panelSrc, "Sprint 365", 0, 2000);
    expect(win).toMatch(/ThumbnailSidebar|thumbnailSidebar/i);
  });
});
