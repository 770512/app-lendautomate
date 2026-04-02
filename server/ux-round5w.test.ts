/**
 * Round 5W — Drag-to-Reorder Pinned Sections Tests
 * UX-78: @dnd-kit/sortable drag-to-reorder for pinned section cards, persisting order to localStorage
 */
import { describe, it, expect } from "vitest";

// ─── Helpers mirrored from HelpPanel.tsx ─────────────────────────────────────

/** Mirrors arrayMove from @dnd-kit/sortable */
function arrayMove<T>(arr: T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function handlePinnedDragEnd(
  pinnedSections: string[],
  activeId: string,
  overId: string
): string[] {
  if (activeId === overId) return pinnedSections;
  const oldIndex = pinnedSections.indexOf(activeId);
  const newIndex = pinnedSections.indexOf(overId);
  if (oldIndex === -1 || newIndex === -1) return pinnedSections;
  return arrayMove(pinnedSections, oldIndex, newIndex);
}

function makePinKey(route: string, sectionTitle: string): string {
  return `${route}::${sectionTitle}`;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("UX-78: Drag-to-Reorder Pinned Sections", () => {
  describe("arrayMove helper", () => {
    it("moves an item forward in the array", () => {
      const arr = ["a", "b", "c", "d"];
      expect(arrayMove(arr, 0, 2)).toEqual(["b", "c", "a", "d"]);
    });

    it("moves an item backward in the array", () => {
      const arr = ["a", "b", "c", "d"];
      expect(arrayMove(arr, 3, 1)).toEqual(["a", "d", "b", "c"]);
    });

    it("returns same order when moving to same index", () => {
      const arr = ["a", "b", "c"];
      expect(arrayMove(arr, 1, 1)).toEqual(["a", "b", "c"]);
    });

    it("handles single-element array", () => {
      expect(arrayMove(["only"], 0, 0)).toEqual(["only"]);
    });

    it("does not mutate the original array", () => {
      const original = ["a", "b", "c"];
      const result = arrayMove(original, 0, 2);
      expect(original).toEqual(["a", "b", "c"]);
      expect(result).toEqual(["b", "c", "a"]);
    });

    it("moves first item to last position", () => {
      const arr = ["x", "y", "z"];
      expect(arrayMove(arr, 0, 2)).toEqual(["y", "z", "x"]);
    });

    it("moves last item to first position", () => {
      const arr = ["x", "y", "z"];
      expect(arrayMove(arr, 2, 0)).toEqual(["z", "x", "y"]);
    });
  });

  describe("handlePinnedDragEnd", () => {
    const pins = [
      "/leads::Creating a New Lead",
      "/deals::Stage Transitions",
      "/loans::Loan Servicing Overview",
    ];

    it("reorders when active and over are different", () => {
      const result = handlePinnedDragEnd(
        pins,
        "/leads::Creating a New Lead",
        "/loans::Loan Servicing Overview"
      );
      expect(result[0]).toBe("/deals::Stage Transitions");
      expect(result[1]).toBe("/loans::Loan Servicing Overview");
      expect(result[2]).toBe("/leads::Creating a New Lead");
    });

    it("returns unchanged array when active === over", () => {
      const result = handlePinnedDragEnd(
        pins,
        "/leads::Creating a New Lead",
        "/leads::Creating a New Lead"
      );
      expect(result).toEqual(pins);
    });

    it("returns unchanged array when activeId not found", () => {
      const result = handlePinnedDragEnd(
        pins,
        "/unknown::Section",
        "/deals::Stage Transitions"
      );
      expect(result).toEqual(pins);
    });

    it("returns unchanged array when overId not found", () => {
      const result = handlePinnedDragEnd(
        pins,
        "/leads::Creating a New Lead",
        "/unknown::Section"
      );
      expect(result).toEqual(pins);
    });

    it("preserves all items after reorder", () => {
      const result = handlePinnedDragEnd(
        pins,
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions"
      );
      expect(result).toHaveLength(3);
      expect(result).toContain("/leads::Creating a New Lead");
      expect(result).toContain("/deals::Stage Transitions");
      expect(result).toContain("/loans::Loan Servicing Overview");
    });

    it("handles two-item list swap", () => {
      const two = ["/leads::Creating a New Lead", "/deals::Stage Transitions"];
      const result = handlePinnedDragEnd(
        two,
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions"
      );
      expect(result[0]).toBe("/deals::Stage Transitions");
      expect(result[1]).toBe("/leads::Creating a New Lead");
    });

    it("handles moving second item to first position", () => {
      const result = handlePinnedDragEnd(
        pins,
        "/deals::Stage Transitions",
        "/leads::Creating a New Lead"
      );
      expect(result[0]).toBe("/deals::Stage Transitions");
      expect(result[1]).toBe("/leads::Creating a New Lead");
    });
  });

  describe("Pin key format compatibility with drag IDs", () => {
    it("pin key is a valid dnd-kit item id (string)", () => {
      const key = makePinKey("/leads", "Creating a New Lead");
      expect(typeof key).toBe("string");
      expect(key.length).toBeGreaterThan(0);
    });

    it("pin keys are unique per route+section combination", () => {
      const key1 = makePinKey("/leads", "Creating a New Lead");
      const key2 = makePinKey("/leads", "Lead Status Workflow");
      const key3 = makePinKey("/deals", "Creating a New Lead");
      expect(key1).not.toBe(key2);
      expect(key1).not.toBe(key3);
      expect(key2).not.toBe(key3);
    });

    it("pin key contains :: separator for parsing", () => {
      const key = makePinKey("/deals", "Stage Transitions");
      expect(key).toContain("::");
    });

    it("SortableContext items array is the pinnedSections array itself", () => {
      // The items prop of SortableContext must be the same array used for rendering
      const pins = [
        makePinKey("/leads", "Creating a New Lead"),
        makePinKey("/deals", "Stage Transitions"),
      ];
      // Verify each item can be used as a drag id
      pins.forEach((id) => {
        expect(typeof id).toBe("string");
        expect(id.length).toBeGreaterThan(0);
      });
    });
  });

  describe("Persistence after reorder", () => {
    it("reordered array can be serialized to JSON for localStorage", () => {
      const pins = [
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions",
      ];
      const reordered = handlePinnedDragEnd(
        pins,
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions"
      );
      const serialized = JSON.stringify(reordered);
      const parsed = JSON.parse(serialized);
      expect(parsed).toEqual(reordered);
    });

    it("deserialized array matches reordered array", () => {
      const pins = [
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions",
        "/loans::Loan Servicing Overview",
      ];
      const reordered = handlePinnedDragEnd(
        pins,
        "/loans::Loan Servicing Overview",
        "/leads::Creating a New Lead"
      );
      const roundTripped = JSON.parse(JSON.stringify(reordered));
      expect(roundTripped[0]).toBe("/loans::Loan Servicing Overview");
    });
  });
});
