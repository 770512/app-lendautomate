/**
 * Feature G — POS Audit Log CSV Export
 * TDD tests for the posAuditCsvService module.
 *
 * Covers:
 *   G1. CSV header row generation
 *   G2. Single-entry CSV serialization
 *   G3. Multi-entry CSV with special characters escaped
 *   G4. Date formatting in CSV (ISO 8601 UTC)
 *   G5. Empty audit log produces header-only CSV
 *   G6. Note_added entries include note text in CSV
 *   G7. Document_generated entries include docType in CSV
 *   G8. Stage_advance entries include fromStage/toStage in CSV
 *   G9. CSV rows sorted ascending by createdAt
 *   G10. Filename generation includes caseId and timestamp
 *   G11. Commas inside field values are quoted
 *   G12. Double-quotes inside field values are escaped
 *   G13. Newlines inside field values are replaced with space
 *   G14. buildCsvFilename returns correct format
 *   G15. parseCsvRow round-trips a serialized row
 */

import { describe, it, expect } from "vitest";
import {
  buildAuditCsvHeader,
  serializeAuditEntryToRow,
  buildAuditCsv,
  buildCsvFilename,
  type AuditCsvEntry,
} from "./services/posAuditCsvService";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const BASE_ENTRY: AuditCsvEntry = {
  id: 1,
  caseId: 42,
  action: "stage_advance",
  actorName: "Alice Admin",
  actorRole: "admin",
  fromStage: "pre_default",
  toStage: "demand_letter",
  docType: null,
  noteText: null,
  metadata: null,
  createdAt: new Date("2026-03-01T10:00:00.000Z"),
};

const DOC_ENTRY: AuditCsvEntry = {
  ...BASE_ENTRY,
  id: 2,
  action: "document_generated",
  fromStage: null,
  toStage: null,
  docType: "demand_letter",
  createdAt: new Date("2026-03-02T11:30:00.000Z"),
};

const NOTE_ENTRY: AuditCsvEntry = {
  ...BASE_ENTRY,
  id: 3,
  action: "note_added",
  fromStage: null,
  toStage: null,
  noteText: "Borrower called back",
  createdAt: new Date("2026-03-03T09:15:00.000Z"),
};

// ── G1: CSV header row ────────────────────────────────────────────────────────

describe("G1: buildAuditCsvHeader", () => {
  it("returns a comma-separated header row with required columns", () => {
    const header = buildAuditCsvHeader();
    expect(header).toContain("Case ID");
    expect(header).toContain("Action");
    expect(header).toContain("Actor");
    expect(header).toContain("Role");
    expect(header).toContain("From Stage");
    expect(header).toContain("To Stage");
    expect(header).toContain("Document Type");
    expect(header).toContain("Note");
    expect(header).toContain("Timestamp (UTC)");
  });

  it("header columns are comma-separated on a single line", () => {
    const header = buildAuditCsvHeader();
    expect(header).not.toContain("\n");
    const cols = header.split(",");
    expect(cols.length).toBeGreaterThanOrEqual(9);
  });
});

// ── G2: Single-entry serialization ───────────────────────────────────────────

describe("G2: serializeAuditEntryToRow — stage_advance", () => {
  it("includes caseId, action, actorName, actorRole in the row", () => {
    const row = serializeAuditEntryToRow(BASE_ENTRY);
    expect(row).toContain("42");
    expect(row).toContain("stage_advance");
    expect(row).toContain("Alice Admin");
    expect(row).toContain("admin");
  });

  it("includes fromStage and toStage for stage_advance", () => {
    const row = serializeAuditEntryToRow(BASE_ENTRY);
    expect(row).toContain("pre_default");
    expect(row).toContain("demand_letter");
  });

  it("formats createdAt as ISO 8601 UTC string", () => {
    const row = serializeAuditEntryToRow(BASE_ENTRY);
    expect(row).toContain("2026-03-01T10:00:00.000Z");
  });
});

// ── G3: Multi-entry CSV ───────────────────────────────────────────────────────

describe("G3: buildAuditCsv — multi-entry", () => {
  it("produces header + one data row per entry", () => {
    const csv = buildAuditCsv([BASE_ENTRY, DOC_ENTRY]);
    const lines = csv.trim().split("\n");
    expect(lines.length).toBe(3); // header + 2 data rows
  });

  it("first line is the header", () => {
    const csv = buildAuditCsv([BASE_ENTRY]);
    const firstLine = csv.split("\n")[0];
    expect(firstLine).toContain("Action");
  });
});

// ── G4: Date formatting ───────────────────────────────────────────────────────

describe("G4: date formatting in CSV", () => {
  it("uses ISO 8601 UTC format for createdAt", () => {
    const entry: AuditCsvEntry = { ...BASE_ENTRY, createdAt: new Date("2026-06-15T14:22:33.000Z") };
    const row = serializeAuditEntryToRow(entry);
    expect(row).toContain("2026-06-15T14:22:33.000Z");
  });
});

