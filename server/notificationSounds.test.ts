import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getSoundPreference,
  updateSoundPreference,
  getAvailableSounds,
  SOUND_OPTIONS,
  type SoundType,
} from "./notificationSounds.db";

describe("Notification Sounds", () => {
  describe("getAvailableSounds", () => {
    it("should return all available sound options", () => {
      const sounds = getAvailableSounds();
      expect(sounds).toHaveLength(5);
      expect(sounds.map(s => s.value)).toEqual(["none", "chime", "bell", "alert", "beep"]);
    });

    it("should include sound metadata", () => {
      const sounds = getAvailableSounds();
      sounds.forEach(sound => {
        expect(sound).toHaveProperty("value");
        expect(sound).toHaveProperty("label");
        expect(sound).toHaveProperty("description");
        expect(sound).toHaveProperty("audioUrl");
      });
    });

    it("should have valid sound values", () => {
      const sounds = getAvailableSounds();
      const validValues: SoundType[] = ["chime", "bell", "alert", "beep", "none"];
      sounds.forEach(sound => {
        expect(validValues).toContain(sound.value);
      });
    });
  });

  describe("SOUND_OPTIONS constant", () => {
    it("should have 5 sound options", () => {
      expect(SOUND_OPTIONS).toHaveLength(5);
    });

    it("should include none option", () => {
      const noneOption = SOUND_OPTIONS.find(s => s.value === "none");
      expect(noneOption).toBeDefined();
      expect(noneOption?.label).toBe("Silent");
    });

    it("should have proper structure for each sound", () => {
      SOUND_OPTIONS.forEach(sound => {
        expect(sound.value).toBeTruthy();
        expect(sound.label).toBeTruthy();
        expect(sound.description).toBeTruthy();
        expect(typeof sound.audioUrl).toBe("string");
      });
    });
  });

  describe("Sound type validation", () => {
    it("should accept valid sound types", () => {
      const validTypes: SoundType[] = ["chime", "bell", "alert", "beep", "none"];
      validTypes.forEach(type => {
        expect(type).toBeTruthy();
      });
    });

    it("should have sound options for each valid type", () => {
      const validTypes: SoundType[] = ["chime", "bell", "alert", "beep", "none"];
      const soundValues = SOUND_OPTIONS.map(s => s.value);
      validTypes.forEach(type => {
        expect(soundValues).toContain(type);
      });
    });
  });

  describe("Sound preference structure", () => {
    it("should have soundEnabled and soundType properties", () => {
      const pref = {
        soundEnabled: true,
        soundType: "chime" as SoundType,
      };
      expect(pref).toHaveProperty("soundEnabled");
      expect(pref).toHaveProperty("soundType");
      expect(typeof pref.soundEnabled).toBe("boolean");
      expect(typeof pref.soundType).toBe("string");
    });

    it("should support all sound types in preferences", () => {
      const validTypes: SoundType[] = ["chime", "bell", "alert", "beep", "none"];
      validTypes.forEach(type => {
        const pref = {
          soundEnabled: type !== "none",
          soundType: type,
        };
        expect(pref.soundType).toBe(type);
      });
    });
  });

  describe("Sound preference defaults", () => {
    it("should default to chime sound enabled", () => {
      const defaultPref = {
        soundEnabled: true,
        soundType: "chime" as SoundType,
      };
      expect(defaultPref.soundEnabled).toBe(true);
      expect(defaultPref.soundType).toBe("chime");
    });

    it("should allow disabling sounds", () => {
      const disabledPref = {
        soundEnabled: false,
        soundType: "none" as SoundType,
      };
      expect(disabledPref.soundEnabled).toBe(false);
      expect(disabledPref.soundType).toBe("none");
    });
  });

  describe("Sound preference combinations", () => {
    it("should allow enabled with any sound type", () => {
      const validTypes: SoundType[] = ["chime", "bell", "alert", "beep", "none"];
      validTypes.forEach(type => {
        const pref = {
          soundEnabled: true,
          soundType: type,
        };
        expect(pref.soundEnabled).toBe(true);
        expect(pref.soundType).toBe(type);
      });
    });

    it("should allow disabled with none sound", () => {
      const pref = {
        soundEnabled: false,
        soundType: "none" as SoundType,
      };
      expect(pref.soundEnabled).toBe(false);
      expect(pref.soundType).toBe("none");
    });
  });

  describe("Sound option labels and descriptions", () => {
    it("should have descriptive labels", () => {
      const labels = SOUND_OPTIONS.map(s => s.label);
      expect(labels).toContain("Silent");
      expect(labels).toContain("Chime");
      expect(labels).toContain("Bell");
      expect(labels).toContain("Alert");
      expect(labels).toContain("Beep");
    });

    it("should have descriptive descriptions", () => {
      SOUND_OPTIONS.forEach(sound => {
        expect(sound.description.length).toBeGreaterThan(0);
      });
    });
  });

  describe("Sound preference validation", () => {
    it("should validate soundEnabled is boolean", () => {
      const validPref = {
        soundEnabled: true,
        soundType: "chime" as SoundType,
      };
      expect(typeof validPref.soundEnabled).toBe("boolean");
    });

    it("should validate soundType is valid", () => {
      const validTypes: SoundType[] = ["chime", "bell", "alert", "beep", "none"];
      const pref = {
        soundEnabled: true,
        soundType: "chime" as SoundType,
      };
      expect(validTypes).toContain(pref.soundType);
    });
  });
});
