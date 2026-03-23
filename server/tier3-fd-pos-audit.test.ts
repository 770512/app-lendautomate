/**
 * Feature D: POS Timeline Audit Trail
 * TDD tests for posAuditService — pure business logic, no DB calls.
 *
 * Covers:
 *   A. Audit entry creation
 *   B. Timeline formatting
 *   C. Actor resolution
 *   D. Document attachment in entries
 *   E. Timeline ordering and filtering
 */

import { describe, it, expect } from "vitest";
import {
  buildAuditEntry,
  formatTimeline,
  resolveActor,
  filterTimelineByDateRange,
  sortTimelineDesc,
  getLatestEntryForStage,
  summarizeTimeline,
  type PosAuditEntry,
  type TimelineActor,
} from "./services/posAuditService";

// ── A. Audit entry creation ──────────────────────────────────────────────────

describe("Feature D: POS Audit — Audit entry creation", () => {
  it("A1: buildAuditEntry returns correct caseId", () => {
    const entry = buildAuditEntry({
      caseId: 42,
      tenantId: 1,
      action: "stage_advance",
      fromStage: "notice_of_default",
      toStage: "demand_letter",
      actorId: 10,
      actorName: "Jane Smith",
      actorRole: "admin",
      documentGenerated: null,
      notes: null,
      occurredAt: new Date("2025-01-15T10:00:00Z"),
    });
    expect(entry.caseId).toBe(42);
  });

  it("A2: buildAuditEntry sets action correctly", () => {
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "document_generated",
      fromStage: null,
      toStage: null,
      actorId: 5,
      actorName: "System",
      actorRole: "system",
      documentGenerated: "demand_letter",
      notes: null,
      occurredAt: new Date(),
    });
    expect(entry.action).toBe("document_generated");
  });

  it("A3: buildAuditEntry captures fromStage and toStage", () => {
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "stage_advance",
      fromStage: "demand_letter",
      toStage: "legal_filing",
      actorId: 1,
      actorName: "Admin",
      actorRole: "admin",
      documentGenerated: null,
      notes: null,
      occurredAt: new Date(),
    });
    expect(entry.fromStage).toBe("demand_letter");
    expect(entry.toStage).toBe("legal_filing");
  });

  it("A4: buildAuditEntry captures documentGenerated", () => {
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "document_generated",
      fromStage: null,
      toStage: null,
      actorId: 1,
      actorName: "System",
      actorRole: "system",
      documentGenerated: "redemption_notice",
      notes: null,
      occurredAt: new Date(),
    });
    expect(entry.documentGenerated).toBe("redemption_notice");
  });

  it("A5: buildAuditEntry captures notes", () => {
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "note_added",
      fromStage: null,
      toStage: null,
      actorId: 1,
      actorName: "Admin",
      actorRole: "admin",
      documentGenerated: null,
      notes: "Borrower contacted by phone",
      occurredAt: new Date(),
    });
    expect(entry.notes).toBe("Borrower contacted by phone");
  });

  it("A6: buildAuditEntry captures occurredAt timestamp", () => {
    const ts = new Date("2025-06-01T09:30:00Z");
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "stage_advance",
      fromStage: "notice_of_default",
      toStage: "demand_letter",
      actorId: 1,
      actorName: "Admin",
      actorRole: "admin",
      documentGenerated: null,
      notes: null,
      occurredAt: ts,
    });
    expect(entry.occurredAt).toEqual(ts);
  });
});

// ── B. Timeline formatting ────────────────────────────────────────────────────

describe("Feature D: POS Audit — Timeline formatting", () => {
  const makeEntry = (overrides: Partial<PosAuditEntry> = {}): PosAuditEntry => ({
    caseId: 1,
    tenantId: 1,
    action: "stage_advance",
    fromStage: "notice_of_default",
    toStage: "demand_letter",
    actorId: 1,
    actorName: "Jane Smith",
    actorRole: "admin",
    documentGenerated: null,
    notes: null,
    occurredAt: new Date("2025-01-15T10:00:00Z"),
    ...overrides,
  });

  it("B1: formatTimeline returns array of same length as input", () => {
    const entries = [makeEntry(), makeEntry({ action: "document_generated" })];
    const formatted = formatTimeline(entries);
    expect(formatted).toHaveLength(2);
  });

  it("B2: formatTimeline stage_advance entry has human-readable label", () => {
    const [item] = formatTimeline([makeEntry()]);
    expect(item.label).toContain("Stage Advanced");
  });

  it("B3: formatTimeline document_generated entry has correct label", () => {
    const [item] = formatTimeline([makeEntry({ action: "document_generated", documentGenerated: "demand_letter" })]);
    expect(item.label).toContain("Document Generated");
  });

  it("B4: formatTimeline note_added entry has correct label", () => {
    const [item] = formatTimeline([makeEntry({ action: "note_added", notes: "Test note" })]);
    expect(item.label).toContain("Note");
  });

  it("B5: formatTimeline case_created entry has correct label", () => {
    const [item] = formatTimeline([makeEntry({ action: "case_created" })]);
    expect(item.label).toContain("Case Created");
  });

  it("B6: formatTimeline entry includes actorName", () => {
    const [item] = formatTimeline([makeEntry({ actorName: "Bob Jones" })]);
    expect(item.actorName).toBe("Bob Jones");
  });

  it("B7: formatTimeline entry includes occurredAt", () => {
    const ts = new Date("2025-03-10T14:00:00Z");
    const [item] = formatTimeline([makeEntry({ occurredAt: ts })]);
    expect(item.occurredAt).toEqual(ts);
  });
});

// ── C. Actor resolution ───────────────────────────────────────────────────────

