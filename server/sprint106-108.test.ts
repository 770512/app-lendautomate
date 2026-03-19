/**
 * Sprint 106-108 RED phase tests
 *
 * Sprint 106 — Slug availability indicator
 *   A — Backend: checkSlug procedure exists and returns availability
 *   B — Frontend: debounced slug check in IntakeFormBuilder
 *   C — Frontend: green/red availability badge shown next to slug input
 *
 * Sprint 107 — Review stage badge on Deals list
 *   A — Frontend: STAGES array includes 'review' with amber colour
 *   B — Frontend: StageTag renders amber badge for 'review' stage
 *
 * Sprint 108 — Syntax Reference copy buttons
 *   A — Frontend: each syntax example has a copy button
 *   B — Frontend: copy button calls navigator.clipboard.writeText
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "..");
const intakeFormsRouterPath = path.join(root, "server/routers/intakeForms.ts");
const intakeFormBuilderPath = path.join(root, "client/src/pages/IntakeFormBuilder.tsx");
const dealsPath             = path.join(root, "client/src/pages/Deals.tsx");
const docTemplatesPath      = path.join(root, "client/src/pages/DocTemplates.tsx");

/** Return up to `size` chars starting from the first occurrence of `needle` */
function section(src: string, needle: string, size = 2000): string {
  const idx = src.indexOf(needle);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ─── Sprint 106 ───────────────────────────────────────────────────────────────
describe("Sprint 106 — Slug availability indicator", () => {
  describe("A — Backend: checkSlug procedure", () => {
    it("A1: intakeForms router exports a checkSlug procedure", () => {
      const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
      expect(src).toMatch(/checkSlug/);
    });

    it("A2: checkSlug accepts a slug input", () => {
      const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
      const block = section(src, "checkSlug", 600);
      expect(block).toMatch(/slug/);
    });

    it("A3: checkSlug returns an availability flag (available/taken/exists)", () => {
      const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
      const block = section(src, "checkSlug", 800);
      expect(block).toMatch(/available|taken|exists/i);
    });
  });

  describe("B — Frontend: debounced slug check in IntakeFormBuilder", () => {
    it("B1: IntakeFormBuilder uses checkSlug query", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      expect(src).toMatch(/checkSlug/);
    });

    it("B2: IntakeFormBuilder debounces the slug check (useEffect + setTimeout or debounce)", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      // Must have either a debounce utility or a setTimeout inside a useEffect near slugInput
      expect(src).toMatch(/debounce|setTimeout/i);
    });

    it("B3: IntakeFormBuilder stores slug availability state (slugAvailable or slugStatus)", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      expect(src).toMatch(/slugAvail|slugStatus|slugOk|isAvailable/i);
    });
  });

  describe("C — Frontend: green/red availability badge", () => {
    it("C1: green indicator shown when slug is available", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      // Must have a green colour class near slugAvail/available
      expect(src).toMatch(/green.*avail|avail.*green|text-green|bg-green/i);
    });

    it("C2: red indicator shown when slug is taken", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      expect(src).toMatch(/red.*taken|taken.*red|text-red|bg-red/i);
    });
  });
});

// ─── Sprint 107 ───────────────────────────────────────────────────────────────
describe("Sprint 107 — Review stage badge on Deals list", () => {
  describe("A — STAGES array includes 'review' with amber colour", () => {
    it("A1: STAGES array contains a 'review' entry", () => {
      const src = fs.readFileSync(dealsPath, "utf8");
      const block = section(src, "STAGES", 1500);
      expect(block).toMatch(/review/);
    });

    it("A2: 'review' entry uses amber colour classes", () => {
      const src = fs.readFileSync(dealsPath, "utf8");
      const block = section(src, "STAGES", 1500);
      // Find the review line and check for amber
      const reviewLine = block.split("\n").find(l => l.includes("review"));
      expect(reviewLine).toMatch(/amber/i);
    });
  });

  describe("B — StageTag renders amber badge for review stage", () => {
    it("B1: StageTag component exists in Deals.tsx", () => {
      const src = fs.readFileSync(dealsPath, "utf8");
      expect(src).toMatch(/StageTag/);
    });

    it("B2: StageTag uses STAGES.find to look up colour by key", () => {
      const src = fs.readFileSync(dealsPath, "utf8");
      const block = section(src, "StageTag", 400);
      expect(block).toMatch(/STAGES.*find|find.*STAGES/);
    });
  });
});

// ─── Sprint 108 ───────────────────────────────────────────────────────────────
describe("Sprint 108 — Syntax Reference copy buttons", () => {
  describe("A — Each syntax example has a copy button", () => {
    it("A1: Syntax Reference panel has copy buttons (at least 3)", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      const block = section(src, "Syntax Reference — collapsible", 3000);
      // Count occurrences of clipboard or copy button near the panel
      const copyMatches = (block.match(/clipboard|copy.*button|onClick.*copy|copy.*click/gi) ?? []).length;
      expect(copyMatches).toBeGreaterThanOrEqual(3);
    });

    it("A2: copy buttons call navigator.clipboard.writeText", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      const block = section(src, "Syntax Reference — collapsible", 3000);
      expect(block).toMatch(/navigator\.clipboard\.writeText/);
    });
  });

  describe("B — Copy button shows a toast confirmation", () => {
    it("B1: copy action triggers a toast near the Syntax Reference panel", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      const block = section(src, "Syntax Reference — collapsible", 3000);
      expect(block).toMatch(/toast/i);
    });
  });
});