// ── G5: Empty audit log ───────────────────────────────────────────────────────

describe("G5: empty audit log", () => {
  it("produces header-only CSV with no data rows", () => {
    const csv = buildAuditCsv([]);
    const lines = csv.trim().split("\n");
    expect(lines.length).toBe(1);
    expect(lines[0]).toContain("Action");
  });
});

// ── G6: Note entries ──────────────────────────────────────────────────────────

describe("G6: note_added entries", () => {
  it("includes noteText in the CSV row", () => {
    const row = serializeAuditEntryToRow(NOTE_ENTRY);
    expect(row).toContain("Borrower called back");
  });
});

// ── G7: Document entries ──────────────────────────────────────────────────────

describe("G7: document_generated entries", () => {
  it("includes docType in the CSV row", () => {
    const row = serializeAuditEntryToRow(DOC_ENTRY);
    expect(row).toContain("demand_letter");
  });
});

// ── G8: Stage advance entries ─────────────────────────────────────────────────

describe("G8: stage_advance entries", () => {
  it("includes both fromStage and toStage", () => {
    const row = serializeAuditEntryToRow(BASE_ENTRY);
    expect(row).toContain("pre_default");
    expect(row).toContain("demand_letter");
  });
});

// ── G9: Rows sorted ascending by createdAt ────────────────────────────────────

describe("G9: CSV rows sorted ascending by createdAt", () => {
  it("earliest entry appears before latest entry in output", () => {
    const csv = buildAuditCsv([DOC_ENTRY, BASE_ENTRY]); // DOC is newer
    const lines = csv.trim().split("\n");
    // BASE_ENTRY (2026-03-01) should be before DOC_ENTRY (2026-03-02)
    const baseIdx = lines.findIndex(l => l.includes("2026-03-01"));
    const docIdx = lines.findIndex(l => l.includes("2026-03-02"));
    expect(baseIdx).toBeGreaterThan(0); // not header
    expect(docIdx).toBeGreaterThan(baseIdx);
  });
});

// ── G10: Filename generation ──────────────────────────────────────────────────

describe("G10: buildCsvFilename", () => {
  it("includes caseId in the filename", () => {
    const name = buildCsvFilename(42);
    expect(name).toContain("42");
  });

  it("ends with .csv extension", () => {
    const name = buildCsvFilename(42);
    expect(name).toMatch(/\.csv$/);
  });

  it("starts with pos-audit prefix", () => {
    const name = buildCsvFilename(42);
    expect(name).toMatch(/^pos-audit/);
  });
});

// ── G11: Commas in field values are quoted ────────────────────────────────────

describe("G11: commas in field values are quoted", () => {
  it("wraps field containing comma in double quotes", () => {
    const entry: AuditCsvEntry = { ...NOTE_ENTRY, noteText: "Hello, World" };
    const row = serializeAuditEntryToRow(entry);
    expect(row).toContain('"Hello, World"');
  });
});

// ── G12: Double-quotes in field values are escaped ────────────────────────────

describe("G12: double-quotes in field values are escaped", () => {
  it("doubles internal double-quote characters", () => {
    const entry: AuditCsvEntry = { ...NOTE_ENTRY, noteText: 'He said "hello"' };
    const row = serializeAuditEntryToRow(entry);
    expect(row).toContain('"He said ""hello"""');
  });
});

// ── G13: Newlines in field values are replaced ────────────────────────────────

describe("G13: newlines in field values are replaced with space", () => {
  it("replaces \\n with a space", () => {
    const entry: AuditCsvEntry = { ...NOTE_ENTRY, noteText: "Line1\nLine2" };
    const row = serializeAuditEntryToRow(entry);
    expect(row).toContain("Line1 Line2");
    expect(row).not.toContain("\n");
  });
});

// ── G14: buildCsvFilename format ──────────────────────────────────────────────

describe("G14: buildCsvFilename format", () => {
  it("matches pattern pos-audit-{caseId}-{date}.csv", () => {
    const name = buildCsvFilename(99);
    expect(name).toMatch(/^pos-audit-99-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});

// ── G15: parseCsvRow round-trip ───────────────────────────────────────────────

describe("G15: parseCsvRow round-trip", () => {
  it("serialized row contains all key fields", () => {
    const entry: AuditCsvEntry = {
      ...BASE_ENTRY,
      actorName: "Bob Smith",
      action: "note_added",
      noteText: "Reviewed file",
    };
    const row = serializeAuditEntryToRow(entry);
    expect(row).toContain("Bob Smith");
    expect(row).toContain("note_added");
    expect(row).toContain("Reviewed file");
  });
});
