/**
 * Feature H: Tranche Investor Notification Preferences
 * TDD test suite — pure business logic only (no DB)
 *
 * Covers:
 *  H1 — Default preferences when none are set
 *  H2 — Preference validation (valid formats)
 *  H3 — Preference merging (partial updates)
 *  H4 — Email format preference (html vs plain_text)
 *  H5 — Opt-out suppression logic
 *  H6 — Digest frequency validation
 *  H7 — Preference serialization for storage
 *  H8 — Preference deserialization from storage
 */

import { describe, it, expect } from "vitest";
import {
  getDefaultPreferences,
  validatePreferences,
  mergePreferences,
  shouldSendEmail,
  serializePreferences,
  deserializePreferences,
  type TrancheNotificationPreferences,
} from "./services/tranchePreferencesService";

// ── H1: Default preferences ───────────────────────────────────────────────────

describe("H1 — Default preferences", () => {
  it("returns correct defaults for a new investor", () => {
    const prefs = getDefaultPreferences();
    expect(prefs.paymentReceipts).toBe(true);
    expect(prefs.emailFormat).toBe("html");
    expect(prefs.digestFrequency).toBe("immediate");
    expect(prefs.optedOut).toBe(false);
  });

  it("default preferences pass validation", () => {
    const prefs = getDefaultPreferences();
    const result = validatePreferences(prefs);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});

// ── H2: Preference validation ─────────────────────────────────────────────────

describe("H2 — Preference validation", () => {
  it("accepts valid html email format", () => {
    const result = validatePreferences({ emailFormat: "html", digestFrequency: "immediate", paymentReceipts: true, optedOut: false });
    expect(result.valid).toBe(true);
  });

  it("accepts valid plain_text email format", () => {
    const result = validatePreferences({ emailFormat: "plain_text", digestFrequency: "immediate", paymentReceipts: true, optedOut: false });
    expect(result.valid).toBe(true);
  });

  it("rejects invalid email format", () => {
    const result = validatePreferences({ emailFormat: "pdf" as any, digestFrequency: "immediate", paymentReceipts: true, optedOut: false });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("emailFormat must be 'html' or 'plain_text'");
  });

  it("accepts valid digest frequencies", () => {
    for (const freq of ["immediate", "daily", "weekly", "off"] as const) {
      const result = validatePreferences({ emailFormat: "html", digestFrequency: freq, paymentReceipts: true, optedOut: false });
      expect(result.valid).toBe(true);
    }
  });

  it("rejects invalid digest frequency", () => {
    const result = validatePreferences({ emailFormat: "html", digestFrequency: "monthly" as any, paymentReceipts: true, optedOut: false });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("digestFrequency must be 'immediate', 'daily', 'weekly', or 'off'");
  });
});

// ── H3: Preference merging ────────────────────────────────────────────────────

describe("H3 — Preference merging (partial updates)", () => {
  it("merges partial update into existing preferences", () => {
    const existing: TrancheNotificationPreferences = {
      paymentReceipts: true,
      emailFormat: "html",
      digestFrequency: "immediate",
      optedOut: false,
    };
    const update = { emailFormat: "plain_text" as const };
    const merged = mergePreferences(existing, update);
    expect(merged.emailFormat).toBe("plain_text");
    expect(merged.paymentReceipts).toBe(true); // unchanged
    expect(merged.digestFrequency).toBe("immediate"); // unchanged
  });

  it("merges opt-out flag correctly", () => {
    const existing = getDefaultPreferences();
    const merged = mergePreferences(existing, { optedOut: true });
    expect(merged.optedOut).toBe(true);
    expect(merged.paymentReceipts).toBe(true); // unchanged
  });

  it("merges multiple fields at once", () => {
    const existing = getDefaultPreferences();
    const merged = mergePreferences(existing, { digestFrequency: "weekly", emailFormat: "plain_text" });
    expect(merged.digestFrequency).toBe("weekly");
    expect(merged.emailFormat).toBe("plain_text");
  });
});

// ── H4: Email format preference ───────────────────────────────────────────────

describe("H4 — Email format preference", () => {
  it("html format returns html flag true", () => {
    const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), emailFormat: "html" };
    expect(prefs.emailFormat).toBe("html");
  });

  it("plain_text format returns plain_text flag", () => {
    const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), emailFormat: "plain_text" };
    expect(prefs.emailFormat).toBe("plain_text");
  });
});

