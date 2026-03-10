import { describe, it, expect } from "vitest";
import {
  SNOOZE_PRESETS,
  formatRemainingSnoozeTime,
  getSnoozePresetByDuration,
  getSnoozePresetDuration,
  type SnoozeOption,
} from "./notificationSnooze.db";

describe("Notification Snooze", () => {
  describe("SNOOZE_PRESETS", () => {
    it("should have 3 preset options", () => {
      expect(SNOOZE_PRESETS).toHaveLength(3);
    });

    it("should have 1h preset", () => {
      const preset = SNOOZE_PRESETS.find(p => p.id === "1h");
      expect(preset).toBeDefined();
      expect(preset?.durationMs).toBe(60 * 60 * 1000);
      expect(preset?.label).toBe("1 Hour");
    });

    it("should have 4h preset", () => {
      const preset = SNOOZE_PRESETS.find(p => p.id === "4h");
      expect(preset).toBeDefined();
      expect(preset?.durationMs).toBe(4 * 60 * 60 * 1000);
      expect(preset?.label).toBe("4 Hours");
    });

    it("should have 1d preset", () => {
      const preset = SNOOZE_PRESETS.find(p => p.id === "1d");
      expect(preset).toBeDefined();
      expect(preset?.durationMs).toBe(24 * 60 * 60 * 1000);
      expect(preset?.label).toBe("1 Day");
    });

    it("should have descriptions for all presets", () => {
      SNOOZE_PRESETS.forEach(preset => {
        expect(preset.description).toBeTruthy();
        expect(preset.description.length).toBeGreaterThan(0);
      });
    });
  });

  describe("formatRemainingSnoozeTime", () => {
    it("should format seconds", () => {
      expect(formatRemainingSnoozeTime(30 * 1000)).toBe("30s");
      expect(formatRemainingSnoozeTime(59 * 1000)).toBe("59s");
    });

    it("should format minutes", () => {
      expect(formatRemainingSnoozeTime(1 * 60 * 1000)).toBe("1m");
      expect(formatRemainingSnoozeTime(30 * 60 * 1000)).toBe("30m");
    });

    it("should format hours and minutes", () => {
      expect(formatRemainingSnoozeTime(1 * 60 * 60 * 1000 + 30 * 60 * 1000)).toBe("1h 30m");
      expect(formatRemainingSnoozeTime(4 * 60 * 60 * 1000)).toBe("4h 0m");
    });

    it("should format days and hours", () => {
      expect(formatRemainingSnoozeTime(1 * 24 * 60 * 60 * 1000)).toBe("1d 0h");
      expect(formatRemainingSnoozeTime(1 * 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000)).toBe(
        "1d 12h"
      );
    });

    it("should handle zero duration", () => {
      expect(formatRemainingSnoozeTime(0)).toBe("0s");
    });
  });

  describe("getSnoozePresetByDuration", () => {
    it("should find 1h preset by duration", () => {
      const preset = getSnoozePresetByDuration(60 * 60 * 1000);
      expect(preset).toBe("1h");
    });

    it("should find 4h preset by duration", () => {
      const preset = getSnoozePresetByDuration(4 * 60 * 60 * 1000);
      expect(preset).toBe("4h");
    });

    it("should find 1d preset by duration", () => {
      const preset = getSnoozePresetByDuration(24 * 60 * 60 * 1000);
      expect(preset).toBe("1d");
    });

    it("should return null for unknown duration", () => {
      const preset = getSnoozePresetByDuration(2 * 60 * 60 * 1000);
      expect(preset).toBeNull();
    });
  });

  describe("getSnoozePresetDuration", () => {
    it("should get duration for 1h preset", () => {
      const duration = getSnoozePresetDuration("1h");
      expect(duration).toBe(60 * 60 * 1000);
    });

    it("should get duration for 4h preset", () => {
      const duration = getSnoozePresetDuration("4h");
      expect(duration).toBe(4 * 60 * 60 * 1000);
    });

    it("should get duration for 1d preset", () => {
      const duration = getSnoozePresetDuration("1d");
      expect(duration).toBe(24 * 60 * 60 * 1000);
    });

    it("should return 0 for invalid preset", () => {
      const duration = getSnoozePresetDuration("invalid" as SnoozeOption);
      expect(duration).toBe(0);
    });
  });

  describe("Snooze preset structure", () => {
    it("should have all required properties", () => {
      SNOOZE_PRESETS.forEach(preset => {
        expect(preset).toHaveProperty("id");
        expect(preset).toHaveProperty("label");
        expect(preset).toHaveProperty("durationMs");
        expect(preset).toHaveProperty("description");
      });
    });

    it("should have valid duration values", () => {
      SNOOZE_PRESETS.forEach(preset => {
        expect(preset.durationMs).toBeGreaterThan(0);
        expect(typeof preset.durationMs).toBe("number");
      });
    });
  });

  describe("Snooze time calculations", () => {
    it("should calculate correct milliseconds for 1 hour", () => {
      const ms = 1 * 60 * 60 * 1000;
      expect(ms).toBe(3600000);
    });

    it("should calculate correct milliseconds for 4 hours", () => {
      const ms = 4 * 60 * 60 * 1000;
      expect(ms).toBe(14400000);
    });

    it("should calculate correct milliseconds for 1 day", () => {
      const ms = 24 * 60 * 60 * 1000;
      expect(ms).toBe(86400000);
    });
  });

  describe("Snooze option types", () => {
    it("should accept valid snooze options", () => {
      const validOptions: SnoozeOption[] = ["1h", "4h", "1d", "custom"];
      validOptions.forEach(option => {
        expect(option).toBeTruthy();
      });
    });

    it("should have matching presets for all options except custom", () => {
      const presetIds = SNOOZE_PRESETS.map(p => p.id);
      expect(presetIds).toContain("1h");
      expect(presetIds).toContain("4h");
      expect(presetIds).toContain("1d");
    });
  });

  describe("Snooze UI interactions", () => {
    it("should format 1 hour snooze time", () => {
      const formatted = formatRemainingSnoozeTime(60 * 60 * 1000);
      expect(formatted).toBe("1h 0m");
    });

    it("should format 4 hours snooze time", () => {
      const formatted = formatRemainingSnoozeTime(4 * 60 * 60 * 1000);
      expect(formatted).toBe("4h 0m");
    });

    it("should format 1 day snooze time", () => {
      const formatted = formatRemainingSnoozeTime(24 * 60 * 60 * 1000);
      expect(formatted).toBe("1d 0h");
    });

    it("should format custom duration", () => {
      const formatted = formatRemainingSnoozeTime(2 * 60 * 60 * 1000 + 30 * 60 * 1000);
      expect(formatted).toBe("2h 30m");
    });
  });

  describe("Edge cases", () => {
    it("should handle very small durations", () => {
      const formatted = formatRemainingSnoozeTime(1000);
      expect(formatted).toBe("1s");
    });

    it("should handle very large durations", () => {
      const formatted = formatRemainingSnoozeTime(7 * 24 * 60 * 60 * 1000);
      expect(formatted).toBe("7d 0h");
    });

    it("should handle fractional milliseconds", () => {
      const formatted = formatRemainingSnoozeTime(1500);
      expect(formatted).toBe("1s");
    });
  });
});
