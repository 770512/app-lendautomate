/**
 * Sprint 145-147 RED Phase Tests
 *
 * Sprint 145 — Disclosure status badge color for acknowledged
 *   STATUS_COLORS map in DisclosuresTab must have a green entry for "acknowledged"
 *   so the badge renders in green instead of default grey.
 *
 * Sprint 146 — Score trend modal deal header
 *   The score trend modal DialogHeader must show both the deal's loanNumber and
 *   borrower name (borrowerFirstName + borrowerLastName) as a subtitle so LOs
 *   know which deal they are viewing.
 *
 * Sprint 147 — Policy template search clear button
 *   An × (clear) button inside the templateSearch input resets templateSearch to ""
 *   so admins can clear the filter with one click.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// ─── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, radius = 800): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + radius);
}
function read(rel: string): string {
  try {
    return fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");
  } catch {
    return "";
  }
}

// ─── Source files ─────────────────────────────────────────────────────────────
const disclosuresSrc = read("client/src/components/DisclosuresTab.tsx");
const dealsSrc = read("client/src/pages/Deals.tsx");
const policySrc = read("client/src/pages/PolicyBuilder.tsx");

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 145 — Disclosure status badge color for acknowledged
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 145 — Disclosure status badge color for acknowledged", () => {
  describe("A: STATUS_COLORS map has a green entry for acknowledged", () => {
    it("A1: STATUS_COLORS map is defined in DisclosuresTab", () => {
      expect(disclosuresSrc).toMatch(/STATUS_COLORS/);
    });

    it("A2: acknowledged key maps to a green Tailwind class", () => {
      const block = section(disclosuresSrc, "STATUS_COLORS", 400);
      expect(block).toMatch(/acknowledged.*green|green.*acknowledged/i);
    });

    it("A3: acknowledged badge uses bg-green and text-green classes", () => {
      const block = section(disclosuresSrc, "STATUS_COLORS", 400);
      expect(block).toMatch(/bg-green/);
      expect(block).toMatch(/text-green/);
    });

    it("A4: STATUS_COLORS is applied to the badge element in the row", () => {
      // The badge should use STATUS_COLORS[d.status] or similar
      const block = section(disclosuresSrc, "STATUS_COLORS", 2000);
      expect(block).toMatch(/STATUS_COLORS\[.*status\]|STATUS_COLORS\[d\.status\]/);
    });
  });

  describe("B: acknowledged badge is visually distinct from sent/pending", () => {
    it("B1: sent badge uses blue classes (not green)", () => {
      const block = section(disclosuresSrc, "STATUS_COLORS", 400);
      expect(block).toMatch(/sent.*blue|blue.*sent/i);
    });

    it("B2: pending badge uses amber classes (not green)", () => {
      const block = section(disclosuresSrc, "STATUS_COLORS", 400);
      expect(block).toMatch(/pending.*amber|amber.*pending/i);
    });

    it("B3: all four statuses are present in STATUS_COLORS", () => {
      const block = section(disclosuresSrc, "STATUS_COLORS", 400);
      expect(block).toMatch(/pending/);
      expect(block).toMatch(/sent/);
      expect(block).toMatch(/acknowledged/);
      expect(block).toMatch(/expired/);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 146 — Score trend modal deal header
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 146 — Score trend modal deal header", () => {
  describe("A: scoreTrendDeal state stores borrower name", () => {
    it("A1: scoreTrendDeal state type includes borrowerName field", () => {
      const block = section(dealsSrc, "scoreTrendDeal", 1200);
      expect(block).toMatch(/borrowerName|borrowerFirstName|borrowerLastName/i);
    });

    it("A2: setScoreTrendDeal call passes borrowerFirstName or borrowerName", () => {
      // The onClick handler that sets scoreTrendDeal should include borrower name
      const block = section(dealsSrc, "setScoreTrendDeal", 2000);
      expect(block).toMatch(/borrowerFirstName|borrowerLastName|borrowerName/i);
    });
  });

  describe("B: score trend modal DialogHeader shows loanNumber and borrower name", () => {
    it("B1: DialogTitle in score trend modal renders loanNumber", () => {
      const block = section(dealsSrc, "Score History", 600);
      expect(block).toMatch(/loanNumber|loan_number|loanNum/i);
    });

    it("B2: DialogDescription or subtitle renders borrower name", () => {
      // Should show borrower name below the title
      const block = section(dealsSrc, "Score History", 800);
      expect(block).toMatch(/borrowerName|borrowerFirstName|DialogDescription/i);
    });

    it("B3: modal header contains both loanNumber and borrower name references", () => {
      const block = section(dealsSrc, "Score History", 1000);
      expect(block).toMatch(/loanNumber|loanNum/i);
      expect(block).toMatch(/borrower/i);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 147 — Policy template search clear button
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 147 — Policy template search clear button", () => {
  describe("A: clear button is rendered inside the templateSearch input area", () => {
    it("A1: a clear/reset button exists near the templateSearch input", () => {
      const block = section(policySrc, "templateSearch", 2000);
      expect(block).toMatch(/clear|×|✕|setTemplateSearch.*""|setTemplateSearch.*''/i);
    });

    it("A2: clear button calls setTemplateSearch with empty string", () => {
      const block = section(policySrc, "templateSearch", 2000);
      expect(block).toMatch(/setTemplateSearch\s*\(\s*["']\s*["']\s*\)/);
    });

    it("A3: clear button is only shown when templateSearch is non-empty", () => {
      // Should be conditionally rendered: templateSearch && <button>
      const block = section(policySrc, "templateSearch", 2000);
      expect(block).toMatch(/templateSearch\s*&&|templateSearch\.length|templateSearch\.trim/i);
    });
  });

  describe("B: clear button has appropriate icon or label", () => {
    it("B1: clear button uses an X icon, × character, or aria-label for accessibility", () => {
      const block = section(policySrc, "templateSearch", 2000);
      expect(block).toMatch(/X\s*\/|XIcon|×|✕|aria-label.*clear|title.*clear/i);
    });

    it("B2: clear button is positioned inside or adjacent to the search input", () => {
      // The clear button should be within the same container as the Input
      const block = section(policySrc, "templateSearch", 2000);
      expect(block).toMatch(/relative|absolute|flex.*items|button.*onClick/i);
    });
  });

  describe("C: filteredTemplates resets when templateSearch is cleared", () => {
    it("C1: filteredTemplates uses templateSearch in its filter predicate", () => {
      const block = section(policySrc, "filteredTemplates", 800);
      expect(block).toMatch(/templateSearch/);
    });

    it("C2: when templateSearch is empty, all templates are shown", () => {
      // The filter condition must handle empty string to show all templates
      const block = section(policySrc, "filteredTemplates", 800);
      expect(block).toMatch(/trim.*===.*""|=== ""|\.trim\(\)/);
    });
  });
});
