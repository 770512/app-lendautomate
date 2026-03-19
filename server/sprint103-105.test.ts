/**
 * sprint103-105.test.ts — RED phase tests
 *
 * Sprint 103: Custom slug editor in IntakeFormBuilder header with uniqueness check
 * Sprint 104: Syntax Reference collapsible panel in DocTemplates editor
 * Sprint 105: Deal auto-stage progression (application → review) on first open + leadActivities log
 */
import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";

// ── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, size = 2000): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + size);
}

const ROOT = path.resolve(__dirname, "..");
const intakeFormsRouterPath = path.join(ROOT, "server/routers/intakeForms.ts");
const intakeFormBuilderPath = path.join(ROOT, "client/src/pages/IntakeFormBuilder.tsx");
const docTemplatesPath = path.join(ROOT, "client/src/pages/DocTemplates.tsx");
const dealsRouterPath = path.join(ROOT, "server/routers/deals.ts");
const schemaPath = path.join(ROOT, "drizzle/schema.ts");

// ─────────────────────────────────────────────────────────────────────────────
// SPRINT 103 — Custom slug editor with uniqueness check
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 103 — Custom slug editor", () => {
  // A — Backend: updateForm uniqueness check
  describe("A — Backend: updateForm rejects duplicate slugs", () => {
    it("A1: updateForm procedure exists in intakeForms router", () => {
      const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
      expect(src).toMatch(/updateForm/);
    });

    it("A2: updateForm checks for slug uniqueness (CONFLICT throw or duplicate check)", () => {
      const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
      const block = section(src, "updateForm", 3000);
      // Must have a uniqueness check: either a select before update or a CONFLICT throw
      expect(block).toMatch(/CONFLICT|duplicate.*slug|slug.*duplicate|existing.*slug|slug.*exists|checkSlug|slug.*unique|unique.*slug/i);
    });

    it("A3: uniqueness check excludes the current form (not self-conflict)", () => {
      const src = fs.readFileSync(intakeFormsRouterPath, "utf8");
      const block = section(src, "updateForm", 3000);
      // Must exclude the current formId from the uniqueness check
      expect(block).toMatch(/ne\(|neq|formId|input\.formId|id.*formId|formId.*id/);
    });
  });

  // B — Frontend: slug editor in IntakeFormBuilder header
  describe("B — Frontend: slug editor in IntakeFormBuilder header", () => {
    it("B1: IntakeFormBuilder has a slug editing state (editSlug or slugInput)", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      expect(src).toMatch(/editSlug|slugInput|slugEdit|slugDraft|newSlug/);
    });

    it("B2: IntakeFormBuilder calls updateForm mutation with slug field", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      const block = section(src, "updateForm", 3000);
      expect(block).toMatch(/slug/);
    });

    it("B3: IntakeFormBuilder shows a slug input or pencil-edit icon near the /apply/ URL", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      // Must have either an Input for slug or a Pencil/Edit icon near the slug display
      expect(src).toMatch(/Pencil|Edit.*slug|slug.*edit|slugInput|editSlug|slug.*Input|Input.*slug/i);
    });

    it("B4: Slug input enforces lowercase alphanumeric-dash pattern (regex or pattern attr)", () => {
      const src = fs.readFileSync(intakeFormBuilderPath, "utf8");
      expect(src).toMatch(/a-z0-9-|[a-z0-9]+.*-|slug.*regex|regex.*slug/);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SPRINT 104 — Template engine syntax reference collapsible panel
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 104 — Syntax Reference panel in DocTemplates editor", () => {
  // A — Component existence
  describe("A — SyntaxReferencePanel or inline collapsible exists", () => {
    it("A1: DocTemplates.tsx contains a Syntax Reference section or component", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      expect(src).toMatch(/Syntax Reference|SyntaxRef|syntax.*ref|syntaxRef/i);
    });

    it("A2: The panel is collapsible (Collapsible, details/summary, or open/close state)", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      expect(src).toMatch(/Collapsible|collapsible|details|<summary|syntaxOpen|showSyntax|syntaxExpanded/i);
    });
  });

  // B — Content: shows all three syntax examples
  describe("B — Panel shows {{#if}}, {{#each}}, and {{var = expr}} examples", () => {
    it("B1: Panel shows {{#if}} conditional example", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      const block = section(src, "Syntax Reference", 3000);
      expect(block).toMatch(/#if|{{.*if/);
    });

    it("B2: Panel shows {{#each}} repeating section example", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      const block = section(src, "Syntax Reference", 3000);
      expect(block).toMatch(/#each|{{.*each/);
    });

    it("B3: Panel shows {{var = expr}} calculated field example", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      const block = section(src, "Syntax Reference", 3000);
      expect(block).toMatch(/=.*expr|var.*=|calculated|interestAmount|principal.*rate/i);
    });
  });

  // C — Panel is in the editor dialog (right column or below body editor)
  describe("C — Panel is placed inside the template editor dialog", () => {
    it("C1: SyntaxReference appears in the editor area (near bodyHtml or MergeFieldPanel)", () => {
      const src = fs.readFileSync(docTemplatesPath, "utf8");
      // The syntax reference should appear near the editor area
      const editorBlock = section(src, "bodyHtml", 4000);
      expect(editorBlock).toMatch(/Syntax Reference|SyntaxRef|syntaxOpen|showSyntax/i);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SPRINT 105 — Deal auto-stage progression on first open
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 105 — Deal auto-stage progression (application → review)", () => {
  // A — Schema: firstOpenedAt column on deals table
  describe("A — Schema: deals table has firstOpenedAt column", () => {
    it("A1: deals table has firstOpenedAt timestamp column", () => {
      const src = fs.readFileSync(schemaPath, "utf8");
      const block = section(src, "export const deals", 3000);
      expect(block).toMatch(/firstOpenedAt/);
    });

    it("A2: firstOpenedAt is nullable (no notNull)", () => {
      const src = fs.readFileSync(schemaPath, "utf8");
      const block = section(src, "firstOpenedAt", 200);
      expect(block).not.toMatch(/\.notNull\(\)/);
    });
  });

  // B — Backend: deals.get auto-advances stage on first open
  describe("B — Backend: deals.get advances stage application → review on first open", () => {
    it("B1: deals.get procedure references firstOpenedAt", () => {
      const src = fs.readFileSync(dealsRouterPath, "utf8");
      const block = section(src, "get: protectedProcedure", 2500);
      expect(block).toMatch(/firstOpenedAt/);
    });

    it("B2: deals.get sets firstOpenedAt when it is null (first open detection)", () => {
      const src = fs.readFileSync(dealsRouterPath, "utf8");
      const block = section(src, "get: protectedProcedure", 2500);
      expect(block).toMatch(/firstOpenedAt.*null|null.*firstOpenedAt|!.*firstOpenedAt|firstOpenedAt.*!=/);
    });

    it("B3: deals.get advances stage to 'review' when stage is 'application' on first open", () => {
      const src = fs.readFileSync(dealsRouterPath, "utf8");
      const block = section(src, "get: protectedProcedure", 2500);
      expect(block).toMatch(/review/);
    });

    it("B4: deals.get logs a stage_change activity in leadActivities on first open", () => {
      const src = fs.readFileSync(dealsRouterPath, "utf8");
      const block = section(src, "get: protectedProcedure", 2500);
      expect(block).toMatch(/leadActivities|stage_change/);
    });
  });

  // C — Schema: 'review' is a valid stage enum value
  describe("C — Schema: 'review' stage enum value exists", () => {
    it("C1: deals stage enum includes 'review'", () => {
      const src = fs.readFileSync(schemaPath, "utf8");
      const block = section(src, "export const deals", 3000);
      expect(block).toMatch(/"review"/);
    });
  });
});
