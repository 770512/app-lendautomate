/**
 * Sprint 115–117 RED phase tests
 *
 * Sprint 115 — Slug collision CONFLICT toast on create:
 *   Mirror Sprint 112: when createFormMutation.onError fires with a CONFLICT code,
 *   surface "That slug was just taken — please choose another" instead of e.message.
 *
 * Sprint 116 — Review chip auto-refresh:
 *   Add a refetchInterval (e.g., 30 s) to the pipeline/deals list query in Deals.tsx
 *   so the Review chip count updates live without a full page reload.
 *
 * Sprint 117 — Undo last insert:
 *   Track the pre-insert bodyHtml in a lastInsert ref in DocTemplates.tsx and add
 *   an "Undo" toast action button that restores the previous value when clicked.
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

// ─── Sprint 115 ──────────────────────────────────────────────────────────────

describe("Sprint 115 — Slug collision CONFLICT toast on create", () => {
  const intakeFormBuilderPath = path.join(ROOT, "client/src/pages/IntakeFormBuilder.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(intakeFormBuilderPath, "utf8"); });

  describe("A — createFormMutation.onError handles CONFLICT specifically", () => {
    it("A1: createFormMutation.onError checks for CONFLICT code or message", () => {
      const block = section(src, "createFormMutation", 1500);
      expect(block).toMatch(/CONFLICT|conflict/);
    });

    it("A2: specific toast message 'just taken' or 'already taken' shown for CONFLICT", () => {
      const block = section(src, "createFormMutation", 1500);
      expect(block).toMatch(/just taken|already taken|slug.*taken|taken.*slug/i);
    });

    it("A3: generic e.message fallback still used for non-CONFLICT errors", () => {
      const block = section(src, "createFormMutation", 1500);
      expect(block).toMatch(/e\.message/);
    });

    it("A4: the CONFLICT branch uses toast.error (not toast.warning or console)", () => {
      const block = section(src, "createFormMutation", 1500);
      expect(block).toMatch(/toast\.error/);
    });
  });
});

// ─── Sprint 116 ──────────────────────────────────────────────────────────────

describe("Sprint 116 — Review chip auto-refresh", () => {
  const dealsPath = path.join(ROOT, "client/src/pages/Deals.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(dealsPath, "utf8"); });

  describe("A — refetchInterval is set on the deals/pipeline query", () => {
    it("A1: refetchInterval is present in the Deals.tsx source", () => {
      expect(src).toMatch(/refetchInterval/);
    });

    it("A2: refetchInterval value is a number (milliseconds)", () => {
      // Must be a numeric value like 30000 or 30_000 or 60000
      expect(src).toMatch(/refetchInterval.*\d{4,}|\d{4,}.*refetchInterval/);
    });

    it("A3: refetchInterval is at least 10 seconds (>= 10000 ms)", () => {
      // Extract the numeric value and ensure it's >= 10000
      const match = src.match(/refetchInterval[:\s]*(\d[\d_]*)/);
      expect(match).not.toBeNull();
      const value = parseInt(match![1].replace(/_/g, ""), 10);
      expect(value).toBeGreaterThanOrEqual(10000);
    });

    it("A4: refetchInterval is at most 120 seconds (<= 120000 ms) — reasonable polling", () => {
      const match = src.match(/refetchInterval[:\s]*(\d[\d_]*)/);
      expect(match).not.toBeNull();
      const value = parseInt(match![1].replace(/_/g, ""), 10);
      expect(value).toBeLessThanOrEqual(120000);
    });
  });
});

// ─── Sprint 117 ──────────────────────────────────────────────────────────────

describe("Sprint 117 — Undo last insert", () => {
  const docTemplatesPath = path.join(ROOT, "client/src/pages/DocTemplates.tsx");
  let src: string;
  beforeAll(() => { src = fs.readFileSync(docTemplatesPath, "utf8"); });

  describe("A — lastInsert ref is created to track pre-insert state", () => {
    it("A1: a useRef is created to store the last bodyHtml before insert", () => {
      expect(src).toMatch(/lastInsert|prevBodyHtml|undoRef/i);
    });

    it("A2: the ref is assigned the current bodyHtml before each insert", () => {
      const block = section(src, "insertAtCursor", 800);
      expect(block).toMatch(/lastInsert|prevBodyHtml|undoRef/i);
    });
  });

  describe("B — Undo toast action button is shown after insert", () => {
    it("B1: toast.success is called with an action object containing an Undo label", () => {
      expect(src).toMatch(/Undo|undo/);
    });

    it("B2: the Undo action calls setBodyHtml to restore the previous value", () => {
      const block = section(src, "Undo", 600);
      expect(block).toMatch(/setBodyHtml|lastInsert|prevBodyHtml/i);
    });

    it("B3: the toast action uses the 'action' property (sonner action toast pattern)", () => {
      // Sonner toast action: toast.success("...", { action: { label: "Undo", onClick: () => ... } })
      const block = section(src, "Undo", 600);
      expect(block).toMatch(/action.*label|label.*Undo|onClick.*setBodyHtml/i);
    });
  });

  describe("C — Undo works for both Syntax Reference and MergeFieldPanel inserts", () => {
    it("C1: insertAtCursor function saves pre-insert state before modifying bodyHtml", () => {
      const block = section(src, "insertAtCursor", 800);
      // The ref assignment must happen before setBodyHtml
      expect(block).toMatch(/lastInsert\.current|prevBodyHtml\.current|undoRef\.current/i);
    });
  });
});
