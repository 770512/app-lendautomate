/**
 * Feature AL: Capital Call Lead-Time Setting in Tenant Settings UI
 *
 * Tests for the service functions that:
 * 1. Validate the capitalCallDeadlineReminderDays setting value
 * 2. Merge the setting into the tenant settings update payload
 * 3. Read the setting back from stored tenant settings
 * 4. Provide a default when the setting is absent
 */

import { describe, it, expect } from "vitest";
import {
  validateCapitalCallLeadTimeSetting,
  buildCapitalCallLeadTimeSettingPatch,
  readCapitalCallLeadTimeSetting,
  CAPITAL_CALL_LEAD_TIME_DEFAULT,
} from "./services/capitalCallLeadTimeSettingService";

describe("Feature AL: Capital Call Lead-Time Setting", () => {
  // ─── validateCapitalCallLeadTimeSetting ───────────────────────────────────
  describe("validateCapitalCallLeadTimeSetting", () => {
    it("accepts valid integer values in range 1–30", () => {
      expect(validateCapitalCallLeadTimeSetting(1)).toEqual({ valid: true });
      expect(validateCapitalCallLeadTimeSetting(2)).toEqual({ valid: true });
      expect(validateCapitalCallLeadTimeSetting(14)).toEqual({ valid: true });
      expect(validateCapitalCallLeadTimeSetting(30)).toEqual({ valid: true });
    });

    it("rejects values below 1", () => {
      const result = validateCapitalCallLeadTimeSetting(0);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/at least 1/i);
    });

    it("rejects values above 30", () => {
      const result = validateCapitalCallLeadTimeSetting(31);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/at most 30/i);
    });

    it("rejects non-integer values", () => {
      const result = validateCapitalCallLeadTimeSetting(2.5);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/integer/i);
    });

    it("rejects NaN", () => {
      const result = validateCapitalCallLeadTimeSetting(NaN);
      expect(result.valid).toBe(false);
    });
  });

  // ─── buildCapitalCallLeadTimeSettingPatch ─────────────────────────────────
  describe("buildCapitalCallLeadTimeSettingPatch", () => {
    it("returns a patch object with capitalCallDeadlineReminderDays", () => {
      const patch = buildCapitalCallLeadTimeSettingPatch(3);
      expect(patch).toEqual({ capitalCallDeadlineReminderDays: 3 });
    });

    it("rounds float to integer in the patch", () => {
      const patch = buildCapitalCallLeadTimeSettingPatch(2.9);
      expect(patch.capitalCallDeadlineReminderDays).toBe(3);
    });

    it("clamps to minimum 1 if value is 0", () => {
      const patch = buildCapitalCallLeadTimeSettingPatch(0);
      expect(patch.capitalCallDeadlineReminderDays).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── readCapitalCallLeadTimeSetting ───────────────────────────────────────
  describe("readCapitalCallLeadTimeSetting", () => {
    it("reads capitalCallDeadlineReminderDays from a settings row", () => {
      const row = { capitalCallDeadlineReminderDays: 5 } as Record<string, unknown>;
      expect(readCapitalCallLeadTimeSetting(row)).toBe(5);
    });

    it("returns the default when the field is absent", () => {
      expect(readCapitalCallLeadTimeSetting({})).toBe(CAPITAL_CALL_LEAD_TIME_DEFAULT);
    });

    it("returns the default when the row is null", () => {
      expect(readCapitalCallLeadTimeSetting(null)).toBe(CAPITAL_CALL_LEAD_TIME_DEFAULT);
    });

    it("returns the default when the field is not a number", () => {
      const row = { capitalCallDeadlineReminderDays: "three" } as Record<string, unknown>;
      expect(readCapitalCallLeadTimeSetting(row)).toBe(CAPITAL_CALL_LEAD_TIME_DEFAULT);
    });

    it("clamps stored value to minimum 1", () => {
      const row = { capitalCallDeadlineReminderDays: 0 } as Record<string, unknown>;
      expect(readCapitalCallLeadTimeSetting(row)).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── CAPITAL_CALL_LEAD_TIME_DEFAULT ───────────────────────────────────────
  describe("CAPITAL_CALL_LEAD_TIME_DEFAULT", () => {
    it("is a positive integer", () => {
      expect(Number.isInteger(CAPITAL_CALL_LEAD_TIME_DEFAULT)).toBe(true);
      expect(CAPITAL_CALL_LEAD_TIME_DEFAULT).toBeGreaterThan(0);
    });

    it("is 2 (matching the cron service default)", () => {
      expect(CAPITAL_CALL_LEAD_TIME_DEFAULT).toBe(2);
    });
  });
});
