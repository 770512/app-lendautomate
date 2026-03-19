/**
 * Sprint 109–111 RED Phase Tests
 *
 * Sprint 109 — Slug save guard: Check button disabled when slugAvailable === false
 * Sprint 110 — Review quick-filter chip on Deals toolbar
 * Sprint 111 — Insert button on Syntax Reference panel
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function section(src: string, anchor: string, size = 2000): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ─── Sprint 109 ───────────────────────────────────────────────────────────────
describe("Sprint 109 — Slug save guard", () => {
  const filePath = path.join(ROOT, "client/src/pages/IntakeFormBuilder.tsx");

  describe("A — Check button disabled when slug is taken", () => {
    it("A1: Check button has a disabled prop or condition", () => {
      const src = fs.readFileSync(filePath, "utf8");
      // The Check (save) button must reference slugAvailable in its disabled prop
      // Look for disabled near the Check icon button in the slug editor
      const checkBtnBlock = section(src, "<Check className", 600);
      expect(checkBtnBlock).toMatch(/disabled/);
    });

    it("A2: disabled condition references slugAvailable === false", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const checkBtnBlock = section(src, "<Check className", 600);
      // Must disable when slugAvailable is explicitly false
      expect(checkBtnBlock).toMatch(/slugAvailable.*false|false.*slugAvailable/);
    });

    it("A3: disabled condition does NOT block save when slugAvailable is null (still checking)", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const checkBtnBlock = section(src, "<Check className", 600);
      // The condition should be slugAvailable === false (strict), not !slugAvailable
      // which would also block when null (still loading)
      expect(checkBtnBlock).toMatch(/===\s*false/);
    });
  });
});

// ─── Sprint 110 ───────────────────────────────────────────────────────────────
describe("Sprint 110 — Review stage quick-filter chip", () => {
  const filePath = path.join(ROOT, "client/src/pages/Deals.tsx");

  describe("A — Review chip exists in the toolbar", () => {
    it("A1: Deals.tsx has a dedicated Review quick-filter chip (button)", () => {
      const src = fs.readFileSync(filePath, "utf8");
      // Must have a button/chip that sets stageFilter to 'review'
      expect(src).toMatch(/review.*quick|quick.*review|setStageFilter.*review|review.*filter|Review.*chip|chip.*Review/i);
    });

    it("A2: Review chip calls setStageFilter with 'review'", () => {
      const src = fs.readFileSync(filePath, "utf8");
      // Look for setStageFilter("review") or setStageFilter('review')
      expect(src).toMatch(/setStageFilter\(["']review["']\)/);
    });

    it("A3: Review chip is visually distinct (amber colour class)", () => {
      const src = fs.readFileSync(filePath, "utf8");
      // The chip should use amber colour to match the Review stage badge
      const reviewChipBlock = section(src, "setStageFilter(\"review\")", 400);
      expect(reviewChipBlock).toMatch(/amber/);
    });
  });

  describe("B — Review chip toggles the filter", () => {
    it("B1: clicking Review chip again resets filter to 'all'", () => {
      const src = fs.readFileSync(filePath, "utf8");
      // The chip should toggle: if already 'review', set to 'all'
      const reviewChipBlock = section(src, "setStageFilter(\"review\")", 600);
      expect(reviewChipBlock).toMatch(/all/);
    });

    it("B2: Review chip shows active state when stageFilter === 'review'", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const reviewChipBlock = section(src, "setStageFilter(\"review\")", 600);
      expect(reviewChipBlock).toMatch(/stageFilter.*review|review.*stageFilter/);
    });
  });
});

// ─── Sprint 111 ───────────────────────────────────────────────────────────────
describe("Sprint 111 — Syntax Reference Insert button", () => {
  const filePath = path.join(ROOT, "client/src/pages/DocTemplates.tsx");

  describe("A — Insert button exists in the Syntax Reference panel", () => {
    it("A1: Syntax Reference panel has Insert buttons (at least 3, one per snippet)", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const syntaxBlock = section(src, "Syntax Reference", 3000);
      // Count Insert occurrences — should be at least 3 (one per snippet)
      const insertMatches = syntaxBlock.match(/Insert/g) ?? [];
      expect(insertMatches.length).toBeGreaterThanOrEqual(3);
    });

    it("A2: Insert button calls setBodyHtml to append the snippet", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const syntaxBlock = section(src, "Syntax Reference", 3000);
      expect(syntaxBlock).toMatch(/setBodyHtml/);
    });

    it("A3: Insert button appends to existing bodyHtml (uses prev => prev + snippet pattern)", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const syntaxBlock = section(src, "Syntax Reference", 3000);
      // Must append, not replace: prev + or prev => prev +
      expect(syntaxBlock).toMatch(/prev.*\+|prev\s*\+\s*snippet|\+\s*snippet/);
    });
  });

  describe("B — Insert button shows a toast confirmation", () => {
    it("B1: Insert action triggers a toast near the Syntax Reference panel", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const syntaxBlock = section(src, "Syntax Reference", 3000);
      expect(syntaxBlock).toMatch(/toast\.(success|info)/);
    });
  });

  describe("C — Insert is disabled in preview mode", () => {
    it("C1: Insert button is disabled or blocked when previewMode is true", () => {
      const src = fs.readFileSync(filePath, "utf8");
      const syntaxBlock = section(src, "Syntax Reference", 3000);
      // Should check previewMode before inserting (same guard as MergeFieldPanel)
      expect(syntaxBlock).toMatch(/previewMode/);
    });
  });
});
