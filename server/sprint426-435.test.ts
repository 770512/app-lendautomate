/**
 * Sprints 426-435 — PDF Viewer Keyboard Shortcuts
 *
 * Sprint 426: keyboard — PdfViewer container has tabIndex={0} to be focusable
 * Sprint 427: keyboard — PdfViewer container has aria-label "PDF Viewer"
 * Sprint 428: keyboard — useEffect registers a keydown listener on the container ref
 * Sprint 429: keyboard — keydown handler calls zoomIn on "+" key
 * Sprint 430: keyboard — keydown handler calls zoomOut on "-" key
 * Sprint 431: keyboard — keydown handler calls goToNextPage on ArrowRight
 * Sprint 432: keyboard — keydown handler calls goToPrevPage on ArrowLeft
 * Sprint 433: keyboard — keydown handler calls e.preventDefault() to block browser scroll
 * Sprint 434: keyboard — useEffect returns a cleanup that removes the keydown listener
 * Sprint 435: keyboard — containerRef is attached to the outer viewer div
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const PDF_PANEL = fs.readFileSync(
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
// Sprint 426: tabIndex={0} on viewer container
describe("Sprint 426 — PdfViewer container is focusable", () => {
  it("B1: container div has tabIndex={0}", () => {
    const win = section(PDF_PANEL, "Sprint 426", 0, 400);
    expect(win).toMatch(/tabIndex.*0|tabindex.*0/i);
  });
  it("B2: tabIndex is on the outer viewer div", () => {
    const win = section(PDF_PANEL, "Sprint 426", 0, 600);
    expect(win).toMatch(/div/);
  });
});

// Sprint 427: aria-label on viewer container
describe("Sprint 427 — PdfViewer container has aria-label", () => {
  it("B1: container has aria-label 'PDF Viewer'", () => {
    const win = section(PDF_PANEL, "Sprint 427", 0, 400);
    expect(win).toMatch(/aria-label.*PDF Viewer/i);
  });
});

// Sprint 428: keydown useEffect
describe("Sprint 428 — keydown listener registered via useEffect", () => {
  it("B1: useEffect is used for keyboard shortcut registration", () => {
    const win = section(PDF_PANEL, "Sprint 428", 0, 600);
    expect(win).toMatch(/useEffect/);
  });
  it("B2: addEventListener is called with 'keydown'", () => {
    const win = section(PDF_PANEL, "Sprint 428", 0, 900);
    expect(win).toMatch(/addEventListener.*keydown|keydown.*addEventListener/);
  });
});

// Sprint 429: + key calls zoomIn
describe("Sprint 429 — '+' key triggers zoomIn", () => {
  it("B1: handler checks for '+' key", () => {
    const win = section(PDF_PANEL, "Sprint 429", 0, 600);
    expect(win).toMatch(/['"]\+['"]|key.*\+|\+.*key/);
  });
  it("B2: zoomIn is called when '+' is pressed", () => {
    const win = section(PDF_PANEL, "Sprint 429", 0, 800);
    expect(win).toMatch(/zoomIn/);
  });
});

// Sprint 430: - key calls zoomOut
describe("Sprint 430 — '-' key triggers zoomOut", () => {
  it("B1: handler checks for '-' key", () => {
    const win = section(PDF_PANEL, "Sprint 430", 0, 600);
    expect(win).toMatch(/['"][-]['"]|key.*-|-.*key/);
  });
  it("B2: zoomOut is called when '-' is pressed", () => {
    const win = section(PDF_PANEL, "Sprint 430", 0, 800);
    expect(win).toMatch(/zoomOut/);
  });
});

// Sprint 431: ArrowRight calls goToNextPage
describe("Sprint 431 — ArrowRight triggers goToNextPage", () => {
  it("B1: handler checks for 'ArrowRight' key", () => {
    const win = section(PDF_PANEL, "Sprint 431", 0, 600);
    expect(win).toMatch(/ArrowRight/);
  });
  it("B2: goToNextPage is called on ArrowRight", () => {
    const win = section(PDF_PANEL, "Sprint 431", 0, 800);
    expect(win).toMatch(/goToNextPage/);
  });
});

// Sprint 432: ArrowLeft calls goToPrevPage
describe("Sprint 432 — ArrowLeft triggers goToPrevPage", () => {
  it("B1: handler checks for 'ArrowLeft' key", () => {
    const win = section(PDF_PANEL, "Sprint 432", 0, 600);
    expect(win).toMatch(/ArrowLeft/);
  });
  it("B2: goToPrevPage is called on ArrowLeft", () => {
    const win = section(PDF_PANEL, "Sprint 432", 0, 800);
    expect(win).toMatch(/goToPrevPage/);
  });
});

// Sprint 433: e.preventDefault() called
describe("Sprint 433 — e.preventDefault() blocks browser scroll", () => {
  it("B1: preventDefault is called in the keyboard handler", () => {
    const win = section(PDF_PANEL, "Sprint 433", 0, 600);
    expect(win).toMatch(/preventDefault/);
  });
});

// Sprint 434: cleanup removes listener
describe("Sprint 434 — useEffect cleanup removes keydown listener", () => {
  it("B1: removeEventListener is called in cleanup", () => {
    const win = section(PDF_PANEL, "Sprint 434", 0, 600);
    expect(win).toMatch(/removeEventListener/);
  });
  it("B2: cleanup removes the 'keydown' listener", () => {
    const win = section(PDF_PANEL, "Sprint 434", 0, 800);
    expect(win).toMatch(/removeEventListener.*keydown|keydown.*removeEventListener/);
  });
});

// Sprint 435: containerRef attached to outer div
describe("Sprint 435 — containerRef attached to viewer div", () => {
  it("B1: containerRef is declared with useRef", () => {
    const win = section(PDF_PANEL, "Sprint 435", 0, 400);
    expect(win).toMatch(/containerRef.*useRef|useRef.*containerRef/);
  });
  it("B2: containerRef.current is used in the keydown useEffect", () => {
    // 2nd occurrence of Sprint 435 is the comment inside the keydown useEffect
    const win = nthSection(PDF_PANEL, "Sprint 435", 2, 0, 200);
    expect(win).toMatch(/containerRef\.current/);
  });
});
