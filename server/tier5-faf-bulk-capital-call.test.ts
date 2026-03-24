/**
 * Tier 5 — Feature AF: Bulk Capital Call Issuance
 * TDD tests (written before implementation)
 *
 * Tests cover:
 * - bulkIssueCapitalCallsService: pure logic for building bulk call records
 * - Validation: at least one active tranche required
 * - Reference code uniqueness per tranche
 * - Returns one call record per active tranche
 * - Skips non-active tranches
 * - Handles partial tranche list
 * - Amount and due date applied to all calls
 * - Notes propagated to all calls
 * - Returns summary with created count and skipped count
 * - Tenant isolation in bulk call creation
 */

import { describe, it, expect } from "vitest";
import {
  buildBulkCapitalCallRecords,
  validateBulkCallInput,
  summarizeBulkCallResult,
  type BulkCallTranche,
  type BulkCallInput,
  type BulkCallRecord,
} from "./services/bulkCapitalCallService";

// ── Fixtures ─────────────────────────────────────────────────────────────────

const activeTranches: BulkCallTranche[] = [
  { id: 1, trancheLabel: "A", status: "active", loanId: 100, tenantId: 1 },
  { id: 2, trancheLabel: "B", status: "active", loanId: 100, tenantId: 1 },
  { id: 3, trancheLabel: "C", status: "active", loanId: 100, tenantId: 1 },
];

const mixedTranches: BulkCallTranche[] = [
  { id: 1, trancheLabel: "A", status: "active", loanId: 100, tenantId: 1 },
  { id: 2, trancheLabel: "B", status: "paid_off", loanId: 100, tenantId: 1 },
  { id: 3, trancheLabel: "C", status: "defaulted", loanId: 100, tenantId: 1 },
];

const baseInput: BulkCallInput = {
  loanId: 100,
  tenantId: 1,
  issuedBy: 42,
  amountCalled: 50000,
  dueDate: "2026-04-30",
  notes: "Q2 capital call",
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("bulkCapitalCallService", () => {
  // ── validateBulkCallInput ─────────────────────────────────────────────────

  describe("validateBulkCallInput", () => {
    it("returns valid when there is at least one active tranche", () => {
      const result = validateBulkCallInput(activeTranches, baseInput);
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it("returns invalid when no tranches provided", () => {
      const result = validateBulkCallInput([], baseInput);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/no.*tranche/i);
    });

    it("returns invalid when all tranches are non-active", () => {
      const nonActive: BulkCallTranche[] = [
        { id: 1, trancheLabel: "A", status: "paid_off", loanId: 100, tenantId: 1 },
        { id: 2, trancheLabel: "B", status: "defaulted", loanId: 100, tenantId: 1 },
      ];
      const result = validateBulkCallInput(nonActive, baseInput);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/no active/i);
    });

    it("returns invalid when amountCalled is zero or negative", () => {
      const result = validateBulkCallInput(activeTranches, { ...baseInput, amountCalled: 0 });
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/amount/i);
    });

    it("returns invalid when dueDate is empty", () => {
      const result = validateBulkCallInput(activeTranches, { ...baseInput, dueDate: "" });
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/due date/i);
    });
  });

  // ── buildBulkCapitalCallRecords ───────────────────────────────────────────

  describe("buildBulkCapitalCallRecords", () => {
    it("returns one record per active tranche", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records).toHaveLength(3);
    });

    it("skips non-active tranches (paid_off, defaulted)", () => {
      const records = buildBulkCapitalCallRecords(mixedTranches, baseInput);
      expect(records).toHaveLength(1);
      expect(records[0].trancheId).toBe(1);
    });

    it("applies the same amountCalled to every record", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.amountCalled === String(baseInput.amountCalled))).toBe(true);
    });

    it("applies the same dueDate to every record", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.dueDate === baseInput.dueDate)).toBe(true);
    });

    it("propagates notes to all records", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.notes === baseInput.notes)).toBe(true);
    });

    it("generates a unique referenceCode for each record", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      const codes = records.map(r => r.referenceCode);
      const uniqueCodes = new Set(codes);
      expect(uniqueCodes.size).toBe(records.length);
    });

    it("each referenceCode starts with CC-", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.referenceCode.startsWith("CC-"))).toBe(true);
    });

    it("sets status to pending for all records", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.status === "pending")).toBe(true);
    });

    it("sets tenantId from input on all records", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.tenantId === baseInput.tenantId)).toBe(true);
    });

    it("sets issuedBy from input on all records", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.issuedBy === baseInput.issuedBy)).toBe(true);
    });

    it("sets loanId from input on all records", () => {
      const records = buildBulkCapitalCallRecords(activeTranches, baseInput);
      expect(records.every(r => r.loanId === baseInput.loanId)).toBe(true);
    });

    it("returns empty array when no active tranches", () => {
      const records = buildBulkCapitalCallRecords(mixedTranches.slice(1), baseInput); // only paid_off + defaulted
      expect(records).toHaveLength(0);
    });
  });

  // ── summarizeBulkCallResult ───────────────────────────────────────────────

  describe("summarizeBulkCallResult", () => {
    it("reports created count equal to number of records", () => {
      const records: BulkCallRecord[] = [
        { trancheId: 1, trancheLabel: "A", referenceCode: "CC-1-X", amountCalled: "50000", dueDate: "2026-04-30", notes: null, status: "pending", tenantId: 1, loanId: 100, issuedBy: 42, issuedAt: Date.now() },
        { trancheId: 2, trancheLabel: "B", referenceCode: "CC-2-X", amountCalled: "50000", dueDate: "2026-04-30", notes: null, status: "pending", tenantId: 1, loanId: 100, issuedBy: 42, issuedAt: Date.now() },
      ];
      const summary = summarizeBulkCallResult(records, 3);
      expect(summary.created).toBe(2);
    });

    it("reports skipped count as totalTranches minus created", () => {
      const records: BulkCallRecord[] = [
        { trancheId: 1, trancheLabel: "A", referenceCode: "CC-1-X", amountCalled: "50000", dueDate: "2026-04-30", notes: null, status: "pending", tenantId: 1, loanId: 100, issuedBy: 42, issuedAt: Date.now() },
      ];
      const summary = summarizeBulkCallResult(records, 3);
      expect(summary.skipped).toBe(2);
    });

    it("reports zero skipped when all tranches are active", () => {
      const records: BulkCallRecord[] = activeTranches.map((t, i) => ({
        trancheId: t.id,
        trancheLabel: t.trancheLabel,
        referenceCode: `CC-${t.id}-X`,
        amountCalled: "50000",
        dueDate: "2026-04-30",
        notes: null,
        status: "pending" as const,
        tenantId: 1,
        loanId: 100,
        issuedBy: 42,
        issuedAt: Date.now(),
      }));
      const summary = summarizeBulkCallResult(records, 3);
      expect(summary.skipped).toBe(0);
    });

    it("includes referenceCodes in summary", () => {
      const records: BulkCallRecord[] = [
        { trancheId: 1, trancheLabel: "A", referenceCode: "CC-1-ABC", amountCalled: "50000", dueDate: "2026-04-30", notes: null, status: "pending", tenantId: 1, loanId: 100, issuedBy: 42, issuedAt: Date.now() },
      ];
      const summary = summarizeBulkCallResult(records, 1);
      expect(summary.referenceCodes).toContain("CC-1-ABC");
    });

    it("returns total as totalTranches param", () => {
      const summary = summarizeBulkCallResult([], 5);
      expect(summary.total).toBe(5);
    });
  });
});
