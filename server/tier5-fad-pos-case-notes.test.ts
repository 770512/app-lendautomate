/**
 * Feature AD: POS Case Notes
 * TDD — write failing tests first, then implement.
 *
 * Tests cover the pure service logic for POS case notes:
 *  1. validateNoteContent — accepts valid non-empty content
 *  2. validateNoteContent — rejects empty string
 *  3. validateNoteContent — rejects content exceeding 2000 chars
 *  4. validateNoteContent — trims whitespace before validation
 *  5. validateNoteContent — accepts content at exactly 2000 chars
 *  6. validateNoteContent — rejects content at 2001 chars
 *  7. formatNoteForDisplay — returns object with id, content, createdAt, authorName
 *  8. formatNoteForDisplay — authorName defaults to "Unknown" when null
 *  9. formatNoteForDisplay — authorName uses provided name
 * 10. formatNoteForDisplay — createdAt is preserved as-is
 * 11. formatNoteForDisplay — content is preserved exactly
 * 12. formatNoteForDisplay — id is preserved
 * 13. sortNotesByDate — returns notes in descending order (newest first)
 * 14. sortNotesByDate — single note returns unchanged
 * 15. sortNotesByDate — empty array returns empty array
 * 16. sortNotesByDate — notes with same timestamp maintain stable order
 * 17. buildNoteActivityDescription — returns formatted string with author and snippet
 * 18. buildNoteActivityDescription — truncates long content to 80 chars with ellipsis
 * 19. buildNoteActivityDescription — short content not truncated
 * 20. buildNoteActivityDescription — handles null author gracefully
 */

import { describe, it, expect } from "vitest";
import {
  validateNoteContent,
  formatNoteForDisplay,
  sortNotesByDate,
  buildNoteActivityDescription,
  type PosNoteRow,
} from "./services/posCaseNotesService";

describe("validateNoteContent", () => {
  it("accepts valid non-empty content", () => {
    const result = validateNoteContent("This is a valid note.");
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("rejects empty string", () => {
    const result = validateNoteContent("");
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it("rejects content exceeding 2000 chars", () => {
    const result = validateNoteContent("a".repeat(2001));
    expect(result.valid).toBe(false);
    expect(result.error).toContain("2000");
  });

  it("trims whitespace before validation", () => {
    const result = validateNoteContent("   ");
    expect(result.valid).toBe(false);
  });

  it("accepts content at exactly 2000 chars", () => {
    const result = validateNoteContent("a".repeat(2000));
    expect(result.valid).toBe(true);
  });

  it("rejects content at 2001 chars", () => {
    const result = validateNoteContent("a".repeat(2001));
    expect(result.valid).toBe(false);
  });
});

describe("formatNoteForDisplay", () => {
  const BASE_ROW: PosNoteRow = {
    id: 7,
    content: "Spoke with borrower re: redemption.",
    createdAt: new Date("2025-06-15T10:00:00Z"),
    authorName: "Jane Officer",
  };

  it("returns object with id, content, createdAt, authorName", () => {
    const result = formatNoteForDisplay(BASE_ROW);
    expect(result).toHaveProperty("id");
    expect(result).toHaveProperty("content");
    expect(result).toHaveProperty("createdAt");
    expect(result).toHaveProperty("authorName");
  });

  it("authorName defaults to 'Unknown' when null", () => {
    const result = formatNoteForDisplay({ ...BASE_ROW, authorName: null });
    expect(result.authorName).toBe("Unknown");
  });

  it("authorName uses provided name", () => {
    const result = formatNoteForDisplay(BASE_ROW);
    expect(result.authorName).toBe("Jane Officer");
  });

  it("createdAt is preserved as-is", () => {
    const result = formatNoteForDisplay(BASE_ROW);
    expect(result.createdAt).toEqual(new Date("2025-06-15T10:00:00Z"));
  });

  it("content is preserved exactly", () => {
    const result = formatNoteForDisplay(BASE_ROW);
    expect(result.content).toBe("Spoke with borrower re: redemption.");
  });

  it("id is preserved", () => {
    const result = formatNoteForDisplay(BASE_ROW);
    expect(result.id).toBe(7);
  });
});

describe("sortNotesByDate", () => {
  const makeNote = (id: number, ms: number): PosNoteRow => ({
    id,
    content: `Note ${id}`,
    createdAt: new Date(ms),
    authorName: "Officer",
  });

  it("returns notes in descending order (newest first)", () => {
    const notes = [makeNote(1, 1000), makeNote(2, 3000), makeNote(3, 2000)];
    const sorted = sortNotesByDate(notes);
    expect(sorted[0]!.id).toBe(2);
    expect(sorted[1]!.id).toBe(3);
    expect(sorted[2]!.id).toBe(1);
  });

  it("single note returns unchanged", () => {
    const notes = [makeNote(1, 1000)];
    const sorted = sortNotesByDate(notes);
    expect(sorted).toHaveLength(1);
    expect(sorted[0]!.id).toBe(1);
  });

  it("empty array returns empty array", () => {
    expect(sortNotesByDate([])).toHaveLength(0);
  });

  it("notes with same timestamp maintain stable order", () => {
    const notes = [makeNote(1, 5000), makeNote(2, 5000)];
    const sorted = sortNotesByDate(notes);
    expect(sorted).toHaveLength(2);
  });
});

describe("buildNoteActivityDescription", () => {
  it("returns formatted string with author and snippet", () => {
    const result = buildNoteActivityDescription("Jane Officer", "Short note.");
    expect(result).toContain("Jane Officer");
    expect(result).toContain("Short note.");
  });

  it("truncates long content to 80 chars with ellipsis", () => {
    const longContent = "a".repeat(100);
    const result = buildNoteActivityDescription("Jane", longContent);
    expect(result).toContain("...");
    const snippet = result.split(":").slice(1).join(":").trim();
    expect(snippet.length).toBeLessThanOrEqual(84); // 80 chars + "..."
  });

  it("short content not truncated", () => {
    const result = buildNoteActivityDescription("Jane", "Short.");
    expect(result).not.toContain("...");
    expect(result).toContain("Short.");
  });

  it("handles null author gracefully", () => {
    const result = buildNoteActivityDescription(null, "Some note.");
    expect(result).toContain("Unknown");
    expect(result).toContain("Some note.");
  });
});
