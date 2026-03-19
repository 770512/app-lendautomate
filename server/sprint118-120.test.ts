/**
 * Sprint 118–120 RED phase tests
 *
 * Sprint 118 — Intake Forms list view:
 *   Replace the single "New Intake Form" panel with a proper list of all existing forms
 *   (title, slug, published badge, last-modified date) so loan officers can navigate
 *   directly to any form without knowing its ID.
 *
 * Sprint 119 — Undo ring buffer:
 *   Extend the lastInsert ref to a small ring buffer (last 5 inserts) and add a
 *   keyboard shortcut (Ctrl+Z) in the template editor that pops the stack, enabling
 *   multi-step undo.
 *
 * Sprint 120 — Review chip tooltip:
 *   On hover over the Review chip in Deals, show a tooltip listing the oldest 3
 *   review-stage deal names so loan officers can triage without clicking the filter.
 */

import { describe, it, expect, beforeAll } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function section(src: string, anchor: string, size = 2000): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + size);
}

// ─── Sprint 118 ──────────────────────────────────────────────────────────────

describe("Sprint 118 — Intake Forms list view", () => {
  const intakeFormBuilderPath = path.join(ROOT, "client/src/pages/IntakeFormBuilder.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(intakeFormBuilderPath, "utf8"); });

  describe("A — listForms query is called in IntakeFormBuilder", () => {
    it("A1: trpc.intakeForms.listForms is called (useQuery)", () => {
      expect(src).toMatch(/intakeForms\.listForms/);
    });

    it("A2: the list is rendered when formId is null (no form selected)", () => {
      const block = section(src, "listForms", 1500);
      expect(block).toMatch(/map|\.map\(|forms\?\.map/);
    });
  });

  describe("B — Each form row shows title, slug, and published status", () => {
    it("B1: form title is rendered in the list", () => {
      const block = section(src, "listForms", 1500);
      expect(block).toMatch(/\.title|form\.title|f\.title/);
    });

    it("B2: form slug is rendered in the list", () => {
      const block = section(src, "listForms", 1500);
      expect(block).toMatch(/\.slug|form\.slug|f\.slug/);
    });

    it("B3: published badge or status is shown per form", () => {
      const block = section(src, "listForms", 1500);
      expect(block).toMatch(/isPublished|published|Published|Draft/i);
    });
  });

  describe("C — Clicking a form row navigates to its builder page", () => {
    it("C1: navigate or href to /intake-forms/:id is present in the list section", () => {
      const block = section(src, "listForms", 1500);
      expect(block).toMatch(/intake-forms.*id|navigate.*intake|href.*intake/i);
    });
  });
});

// ─── Sprint 119 ──────────────────────────────────────────────────────────────

describe("Sprint 119 — Undo ring buffer", () => {
  const docTemplatesPath = path.join(ROOT, "client/src/pages/DocTemplates.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(docTemplatesPath, "utf8"); });

  describe("A — Ring buffer ref replaces single lastInsert ref", () => {
    it("A1: an array-based undo stack or ring buffer is declared (not just a single ref)", () => {
      // Could be useRef([]) or useState([]) or similar array structure
      expect(src).toMatch(/undoStack|undoBuffer|insertHistory|undoHistory/i);
    });

    it("A2: the buffer has a max size limit (e.g., 5)", () => {
      const block = section(src, "undoStack", 600);
      expect(block).toMatch(/5|MAX|max|limit|slice/i);
    });

    it("A3: insertAtCursor pushes to the stack before modifying bodyHtml", () => {
      const block = section(src, "insertAtCursor", 800);
      expect(block).toMatch(/undoStack|undoBuffer|insertHistory|undoHistory/i);
    });
  });

  describe("B — Ctrl+Z keyboard shortcut pops the stack", () => {
    it("B1: a keydown event listener or useEffect listens for Ctrl+Z", () => {
      expect(src).toMatch(/keydown|KeyDown/);
    });

    it("B2: the handler checks for ctrlKey and key === 'z' (or code === 'KeyZ')", () => {
      const block = section(src, "ctrlKey", 400);
      expect(block).toMatch(/ctrlKey.*[Zz]|[Zz].*ctrlKey|key.*z|z.*key/i);
    });

    it("B3: the handler calls setBodyHtml with the popped stack value", () => {
      const block = section(src, "ctrlKey", 600);
      expect(block).toMatch(/setBodyHtml|pop\(\)|slice\(0/i);
    });

    it("B4: the Undo toast action also pops from the stack (not just sets lastInsert)", () => {
      const block = section(src, "Undo", 600);
      expect(block).toMatch(/undoStack|undoBuffer|insertHistory|undoHistory|pop\(\)|slice\(0/i);
    });
  });
});

// ─── Sprint 120 ──────────────────────────────────────────────────────────────

describe("Sprint 120 — Review chip tooltip", () => {
  const dealsPath = path.join(ROOT, "client/src/pages/Deals.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(dealsPath, "utf8"); });

  describe("A — A tooltip component wraps the Review chip", () => {
    it("A1: Tooltip or TooltipProvider is imported or used in Deals.tsx", () => {
      expect(src).toMatch(/Tooltip|tooltip/);
    });

    it("A2: the Review chip is wrapped in a Tooltip component", () => {
      const block = section(src, "Review", 2000);
      expect(block).toMatch(/Tooltip|tooltip/);
    });
  });

  describe("B — Tooltip content lists oldest review-stage deals", () => {
    it("B1: a query or derived data fetches deals in review stage for the tooltip", () => {
      expect(src).toMatch(/review.*deal|deal.*review|reviewDeals|oldest/i);
    });

    it("B2: the tooltip content slices or limits to 3 deals", () => {
      const block = section(src, "reviewDeals", 800);
      expect(block).toMatch(/slice\(0.*3\)|\.slice\(0, 3\)|limit.*3|3.*deal/i);
    });

    it("B3: deal names (borrowerName or title) are shown in the tooltip", () => {
      const block = section(src, "reviewDeals", 800);
      expect(block).toMatch(/borrowerName|title|name/i);
    });
  });
});
