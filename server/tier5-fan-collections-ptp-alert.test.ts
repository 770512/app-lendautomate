/**
 * Feature AN: Collections Overdue PTP Escalation Alert
 *
 * Tests for the service functions that:
 * 1. Validate the ptpOverdueAlertThreshold setting value
 * 2. Determine whether the alert should be shown given a count and threshold
 * 3. Build the alert message for the UI
 * 4. Read the threshold from tenant settings with a sensible default
 */

import { describe, it, expect } from "vitest";
import {
  validatePtpOverdueAlertThreshold,
  shouldShowPtpOverdueAlert,
  buildPtpOverdueAlertMessage,
  readPtpOverdueAlertThreshold,
  PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD,
} from "./services/collectionsPtpAlertService";

describe("Feature AN: Collections Overdue PTP Escalation Alert", () => {
  // ─── validatePtpOverdueAlertThreshold ────────────────────────────────────
  describe("validatePtpOverdueAlertThreshold", () => {
    it("accepts valid integer values 1–100", () => {
      expect(validatePtpOverdueAlertThreshold(1)).toEqual({ valid: true });
      expect(validatePtpOverdueAlertThreshold(5)).toEqual({ valid: true });
      expect(validatePtpOverdueAlertThreshold(100)).toEqual({ valid: true });
    });

    it("rejects 0", () => {
      const result = validatePtpOverdueAlertThreshold(0);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/at least 1/i);
    });

    it("rejects values above 100", () => {
      const result = validatePtpOverdueAlertThreshold(101);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/at most 100/i);
    });

    it("rejects non-integer values", () => {
      const result = validatePtpOverdueAlertThreshold(3.7);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/integer/i);
    });
  });

  // ─── shouldShowPtpOverdueAlert ────────────────────────────────────────────
  describe("shouldShowPtpOverdueAlert", () => {
    it("returns true when overdue count meets the threshold", () => {
      expect(shouldShowPtpOverdueAlert(5, 5)).toBe(true);
    });

    it("returns true when overdue count exceeds the threshold", () => {
      expect(shouldShowPtpOverdueAlert(10, 5)).toBe(true);
    });

    it("returns false when overdue count is below the threshold", () => {
      expect(shouldShowPtpOverdueAlert(4, 5)).toBe(false);
    });

    it("returns false when overdue count is 0", () => {
      expect(shouldShowPtpOverdueAlert(0, 1)).toBe(false);
    });

    it("returns true when threshold is 1 and count is 1", () => {
      expect(shouldShowPtpOverdueAlert(1, 1)).toBe(true);
    });
  });

  // ─── buildPtpOverdueAlertMessage ──────────────────────────────────────────
  describe("buildPtpOverdueAlertMessage", () => {
    it("returns a message string mentioning the count", () => {
      const msg = buildPtpOverdueAlertMessage(7);
      expect(msg).toContain("7");
    });

    it("returns a message mentioning PTP or promise-to-pay", () => {
      const msg = buildPtpOverdueAlertMessage(3);
      expect(msg.toLowerCase()).toMatch(/ptp|promise.to.pay/i);
    });

    it("returns a message mentioning escalation or overdue", () => {
      const msg = buildPtpOverdueAlertMessage(3);
      expect(msg.toLowerCase()).toMatch(/overdue|escalat/i);
    });

    it("handles singular case (count = 1)", () => {
      const msg = buildPtpOverdueAlertMessage(1);
      expect(msg).toBeTruthy();
    });
  });

  // ─── readPtpOverdueAlertThreshold ─────────────────────────────────────────
  describe("readPtpOverdueAlertThreshold", () => {
    it("reads ptpOverdueAlertThreshold from a settings row", () => {
      const row = { ptpOverdueAlertThreshold: 10 } as Record<string, unknown>;
      expect(readPtpOverdueAlertThreshold(row)).toBe(10);
    });

    it("returns the default when the field is absent", () => {
      expect(readPtpOverdueAlertThreshold({})).toBe(PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD);
    });

    it("returns the default when the row is null", () => {
      expect(readPtpOverdueAlertThreshold(null)).toBe(PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD);
    });

    it("returns the default when the field is not a number", () => {
      const row = { ptpOverdueAlertThreshold: "five" } as Record<string, unknown>;
      expect(readPtpOverdueAlertThreshold(row)).toBe(PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD);
    });
  });

  // ─── PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD ──────────────────────────────────
  describe("PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD", () => {
    it("is a positive integer", () => {
      expect(Number.isInteger(PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD)).toBe(true);
      expect(PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD).toBeGreaterThan(0);
    });

    it("is 3 (reasonable default — alert when 3+ PTPs are overdue)", () => {
      expect(PTP_OVERDUE_ALERT_DEFAULT_THRESHOLD).toBe(3);
    });
  });
});