// ── H5: Opt-out suppression logic ─────────────────────────────────────────────

describe("H5 — Opt-out suppression logic", () => {
  it("suppresses email when investor has opted out", () => {
    const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), optedOut: true };
    expect(shouldSendEmail(prefs, "payment_receipt")).toBe(false);
  });

  it("suppresses email when digestFrequency is off", () => {
    const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), digestFrequency: "off" };
    expect(shouldSendEmail(prefs, "payment_receipt")).toBe(false);
  });

  it("suppresses payment receipt email when paymentReceipts is false", () => {
    const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), paymentReceipts: false };
    expect(shouldSendEmail(prefs, "payment_receipt")).toBe(false);
  });

  it("allows email when all preferences are enabled", () => {
    const prefs = getDefaultPreferences();
    expect(shouldSendEmail(prefs, "payment_receipt")).toBe(true);
  });

  it("allows email for unknown event type when not opted out", () => {
    const prefs = getDefaultPreferences();
    expect(shouldSendEmail(prefs, "general_update")).toBe(true);
  });
});

// ── H6: Digest frequency validation ──────────────────────────────────────────

describe("H6 — Digest frequency", () => {
  it("immediate frequency means send right away", () => {
    const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), digestFrequency: "immediate" };
    expect(shouldSendEmail(prefs, "payment_receipt")).toBe(true);
  });

  it("daily/weekly frequency still allows sending (scheduling handled by cron)", () => {
    for (const freq of ["daily", "weekly"] as const) {
      const prefs: TrancheNotificationPreferences = { ...getDefaultPreferences(), digestFrequency: freq };
      // shouldSendEmail returns true for non-immediate; cron decides when to batch
      expect(shouldSendEmail(prefs, "payment_receipt")).toBe(true);
    }
  });
});

// ── H7: Serialization ─────────────────────────────────────────────────────────

describe("H7 — Preference serialization", () => {
  it("serializes preferences to a JSON string", () => {
    const prefs = getDefaultPreferences();
    const serialized = serializePreferences(prefs);
    expect(typeof serialized).toBe("string");
    const parsed = JSON.parse(serialized);
    expect(parsed.paymentReceipts).toBe(true);
    expect(parsed.emailFormat).toBe("html");
  });

  it("serialized string is valid JSON", () => {
    const prefs: TrancheNotificationPreferences = {
      paymentReceipts: false,
      emailFormat: "plain_text",
      digestFrequency: "weekly",
      optedOut: false,
    };
    expect(() => JSON.parse(serializePreferences(prefs))).not.toThrow();
  });
});

// ── H8: Deserialization ───────────────────────────────────────────────────────

describe("H8 — Preference deserialization", () => {
  it("deserializes a valid JSON string back to preferences", () => {
    const prefs: TrancheNotificationPreferences = {
      paymentReceipts: false,
      emailFormat: "plain_text",
      digestFrequency: "weekly",
      optedOut: true,
    };
    const serialized = serializePreferences(prefs);
    const deserialized = deserializePreferences(serialized);
    expect(deserialized.paymentReceipts).toBe(false);
    expect(deserialized.emailFormat).toBe("plain_text");
    expect(deserialized.digestFrequency).toBe("weekly");
    expect(deserialized.optedOut).toBe(true);
  });

  it("returns defaults when JSON is null or empty", () => {
    const deserialized = deserializePreferences(null);
    expect(deserialized).toEqual(getDefaultPreferences());
  });

  it("returns defaults when JSON is invalid", () => {
    const deserialized = deserializePreferences("not-valid-json");
    expect(deserialized).toEqual(getDefaultPreferences());
  });

  it("round-trips correctly", () => {
    const prefs = getDefaultPreferences();
    const roundTripped = deserializePreferences(serializePreferences(prefs));
    expect(roundTripped).toEqual(prefs);
  });
});
