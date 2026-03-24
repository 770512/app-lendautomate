/**
 * Feature AM: POS Case Bulk Close
 *
 * Tests for the service functions that:
 * 1. Validate bulk close input (caseIds array, outcome)
 * 2. Filter which cases are eligible for closing (not already closed/dismissed)
 * 3. Build the update payload for each case
 * 4. Compute the result summary (closed, skipped)
 */

import { describe, it, expect } from "vitest";
import {
  validateBulkClosePosInput,
  filterEligiblePosCloseCases,
  buildPosClosePayload,
  computeBulkClosePosResult,
} from "./services/posBulkCloseService";

const VALID_OUTCOMES = ["sold", "redeemed", "dismissed"] as const;

describe("Feature AM: POS Case Bulk Close", () => {
  // ─── validateBulkClosePosInput ────────────────────────────────────────────
  describe("validateBulkClosePosInput", () => {
    it("accepts valid input with caseIds and outcome", () => {
      expect(validateBulkClosePosInput({ caseIds: [1, 2, 3], outcome: "sold" })).toEqual({ valid: true });
    });

    it("rejects empty caseIds array", () => {
      const result = validateBulkClosePosInput({ caseIds: [], outcome: "sold" });
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/at least 1/i);
    });

    it("rejects caseIds array exceeding 50", () => {
      const ids = Array.from({ length: 51 }, (_, i) => i + 1);
      const result = validateBulkClosePosInput({ caseIds: ids, outcome: "sold" });
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/50/);
    });

    it("rejects invalid outcome", () => {
      const result = validateBulkClosePosInput({ caseIds: [1], outcome: "invalid_outcome" as never });
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/outcome/i);
    });

    it("accepts all valid outcomes", () => {
      for (const outcome of VALID_OUTCOMES) {
        expect(validateBulkClosePosInput({ caseIds: [1], outcome })).toEqual({ valid: true });
      }
    });
  });

  // ─── filterEligiblePosCloseCases ─────────────────────────────────────────
  describe("filterEligiblePosCloseCases", () => {
    const cases = [
      { id: 1, stage: "notice_of_default", outcome: null },
      { id: 2, stage: "sold", outcome: "sold" },           // already closed
      { id: 3, stage: "court_proceedings", outcome: null },
      { id: 4, stage: "dismissed", outcome: "dismissed" }, // already closed
      { id: 5, stage: "legal_filing", outcome: null },
    ];

    it("returns only cases without a terminal outcome", () => {
      const eligible = filterEligiblePosCloseCases(cases, [1, 2, 3, 4, 5]);
      expect(eligible.map(c => c.id)).toEqual([1, 3, 5]);
    });

    it("respects the requested caseIds filter", () => {
      const eligible = filterEligiblePosCloseCases(cases, [1, 2]);
      expect(eligible.map(c => c.id)).toEqual([1]);
    });

    it("returns empty array when all cases are already closed", () => {
      const eligible = filterEligiblePosCloseCases(cases, [2, 4]);
      expect(eligible).toHaveLength(0);
    });

    it("returns empty array when no cases match the requested IDs", () => {
      const eligible = filterEligiblePosCloseCases(cases, [99, 100]);
      expect(eligible).toHaveLength(0);
    });
  });

  // ─── buildPosClosePayload ─────────────────────────────────────────────────
  describe("buildPosClosePayload", () => {
    it("returns a payload with outcome and closedAt timestamp", () => {
      const payload = buildPosClosePayload("sold");
      expect(payload.outcome).toBe("sold");
      expect(typeof payload.closedAt).toBe("number");
      expect(payload.closedAt).toBeGreaterThan(0);
    });

    it("sets stage to the outcome value for terminal outcomes", () => {
      const payload = buildPosClosePayload("dismissed");
      expect(payload.stage).toBe("dismissed");
    });

    it("sets stage to 'sold' for sold outcome", () => {
      const payload = buildPosClosePayload("sold");
      expect(payload.stage).toBe("sold");
    });

    it("sets stage to 'redeemed' for redeemed outcome", () => {
      const payload = buildPosClosePayload("redeemed");
      expect(payload.stage).toBe("redeemed");
    });
  });

  // ─── computeBulkClosePosResult ────────────────────────────────────────────
  describe("computeBulkClosePosResult", () => {
    it("returns correct counts for a mixed batch", () => {
      const result = computeBulkClosePosResult({
        requestedIds: [1, 2, 3, 4, 5],
        closedIds: [1, 3, 5],
        skippedIds: [2, 4],
        outcome: "sold",
      });
      expect(result.closedCount).toBe(3);
      expect(result.skippedCount).toBe(2);
      expect(result.message).toMatch(/3.*case/i);
    });

    it("returns a message mentioning the outcome", () => {
      const result = computeBulkClosePosResult({
        requestedIds: [1],
        closedIds: [1],
        skippedIds: [],
        outcome: "dismissed",
      });
      expect(result.message).toMatch(/dismissed/i);
    });

    it("handles all skipped gracefully", () => {
      const result = computeBulkClosePosResult({
        requestedIds: [1, 2],
        closedIds: [],
        skippedIds: [1, 2],
        outcome: "sold",
      });
      expect(result.closedCount).toBe(0);
      expect(result.skippedCount).toBe(2);
    });
  });
});
