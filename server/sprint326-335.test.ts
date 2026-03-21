/**
 * Sprint 326-335 — PDF Viewer: Multi-Page Navigation
 *
 * Sprint 326 — PdfViewer: totalPages state
 *   The `PdfViewer` component tracks `totalPages` (number of pages in the loaded
 *   PDF document) using a `useState` hook, initialised to 0.
 *
 * Sprint 327 — PdfViewer: currentPage state
 *   The `PdfViewer` component tracks `currentPage` (1-based) using a `useState`
 *   hook, initialised to 1.
 *
 * Sprint 328 — PdfViewer: onDocumentLoad sets totalPages
 *   When the PDF document is loaded via pdfjs-dist, `onDocumentLoad` (or equivalent
 *   callback) sets `totalPages` to `pdfDoc.numPages`.
 *
 * Sprint 329 — PdfViewer: renderPage uses currentPage
 *   The `renderPage` function (or equivalent) calls `pdfDoc.getPage(currentPage)`
 *   instead of a hardcoded page number.
 *
 * Sprint 330 — PdfViewer: goToPrevPage handler
 *   A `goToPrevPage` function decrements `currentPage` by 1, clamped to a minimum
 *   of 1.
 *
 * Sprint 331 — PdfViewer: goToNextPage handler
 *   A `goToNextPage` function increments `currentPage` by 1, clamped to a maximum
 *   of `totalPages`.
 *
 * Sprint 332 — PdfViewer: page navigation controls rendered
 *   The PdfViewer JSX renders Previous and Next buttons (or equivalent controls)
 *   that call `goToPrevPage` and `goToNextPage`.
 *
 * Sprint 333 — PdfViewer: page indicator rendered
 *   The PdfViewer JSX renders a page indicator showing the current page and total
 *   pages (e.g. "Page 1 of 5" or "1 / 5").
 *
 * Sprint 334 — PdfViewer: Previous button disabled on first page
 *   The Previous button is disabled (or has `disabled` attribute) when
 *   `currentPage === 1`.
 *
 * Sprint 335 — PdfViewer: Next button disabled on last page
 *   The Next button is disabled (or has `disabled` attribute) when
 *   `currentPage === totalPages`.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── helpers ─────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, before = 0, after = 800): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.substring(Math.max(0, idx - before), idx + after);
}

// ─── source files ─────────────────────────────────────────────────────────────
const docIngestionPanelPath = path.resolve(
  __dirname,
  "../client/src/components/DocIngestionPanel.tsx"
);
const docIngestionPanelSrc = fs.existsSync(docIngestionPanelPath)
  ? fs.readFileSync(docIngestionPanelPath, "utf8")
  : "";

// ─── Sprint 326 ───────────────────────────────────────────────────────────────
describe("Sprint 326: PdfViewer totalPages state", () => {
  it("A1 — Sprint 326 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 326");
  });
  it("A2 — PdfViewer component is defined", () => {
    expect(docIngestionPanelSrc).toMatch(/function PdfViewer|const PdfViewer/);
  });
  it("B1 — totalPages state is declared in PdfViewer", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 3000);
    expect(win).toMatch(/totalPages.*useState|useState.*totalPages/);
  });
  it("B2 — totalPages is initialised to 0", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 3000);
    expect(win).toMatch(/useState\s*\(\s*0\s*\)|totalPages.*=.*0/);
  });
});

// ─── Sprint 327 ───────────────────────────────────────────────────────────────
describe("Sprint 327: PdfViewer currentPage state", () => {
  it("A1 — Sprint 327 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 327");
  });
  it("B1 — currentPage state is declared in PdfViewer", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 3000);
    expect(win).toMatch(/currentPage.*useState|useState.*currentPage/);
  });
  it("B2 — currentPage is initialised to 1", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 3000);
    expect(win).toMatch(/useState\s*\(\s*1\s*\)|currentPage.*=.*1/);
  });
});

// ─── Sprint 328 ───────────────────────────────────────────────────────────────
describe("Sprint 328: PdfViewer onDocumentLoad sets totalPages", () => {
  it("A1 — Sprint 328 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 328");
  });
  it("B1 — setTotalPages is called with numPages", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 6000);
    expect(win).toMatch(/setTotalPages.*numPages|numPages.*setTotalPages/);
  });
});

// ─── Sprint 329 ───────────────────────────────────────────────────────────────
describe("Sprint 329: PdfViewer renderPage uses currentPage", () => {
  it("A1 — Sprint 329 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 329");
  });
  it("B1 — getPage is called with currentPage", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 6000);
    expect(win).toMatch(/getPage\s*\(\s*currentPage\s*\)/);
  });
});

// ─── Sprint 330 ───────────────────────────────────────────────────────────────
describe("Sprint 330: PdfViewer goToPrevPage handler", () => {
  it("A1 — Sprint 330 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 330");
  });
  it("B1 — goToPrevPage function is defined", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 8000);
    expect(win).toMatch(/goToPrevPage|prevPage|handlePrev/);
  });
  it("B2 — goToPrevPage decrements currentPage clamped to 1", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 8000);
    expect(win).toMatch(/Math\.max\s*\(\s*1|currentPage\s*-\s*1/);
  });
});

// ─── Sprint 331 ───────────────────────────────────────────────────────────────
describe("Sprint 331: PdfViewer goToNextPage handler", () => {
  it("A1 — Sprint 331 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 331");
  });
  it("B1 — goToNextPage function is defined", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 8000);
    expect(win).toMatch(/goToNextPage|nextPage|handleNext/);
  });
  it("B2 — goToNextPage increments currentPage clamped to totalPages", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 8000);
    expect(win).toMatch(/Math\.min\s*\(\s*totalPages|currentPage\s*\+\s*1/);
  });
});

// ─── Sprint 332 ───────────────────────────────────────────────────────────────
describe("Sprint 332: PdfViewer page navigation controls rendered", () => {
  it("A1 — Sprint 332 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 332");
  });
  it("B1 — Previous button is rendered", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/Previous|Prev|ChevronLeft|ArrowLeft/);
  });
  it("B2 — Next button is rendered", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/Next|ChevronRight|ArrowRight/);
  });
  it("B3 — goToPrevPage is wired to Previous button", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/onClick.*goToPrevPage|goToPrevPage.*onClick|onClick.*prevPage|onClick.*handlePrev/);
  });
  it("B4 — goToNextPage is wired to Next button", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/onClick.*goToNextPage|goToNextPage.*onClick|onClick.*nextPage|onClick.*handleNext/);
  });
});

// ─── Sprint 333 ───────────────────────────────────────────────────────────────
describe("Sprint 333: PdfViewer page indicator rendered", () => {
  it("A1 — Sprint 333 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 333");
  });
  it("B1 — page indicator shows currentPage and totalPages", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/currentPage.*totalPages|totalPages.*currentPage|Page.*of|of.*pages/i);
  });
});

// ─── Sprint 334 ───────────────────────────────────────────────────────────────
describe("Sprint 334: PdfViewer Previous button disabled on first page", () => {
  it("A1 — Sprint 334 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 334");
  });
  it("B1 — Previous button has disabled condition based on currentPage === 1", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/disabled.*currentPage.*===.*1|currentPage.*===.*1.*disabled|currentPage.*<=.*1/);
  });
});

// ─── Sprint 335 ───────────────────────────────────────────────────────────────
describe("Sprint 335: PdfViewer Next button disabled on last page", () => {
  it("A1 — Sprint 335 comment exists in DocIngestionPanel", () => {
    expect(docIngestionPanelSrc).toContain("Sprint 335");
  });
  it("B1 — Next button has disabled condition based on currentPage === totalPages", () => {
    const win = section(docIngestionPanelSrc, "function PdfViewer", 0, 10000);
    expect(win).toMatch(/disabled.*currentPage.*===.*totalPages|currentPage.*===.*totalPages.*disabled|currentPage.*>=.*totalPages/);
  });
});
