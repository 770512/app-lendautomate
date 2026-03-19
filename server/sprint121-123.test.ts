/**
 * Sprint 121-123 — RED phase tests
 *
 * Sprint 121: Intake Forms delete — Delete button with confirmation dialog per row
 * Sprint 122: Undo indicator — badge/counter showing undoStack depth in template editor
 * Sprint 123: Review tooltip deal links — clickable /deals/:id links in Review chip tooltip
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function read(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

/** Extract a window of text around the first occurrence of `anchor` */
function section(src: string, anchor: string, size = 2000): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + size);
}

// ─── Sprint 121 ───────────────────────────────────────────────────────────────
describe("Sprint 121 — Intake Forms delete", () => {
  const src = read("client/src/pages/IntakeFormBuilder.tsx");

  describe("A — deleteForm mutation is wired up", () => {
    it("A1: trpc.intakeForms.deleteForm mutation is called", () => {
      expect(src).toMatch(/intakeForms\.deleteForm/);
    });

    it("A2: onSuccess invalidates or refetches the forms list", () => {
      const block = section(src, "deleteForm", 1200);
      expect(block).toMatch(/refetchFormsList|invalidate|listForms/);
    });

    it("A3: onError shows a toast error", () => {
      const block = section(src, "deleteForm", 1200);
      expect(block).toMatch(/toast\.error/);
    });
  });

  describe("B — Confirmation dialog before deletion", () => {
    it("B1: a confirmation dialog or AlertDialog is present in the file", () => {
      expect(src).toMatch(/AlertDialog|confirm.*delete|deleteConfirm|confirmDelete|showDeleteConfirm/i);
    });

    it("B2: the dialog asks the user to confirm deletion", () => {
      // Should contain a confirmation message or 'Are you sure' style text
      expect(src).toMatch(/Are you sure|confirm.*delet|delet.*confirm|cannot be undone|permanently/i);
    });

    it("B3: a Delete button per row calls the mutation with the form id", () => {
      const block = section(src, "deleteForm", 1200);
      // The mutation should be called with an id
      expect(block).toMatch(/\.mutate\(|\.mutateAsync\(/);
    });
  });

  describe("C — UX: loading state and list refresh", () => {
    it("C1: isPending or isLoading is used to disable the delete button during deletion", () => {
      const block = section(src, "deleteForm", 1200);
      expect(block).toMatch(/isPending|isLoading|disabled/);
    });
  });
});

// ─── Sprint 122 ───────────────────────────────────────────────────────────────
describe("Sprint 122 — Undo indicator badge", () => {
  const src = read("client/src/pages/DocTemplates.tsx");

  describe("A — undoStack length is read for the indicator", () => {
    it("A1: undoStack.current.length is referenced in the render/JSX", () => {
      expect(src).toMatch(/undoStack\.current\.length|undoStack\.current\?\.length/);
    });

    it("A2: the indicator is only shown when the stack is non-empty (length > 0)", () => {
      // Conditional render: undoStack.current.length > 0 or similar
      expect(src).toMatch(/undoStack\.current\.length\s*[>!]/);
    });
  });

  describe("B — Visual badge or counter is rendered", () => {
    it("B1: a badge, span, or counter element displays the undo count", () => {
      const block = section(src, "undoStack.current.length", 600);
      expect(block).toMatch(/<span|<Badge|badge|counter|undoStack\.current\.length/i);
    });

    it("B2: the undo symbol (⟲, ↩, Ctrl+Z, or 'undo') appears near the counter", () => {
      const block = section(src, "undoStack.current.length", 800);
      expect(block).toMatch(/⟲|↩|Ctrl\+Z|undo|Undo/i);
    });
  });
});

// ─── Sprint 123 ───────────────────────────────────────────────────────────────
describe("Sprint 123 — Review tooltip deal links", () => {
  const src = read("client/src/pages/Deals.tsx");

  describe("A — Each deal in the tooltip is a navigable link", () => {
    it("A1: a Link component or anchor tag is used inside the tooltip content", () => {
      const block = section(src, "reviewDeals", 1200);
      expect(block).toMatch(/<Link|<a\s|href=|navigate\(/);
    });

    it("A2: the link points to /deals/:id using the deal's id", () => {
      const block = section(src, "reviewDeals", 1200);
      expect(block).toMatch(/\/deals\/.*\.id|`\/deals\/\$\{|deals.*id/);
    });
  });

  describe("B — Tooltip remains functional after adding links", () => {
    it("B1: TooltipContent still wraps the deal list", () => {
      const block = section(src, "reviewDeals", 1200);
      expect(block).toMatch(/TooltipContent/);
    });

    it("B2: borrowerFirstName or borrowerLastName is still rendered as link text", () => {
      const block = section(src, "reviewDeals", 1200);
      expect(block).toMatch(/borrowerFirstName|borrowerLastName/);
    });
  });

  describe("C — Navigation closes the tooltip", () => {
    it("C1: navigate() or Link href is used (not just a visual element)", () => {
      const block = section(src, "reviewDeals", 1200);
      // Must be an actual navigable element
      expect(block).toMatch(/navigate\(|href=.*deals|to=.*deals|Link.*deals/);
    });
  });
});