describe("Feature D: POS Audit — Actor resolution", () => {
  it("C1: resolveActor returns admin display name for admin role", () => {
    const actor = resolveActor({ id: 1, name: "Jane Smith", role: "admin" });
    expect(actor.displayName).toBe("Jane Smith");
    expect(actor.badge).toBe("Admin");
  });

  it("C2: resolveActor returns system badge for system role", () => {
    const actor = resolveActor({ id: 0, name: "System", role: "system" });
    expect(actor.badge).toBe("System");
  });

  it("C3: resolveActor returns user badge for user role", () => {
    const actor = resolveActor({ id: 5, name: "John Doe", role: "user" });
    expect(actor.badge).toBe("User");
  });

  it("C4: resolveActor falls back to Unknown when name is null", () => {
    const actor = resolveActor({ id: 1, name: null, role: "admin" });
    expect(actor.displayName).toBe("Unknown");
  });
});

// ── D. Document attachment in entries ─────────────────────────────────────────

describe("Feature D: POS Audit — Document attachment", () => {
  it("D1: entry with documentGenerated has hasDocument=true", () => {
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "document_generated",
      fromStage: null,
      toStage: null,
      actorId: 1,
      actorName: "System",
      actorRole: "system",
      documentGenerated: "sale_notice",
      notes: null,
      occurredAt: new Date(),
    });
    expect(entry.documentGenerated).not.toBeNull();
  });

  it("D2: entry without documentGenerated has documentGenerated=null", () => {
    const entry = buildAuditEntry({
      caseId: 1,
      tenantId: 1,
      action: "stage_advance",
      fromStage: "demand_letter",
      toStage: "legal_filing",
      actorId: 1,
      actorName: "Admin",
      actorRole: "admin",
      documentGenerated: null,
      notes: null,
      occurredAt: new Date(),
    });
    expect(entry.documentGenerated).toBeNull();
  });

  it("D3: formatTimeline entry with document includes documentType", () => {
    const entry: PosAuditEntry = {
      caseId: 1,
      tenantId: 1,
      action: "document_generated",
      fromStage: null,
      toStage: null,
      actorId: 1,
      actorName: "System",
      actorRole: "system",
      documentGenerated: "demand_letter",
      notes: null,
      occurredAt: new Date(),
    };
    const [item] = formatTimeline([entry]);
    expect(item.documentType).toBe("demand_letter");
  });
});

// ── E. Timeline ordering and filtering ───────────────────────────────────────

describe("Feature D: POS Audit — Timeline ordering and filtering", () => {
  const makeEntry = (date: string, action = "stage_advance"): PosAuditEntry => ({
    caseId: 1,
    tenantId: 1,
    action: action as PosAuditEntry["action"],
    fromStage: null,
    toStage: null,
    actorId: 1,
    actorName: "Admin",
    actorRole: "admin",
    documentGenerated: null,
    notes: null,
    occurredAt: new Date(date),
  });

  it("E1: sortTimelineDesc returns newest first", () => {
    const entries = [
      makeEntry("2025-01-01"),
      makeEntry("2025-03-01"),
      makeEntry("2025-02-01"),
    ];
    const sorted = sortTimelineDesc(entries);
    expect(sorted[0].occurredAt.getTime()).toBeGreaterThan(sorted[1].occurredAt.getTime());
    expect(sorted[1].occurredAt.getTime()).toBeGreaterThan(sorted[2].occurredAt.getTime());
  });

  it("E2: filterTimelineByDateRange excludes entries before from", () => {
    const entries = [makeEntry("2025-01-01"), makeEntry("2025-06-01")];
    const filtered = filterTimelineByDateRange(entries, new Date("2025-03-01"), null);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].occurredAt.getFullYear()).toBe(2025);
    expect(filtered[0].occurredAt.getUTCMonth()).toBe(5); // June = 5
  });

  it("E3: filterTimelineByDateRange excludes entries after to", () => {
    const entries = [makeEntry("2025-01-01"), makeEntry("2025-06-01")];
    const filtered = filterTimelineByDateRange(entries, null, new Date("2025-03-01"));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].occurredAt.getUTCMonth()).toBe(0); // January
  });

  it("E4: filterTimelineByDateRange with null bounds returns all entries", () => {
    const entries = [makeEntry("2025-01-01"), makeEntry("2025-06-01")];
    const filtered = filterTimelineByDateRange(entries, null, null);
    expect(filtered).toHaveLength(2);
  });

  it("E5: getLatestEntryForStage returns most recent entry for a given toStage", () => {
    const entries = [
      makeEntry("2025-01-01"),
      { ...makeEntry("2025-03-01"), toStage: "demand_letter" },
      { ...makeEntry("2025-02-01"), toStage: "demand_letter" },
    ];
    const latest = getLatestEntryForStage(entries, "demand_letter");
    expect(latest?.occurredAt.getUTCMonth()).toBe(2); // March
  });

  it("E6: getLatestEntryForStage returns null when no entry matches", () => {
    const entries = [makeEntry("2025-01-01")];
    const latest = getLatestEntryForStage(entries, "sale_scheduled");
    expect(latest).toBeNull();
  });

  it("E7: summarizeTimeline returns correct counts", () => {
    const entries = [
      makeEntry("2025-01-01", "stage_advance"),
      makeEntry("2025-02-01", "document_generated"),
      makeEntry("2025-03-01", "stage_advance"),
      makeEntry("2025-04-01", "note_added"),
    ];
    const summary = summarizeTimeline(entries);
    expect(summary.totalEntries).toBe(4);
    expect(summary.stageAdvances).toBe(2);
    expect(summary.documentsGenerated).toBe(1);
    expect(summary.notes).toBe(1);
  });
});
