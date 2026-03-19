/**
 * Sprint 112–114 RED phase tests
 *
 * Sprint 112 — Slug collision CONFLICT toast:
 *   When updateFormMutation.onError fires with a CONFLICT code, surface a specific
 *   "That slug was just taken — please choose another" toast instead of the generic e.message.
 *
 * Sprint 113 — Review chip count badge:
 *   Show the live count of review-stage deals inside the amber Review chip
 *   (e.g., "Review (3)") using pipelineMap["review"].
 *
 * Sprint 114 — Cursor-position-aware Insert:
 *   Instead of appending to the end of bodyHtml, insert the snippet at the current
 *   cursor position using a textareaRef + selectionStart/selectionEnd.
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

// ─── Sprint 112 ──────────────────────────────────────────────────────────────

describe("Sprint 112 — Slug collision CONFLICT toast", () => {
  const intakeFormBuilderPath = path.join(ROOT, "client/src/pages/IntakeFormBuilder.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(intakeFormBuilderPath, "utf8"); });

  describe("A — updateFormMutation.onError handles CONFLICT specifically", () => {
    it("A1: onError handler checks for CONFLICT code or message", () => {
      // The onError must branch on CONFLICT (either data?.code or message includes 'CONFLICT')
      const block = section(src, "updateFormMutation", 1500);
      expect(block).toMatch(/CONFLICT|conflict/);
    });

    it("A2: specific toast message 'just taken' or 'already taken' shown for CONFLICT", () => {
      const block = section(src, "updateFormMutation", 1500);
      expect(block).toMatch(/just taken|already taken|slug.*taken|taken.*slug/i);
    });

    it("A3: generic e.message fallback still used for non-CONFLICT errors", () => {
      // The handler must still call toast.error(e.message) as a fallback
      const block = section(src, "updateFormMutation", 1500);
      expect(block).toMatch(/e\.message/);
    });

    it("A4: the CONFLICT branch uses toast.error (not toast.warning or console)", () => {
      const block = section(src, "updateFormMutation", 1500);
      expect(block).toMatch(/toast\.error/);
    });
  });
});

// ─── Sprint 113 ──────────────────────────────────────────────────────────────

describe("Sprint 113 — Review chip count badge", () => {
  const dealsPath = path.join(ROOT, "client/src/pages/Deals.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(dealsPath, "utf8"); });

  describe("A — Review chip shows the live count", () => {
    it("A1: Review chip references pipelineMap[\"review\"] or pipelineMap.review", () => {
      const block = section(src, "Review", 2000);
      expect(block).toMatch(/pipelineMap\[.?review.?\]|pipelineMap\.review/);
    });

    it("A2: count is rendered inside or next to the Review chip text", () => {
      // The chip should show something like "Review (3)" or "Review · 3"
      const block = section(src, "Review", 2000);
      // Must have a dynamic count expression near the Review text
      expect(block).toMatch(/\{.*pipelineMap.*review.*\}|\{.*reviewCount.*\}/);
    });

    it("A3: count falls back to 0 when pipelineMap has no review entry", () => {
      // Must use ?? 0 or || 0 fallback
      const block = section(src, "Review", 2000);
      expect(block).toMatch(/\?\?\s*0|\|\|\s*0/);
    });

    it("A4: count is displayed in parentheses or with a separator", () => {
      // e.g., "Review ({count})" or "Review · {count}"
      const block = section(src, "Review", 2000);
      expect(block).toMatch(/\(.*pipelineMap|Review.*\{|·.*pipelineMap/);
    });
  });
});

// ─── Sprint 114 ──────────────────────────────────────────────────────────────

describe("Sprint 114 — Cursor-position-aware Insert", () => {
  const docTemplatesPath = path.join(ROOT, "client/src/pages/DocTemplates.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(docTemplatesPath, "utf8"); });

  describe("A — textareaRef is created and attached", () => {
    it("A1: a useRef is created for the textarea element", () => {
      expect(src).toMatch(/useRef.*HTMLTextAreaElement|useRef<HTMLTextAreaElement/);
    });

    it("A2: the ref is attached to the Textarea element", () => {
      const block = section(src, "Textarea", 500);
      expect(block).toMatch(/ref=\{.*Ref\}|ref=\{.*textarea.*\}/i);
    });
  });

  describe("B — Insert uses cursor position", () => {
    it("B1: Insert logic reads selectionStart from the textarea ref", () => {
      const block = section(src, "selectionStart", 800);
      expect(block).toMatch(/selectionStart/);
    });

    it("B2: Insert logic reads selectionEnd from the textarea ref", () => {
      expect(src).toMatch(/selectionEnd/);
    });

    it("B3: Insert builds new value by slicing before and after cursor", () => {
      // Must use slice(0, selectionStart) + snippet + slice(selectionEnd) pattern
      const block = section(src, "selectionStart", 800);
      expect(block).toMatch(/slice\(0.*selectionStart\)|slice\(0,.*start\)/);
    });

    it("B4: after insert, cursor is repositioned after the inserted snippet", () => {
      // Must call setSelectionRange or store new cursor position
      expect(src).toMatch(/setSelectionRange|selectionStart.*\+.*length|newCursor/);
    });
  });

  describe("C — MergeFieldPanel onInsert also uses cursor position", () => {
    it("C1: MergeFieldPanel onInsert callback uses the same cursor-aware insert logic", () => {
      const block = section(src, "MergeFieldPanel", 600);
      // Must NOT just append (prev + field) — must use ref-based insert
      expect(block).toMatch(/selectionStart|insertAtCursor|cursorInsert/i);
    });
  });
});
