/**
 * Feature AK: Collections Bulk Reassign
 * TDD tests — written BEFORE implementation (RED phase)
 *
 * Allows managers to select multiple collection cases and reassign them
 * to a different team member in a single action.
 */

import { describe, it, expect } from "vitest";
import {
  validateBulkReassignInput,
  buildBulkReassignAuditEntries,
  computeBulkReassignResult,
} from "./services/collectionsBulkReassignService";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CollectionCaseRow {
  id: number;
  tenantId: number;
  assignedTo: number | null;
  status: string;
}

// ─── validateBulkReassignInput ────────────────────────────────────────────────

describe("validateBulkReassignInput", () => {
  it("returns valid for a correct input", () => {
    const result = validateBulkReassignInput({ caseIds: [1, 2, 3], assignToUserId: 42 });
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("returns invalid when caseIds is empty", () => {
    const result = validateBulkReassignInput({ caseIds: [], assignToUserId: 42 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/case/i);
  });

  it("returns invalid when assignToUserId is 0 or negative", () => {
    const result = validateBulkReassignInput({ caseIds: [1], assignToUserId: 0 });
    expect(result.valid).toBe(false);
  });

  it("returns invalid when caseIds contains more than 100 items", () => {
    const caseIds = Array.from({ length: 101 }, (_, i) => i + 1);
    const result = validateBulkReassignInput({ caseIds, assignToUserId: 5 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/100/);
  });

  it("returns invalid when caseIds contains duplicates", () => {
    const result = validateBulkReassignInput({ caseIds: [1, 2, 2, 3], assignToUserId: 5 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/duplicate/i);
  });
});

// ─── buildBulkReassignAuditEntries ────────────────────────────────────────────

describe("buildBulkReassignAuditEntries", () => {
  it("creates one audit entry per case", () => {
    const cases: CollectionCaseRow[] = [
      { id: 1, tenantId: 10, assignedTo: 5, status: "open" },
      { id: 2, tenantId: 10, assignedTo: null, status: "open" },
    ];
    const entries = buildBulkReassignAuditEntries(cases, 99, 10);
    expect(entries).toHaveLength(2);
  });

  it("records the previous assignee in the before field", () => {
    const cases: CollectionCaseRow[] = [
      { id: 1, tenantId: 10, assignedTo: 5, status: "open" },
    ];
    const entries = buildBulkReassignAuditEntries(cases, 99, 10);
    expect(entries[0].before).toMatchObject({ assignedTo: 5 });
  });

  it("records the new assignee in the after field", () => {
    const cases: CollectionCaseRow[] = [
      { id: 1, tenantId: 10, assignedTo: 5, status: "open" },
    ];
    const entries = buildBulkReassignAuditEntries(cases, 99, 10);
    expect(entries[0].after).toMatchObject({ assignedTo: 99 });
  });

  it("records null previous assignee correctly", () => {
    const cases: CollectionCaseRow[] = [
      { id: 2, tenantId: 10, assignedTo: null, status: "open" },
    ];
    const entries = buildBulkReassignAuditEntries(cases, 99, 10);
    expect(entries[0].before).toMatchObject({ assignedTo: null });
  });

  it("sets the correct entity type and action", () => {
    const cases: CollectionCaseRow[] = [
      { id: 3, tenantId: 10, assignedTo: 7, status: "open" },
    ];
    const entries = buildBulkReassignAuditEntries(cases, 99, 10);
    expect(entries[0].entityType).toBe("collection_case");
    expect(entries[0].action).toBe("bulk_reassign");
  });
});

// ─── computeBulkReassignResult ────────────────────────────────────────────────

describe("computeBulkReassignResult", () => {
  it("returns correct counts for a successful reassignment", () => {
    const result = computeBulkReassignResult({
      requestedIds: [1, 2, 3, 4],
      updatedIds: [1, 2, 3, 4],
      skippedIds: [],
      newAssigneeName: "Officer Jane",
    });
    expect(result.updated).toBe(4);
    expect(result.skipped).toBe(0);
    expect(result.assigneeName).toBe("Officer Jane");
  });

  it("returns correct counts when some cases are skipped (closed/not found)", () => {
    const result = computeBulkReassignResult({
      requestedIds: [1, 2, 3],
      updatedIds: [1, 3],
      skippedIds: [2],
      newAssigneeName: "Officer Bob",
    });
    expect(result.updated).toBe(2);
    expect(result.skipped).toBe(1);
  });

  it("returns a human-readable message", () => {
    const result = computeBulkReassignResult({
      requestedIds: [1, 2],
      updatedIds: [1, 2],
      skippedIds: [],
      newAssigneeName: "Alice",
    });
    expect(typeof result.message).toBe("string");
    expect(result.message.length).toBeGreaterThan(0);
  });

  it("returns zero updated when all cases are skipped", () => {
    const result = computeBulkReassignResult({
      requestedIds: [5, 6],
      updatedIds: [],
      skippedIds: [5, 6],
      newAssigneeName: "Officer X",
    });
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(2);
  });
});
