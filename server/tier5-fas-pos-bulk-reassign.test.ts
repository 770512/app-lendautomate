/**
 * Tier 5 — Feature AS: POS Case Bulk Reassign
 * Tests for the posBulkReassignService that validates and processes
 * bulk reassignment of POS cases to a different officer.
 */
import { describe, it, expect } from "vitest";
import {
  validatePosBulkReassignInput,
  buildPosBulkReassignAuditEntries,
  computePosBulkReassignResult,
} from "./services/posBulkReassignService";

describe("Feature AS — POS Case Bulk Reassign: validatePosBulkReassignInput", () => {
  it("accepts valid input with caseIds and assignToUserId", () => {
    const result = validatePosBulkReassignInput({ caseIds: [1, 2, 3], assignToUserId: 10 });
    expect(result.valid).toBe(true);
  });

  it("rejects empty caseIds array", () => {
    const result = validatePosBulkReassignInput({ caseIds: [], assignToUserId: 10 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/at least one/i);
  });

  it("rejects caseIds array exceeding 100 items", () => {
    const caseIds = Array.from({ length: 101 }, (_, i) => i + 1);
    const result = validatePosBulkReassignInput({ caseIds, assignToUserId: 10 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/100/);
  });

  it("rejects invalid assignToUserId (zero)", () => {
    const result = validatePosBulkReassignInput({ caseIds: [1], assignToUserId: 0 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/assignToUserId/i);
  });

  it("rejects invalid assignToUserId (negative)", () => {
    const result = validatePosBulkReassignInput({ caseIds: [1], assignToUserId: -5 });
    expect(result.valid).toBe(false);
  });

  it("accepts exactly 100 caseIds (boundary)", () => {
    const caseIds = Array.from({ length: 100 }, (_, i) => i + 1);
    const result = validatePosBulkReassignInput({ caseIds, assignToUserId: 7 });
    expect(result.valid).toBe(true);
  });
});

describe("Feature AS — POS Case Bulk Reassign: buildPosBulkReassignAuditEntries", () => {
  it("returns one audit entry per case", () => {
    const entries = buildPosBulkReassignAuditEntries({
      caseIds: [10, 20, 30],
      assignToUserId: 5,
      assigneeName: "Jane Officer",
      tenantId: 1,
      actorId: 2,
    });
    expect(entries).toHaveLength(3);
  });

  it("each entry references the correct caseId", () => {
    const entries = buildPosBulkReassignAuditEntries({
      caseIds: [10, 20],
      assignToUserId: 5,
      assigneeName: "Jane Officer",
      tenantId: 1,
      actorId: 2,
    });
    expect(entries[0]!.caseId).toBe(10);
    expect(entries[1]!.caseId).toBe(20);
  });

  it("each entry contains the assignee name", () => {
    const entries = buildPosBulkReassignAuditEntries({
      caseIds: [1],
      assignToUserId: 5,
      assigneeName: "Jane Officer",
      tenantId: 1,
      actorId: 2,
    });
    expect(entries[0]!.note).toContain("Jane Officer");
  });

  it("each entry has a tenantId", () => {
    const entries = buildPosBulkReassignAuditEntries({
      caseIds: [1],
      assignToUserId: 5,
      assigneeName: "Jane Officer",
      tenantId: 99,
      actorId: 2,
    });
    expect(entries[0]!.tenantId).toBe(99);
  });
});

describe("Feature AS — POS Case Bulk Reassign: computePosBulkReassignResult", () => {
  it("returns reassigned count equal to number of caseIds", () => {
    const result = computePosBulkReassignResult({
      caseIds: [1, 2, 3, 4],
      assigneeName: "Bob Officer",
    });
    expect(result.reassignedCount).toBe(4);
  });

  it("returns the assignee name in the result", () => {
    const result = computePosBulkReassignResult({
      caseIds: [1],
      assigneeName: "Alice Manager",
    });
    expect(result.assigneeName).toBe("Alice Manager");
  });

  it("returns a success message", () => {
    const result = computePosBulkReassignResult({
      caseIds: [1, 2],
      assigneeName: "Bob Officer",
    });
    expect(result.message).toMatch(/reassigned/i);
    expect(result.message).toContain("2");
  });
});
