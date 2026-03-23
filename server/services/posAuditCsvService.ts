/**
 * posAuditCsvService — POS Audit Log CSV Export
 *
 * Pure business logic for serializing POS audit log entries to CSV format.
 * No DB access — takes pre-fetched entries and returns a CSV string.
 */

export type PosAuditAction =
  | "case_created"
  | "stage_advance"
  | "document_generated"
  | "note_added"
  | "milestone_updated";

export interface AuditCsvEntry {
  id: number;
  caseId: number;
  action: PosAuditAction | string;
  actorName: string;
  actorRole: string;
  fromStage: string | null;
  toStage: string | null;
  docType: string | null;
  noteText: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

// ── CSV helpers ───────────────────────────────────────────────────────────────

/**
 * Escapes a single CSV field value per RFC 4180:
 * - Replace newlines with a space
 * - If the value contains a comma or double-quote, wrap in double-quotes
 * - Double any internal double-quote characters
 */
function escapeField(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  // Replace newlines with space
  let v = String(value).replace(/\r?\n/g, " ");
  // If contains comma or double-quote, wrap in quotes and escape internal quotes
  if (v.includes(",") || v.includes('"')) {
    v = '"' + v.replace(/"/g, '""') + '"';
  }
  return v;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the CSV header row (no trailing newline).
 */
export function buildAuditCsvHeader(): string {
  return [
    "Case ID",
    "Action",
    "Actor",
    "Role",
    "From Stage",
    "To Stage",
    "Document Type",
    "Note",
    "Timestamp (UTC)",
  ].join(",");
}

/**
 * Serializes a single audit entry to a CSV data row (no trailing newline).
 */
export function serializeAuditEntryToRow(entry: AuditCsvEntry): string {
  return [
    escapeField(String(entry.caseId)),
    escapeField(entry.action),
    escapeField(entry.actorName),
    escapeField(entry.actorRole),
    escapeField(entry.fromStage),
    escapeField(entry.toStage),
    escapeField(entry.docType),
    escapeField(entry.noteText),
    escapeField(entry.createdAt.toISOString()),
  ].join(",");
}

/**
 * Builds a complete CSV string from an array of audit entries.
 * Entries are sorted ascending by createdAt before serialization.
 */
export function buildAuditCsv(entries: AuditCsvEntry[]): string {
  const sorted = [...entries].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  );
  const rows = [buildAuditCsvHeader(), ...sorted.map(serializeAuditEntryToRow)];
  return rows.join("\n");
}

/**
 * Generates a filename for the CSV export.
 * Format: pos-audit-{caseId}-{YYYY-MM-DD}.csv
 */
export function buildCsvFilename(caseId: number, now: Date = new Date()): string {
  const date = now.toISOString().slice(0, 10); // YYYY-MM-DD
  return `pos-audit-${caseId}-${date}.csv`;
}
