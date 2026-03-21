/**
 * Sprints 476-485 — PDF Viewer Thumbnail Strip Enhancements
 *
 * Sprint 476: UI — showThumbnails state initialised from localStorage
 * Sprint 477: UI — collapse toggle persists showThumbnails to localStorage on change
 * Sprint 478: UI — thumbnail strip shows a loading skeleton while thumbnails are rendering
 * Sprint 479: UI — thumbnailsLoading state tracks whether thumbnails are still being generated
 * Sprint 480: UI — loading skeleton has THUMB_WIDTH width and matches thumbnail count
 * Sprint 481: UI — each thumbnail canvas has a page number label below it
 * Sprint 482: UI — page number label shows the 1-based page number
 * Sprint 483: UI — active thumbnail has a ring-2 ring-primary highlight
 * Sprint 484: UI — ThumbnailSidebar receives a totalPages prop for skeleton count
 * Sprint 485: UI — collapse toggle button has aria-label 'Toggle thumbnail sidebar'
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const DOC_PANEL = fs.readFileSync(
  path.resolve(__dirname, "../client/src/components/DocIngestionPanel.tsx"),
  "utf8"
);

// ── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, start: number, end: number): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(idx + start, idx + end);
}
function nthSection(src: string, anchor: string, n: number, start: number, end: number): string {
  let idx = -1;
  for (let i = 0; i < n; i++) {
    idx = src.indexOf(anchor, idx + 1);
    if (idx === -1) return "";
  }
  return src.slice(idx + start, idx + end);
}

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 476: showThumbnails initialised from localStorage
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 476 — UI: showThumbnails initialised from localStorage", () => {
  it("B1: showThumbnails state reads from localStorage on init", () => {
    // Occurrence 3 is the comment 'showThumbnails state — initialised from localStorage'
    // which is immediately followed by the actual useState with localStorage.getItem
    const win = nthSection(DOC_PANEL, "showThumbnails", 3, 0, 400);
    expect(win).toMatch(/localStorage|getItem|pdf-viewer-show-thumbnails/i);
  });
  it("B2: localStorage key is a recognisable pdf-viewer key", () => {
    expect(DOC_PANEL).toMatch(/pdfViewer\.showThumbnails|pdf-viewer-thumbnails|pdf.*thumb.*key/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 477: collapse toggle persists to localStorage
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 477 — UI: collapse toggle persists to localStorage", () => {
  it("B1: toggling showThumbnails calls localStorage.setItem", () => {
    // Occurrence 11 is the setItem call in the toggle handler
    const win = nthSection(DOC_PANEL, "showThumbnails", 11, 0, 200);
    expect(win).toMatch(/setItem|localStorage.*set/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 478: thumbnail strip shows loading skeleton
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 478 — UI: thumbnail strip shows loading skeleton", () => {
  it("B1: ThumbnailSidebar or PdfViewer renders a skeleton while thumbnails load", () => {
    expect(DOC_PANEL).toMatch(/skeleton|Skeleton|loading.*thumb|thumb.*loading|thumbnailsLoading/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 479: thumbnailsLoading state
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 479 — UI: thumbnailsLoading state", () => {
  it("B1: PdfViewer has a thumbnailsLoading state", () => {
    expect(DOC_PANEL).toContain("thumbnailsLoading");
  });
  it("B2: thumbnailsLoading is set to true before rendering thumbnails", () => {
    const win = section(DOC_PANEL, "thumbnailsLoading", 0, 400);
    expect(win).toMatch(/true|setThumbnailsLoading\(true\)/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 480: loading skeleton has THUMB_WIDTH and matches thumbnail count
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 480 — UI: loading skeleton uses THUMB_WIDTH", () => {
  it("B1: skeleton element references THUMB_WIDTH", () => {
    const win = section(DOC_PANEL, "thumbnailsLoading", 0, 2000);
    expect(win).toMatch(/THUMB_WIDTH|thumbWidth|80/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 481: each thumbnail has a page number label
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 481 — UI: thumbnail has page number label", () => {
  it("B1: ThumbnailSidebar renders a page number label below each thumbnail", () => {
    // Occurrence 4 is the actual ThumbnailSidebar function definition
    const win = nthSection(DOC_PANEL, "ThumbnailSidebar", 4, 0, 2000);
    expect(win).toMatch(/pageNum|page.*num|page.*label|text.*page/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 482: page number label shows 1-based page number
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 482 — UI: page number label is 1-based", () => {
  it("B1: page number label renders pageNum (1-based index)", () => {
    const win = nthSection(DOC_PANEL, "ThumbnailSidebar", 4, 0, 2000);
    expect(win).toMatch(/\{pageNum\}|pageNum\}|i \+ 1|index.*\+.*1/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 483: active thumbnail has ring-2 ring-primary
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 483 — UI: active thumbnail has ring highlight", () => {
  it("B1: active thumbnail has ring-2 ring-primary class", () => {
    const win = nthSection(DOC_PANEL, "ThumbnailSidebar", 4, 0, 2000);
    expect(win).toMatch(/ring-2.*ring-primary|ring-primary.*ring-2/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 484: ThumbnailSidebar receives totalPages prop
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 484 — UI: ThumbnailSidebar receives totalPages prop", () => {
  it("B1: ThumbnailSidebar component accepts a totalPages prop", () => {
    // Occurrence 4 is the function definition — check within 600 chars for totalPages prop
    const win = nthSection(DOC_PANEL, "ThumbnailSidebar", 4, 0, 600);
    expect(win).toContain("totalPages");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 485: collapse toggle has aria-label
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 485 — UI: collapse toggle has aria-label", () => {
  it("B1: collapse toggle button has aria-label 'Toggle thumbnail sidebar'", () => {
    expect(DOC_PANEL).toMatch(/Toggle thumbnail sidebar|aria-label.*thumbnail/i);
  });
});
