/**
 * POS Case Notes Service
 * Pure logic for validating and formatting POS case officer notes.
 * Feature AD: POS Case Notes
 */

const MAX_NOTE_LENGTH = 2000;

export interface NoteValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validate the content of a POS case note.
 * Trims whitespace before checking length.
 */
export function validateNoteContent(content: string): NoteValidationResult {
  const trimmed = content.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: "Note content cannot be empty." };
  }
  if (trimmed.length > MAX_NOTE_LENGTH) {
    return {
      valid: false,
      error: `Note content must not exceed ${MAX_NOTE_LENGTH} characters (got ${trimmed.length}).`,
    };
  }
  return { valid: true };
}

export interface PosNoteRow {
  id: number;
  content: string;
  createdAt: Date;
  authorName: string | null;
}

export interface PosNoteDisplay {
  id: number;
  content: string;
  createdAt: Date;
  authorName: string;
}

/**
 * Format a raw POS note DB row for display.
 * Replaces null authorName with "Unknown".
 */
export function formatNoteForDisplay(row: PosNoteRow): PosNoteDisplay {
  return {
    id: row.id,
    content: row.content,
    createdAt: row.createdAt,
    authorName: row.authorName ?? "Unknown",
  };
}

/**
 * Sort POS notes in descending order (newest first).
 * Does not mutate the input array.
 */
export function sortNotesByDate(notes: PosNoteRow[]): PosNoteRow[] {
  return [...notes].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );
}

const SNIPPET_MAX = 80;

/**
 * Build a short activity description for a note event.
 * Used when logging a note addition to the POS audit trail.
 */
export function buildNoteActivityDescription(
  authorName: string | null,
  content: string
): string {
  const author = authorName ?? "Unknown";
  const snippet =
    content.length > SNIPPET_MAX
      ? content.slice(0, SNIPPET_MAX) + "..."
      : content;
  return `${author}: ${snippet}`;
}
