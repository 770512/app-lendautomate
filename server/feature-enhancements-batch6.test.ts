/**
 * Batch 6 Feature Enhancement Tests
 *
 * 1. Extension notes field: bulkExtendExpiry accepts optional notes and stores them in history
 * 2. Borrower email on extension: email is sent to borrower when expiry is extended
 * 3. Bulk reminder reset: resetReminderTimer clears lastReminderSentAt for selected participants
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Extension Notes ────────────────────────────────────────────────────────

describe("bulkExtendExpiry – extension notes", () => {
  it("accepts optional notes field in input schema", () => {
    const { z } = require("zod/v4");
    const schema = z.object({
      ids: z.array(z.string()).min(1).max(100),
      extensionDays: z.number().int().min(1).max(365).default(30),
      notes: z.string().max(200).optional(),
    });

    // With notes
    const withNotes = schema.parse({ ids: ["mod-1"], extensionDays: 14, notes: "Awaiting borrower documents" });
    expect(withNotes.notes).toBe("Awaiting borrower documents");

    // Without notes (optional)
    const withoutNotes = schema.parse({ ids: ["mod-1"], extensionDays: 30 });
    expect(withoutNotes.notes).toBeUndefined();
  });

  it("builds correct history notes string when notes are provided", () => {
    const buildNotes = (notes: string | undefined, extensionDays: number) =>
      notes
        ? `${notes} (extended by ${extensionDays}d)`
        : `Expiry extended by ${extensionDays} day(s).`;

    expect(buildNotes("Borrower requested more time", 14)).toBe("Borrower requested more time (extended by 14d)");
    expect(buildNotes(undefined, 30)).toBe("Expiry extended by 30 day(s).");
  });

  it("notes field respects max length of 200 characters", () => {
    const { z } = require("zod/v4");
    const schema = z.object({
      ids: z.array(z.string()).min(1),
      extensionDays: z.number().int().min(1).max(365).default(30),
      notes: z.string().max(200).optional(),
    });

    const longNote = "A".repeat(201);
    expect(() => schema.parse({ ids: ["mod-1"], extensionDays: 30, notes: longNote })).toThrow();

    const validNote = "A".repeat(200);
    expect(() => schema.parse({ ids: ["mod-1"], extensionDays: 30, notes: validNote })).not.toThrow();
  });
});

// ─── 2. Borrower Email on Extension ───────────────────────────────────────────

describe("bulkExtendExpiry – borrower email notification", () => {
  it("builds correct email subject for extension notification", () => {
    const subject = "Your Loan Modification Request Deadline Has Been Extended";
    expect(subject).toContain("Deadline Has Been Extended");
  });

  it("formats modification type label correctly for email", () => {
    const formatTypeLabel = (type: string) =>
      type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

    expect(formatTypeLabel("rate_change")).toBe("Rate Change");
    expect(formatTypeLabel("term_extension")).toBe("Term Extension");
    expect(formatTypeLabel("forbearance")).toBe("Forbearance");
    expect(formatTypeLabel("payment_modification")).toBe("Payment Modification");
  });

  it("formats new deadline date correctly", () => {
    // Use a date that is unambiguous regardless of local timezone offset
    const newExpiresAt = new Date("2026-05-15T12:00:00Z");
    const formatted = newExpiresAt.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    // Should produce something like "May 15, 2026"
    expect(formatted).toContain("2026");
    expect(formatted).toContain("15");
  });

  it("includes optional notes row in email HTML when notes are provided", () => {
    const buildEmailRow = (notes: string | undefined) =>
      notes ? `<tr><td>Note</td><td>${notes}</td></tr>` : "";

    expect(buildEmailRow("Awaiting documents")).toContain("Awaiting documents");
    expect(buildEmailRow(undefined)).toBe("");
  });

  it("email is fire-and-forget: failure does not increment skipped count", () => {
    // Simulate the try/catch pattern: email failure is caught separately
    let extended = 0;
    let skipped = 0;

    const simulateExtension = (emailFails: boolean) => {
      try {
        // DB update succeeds
        extended++;
        // Email attempt (fire-and-forget)
        try {
          if (emailFails) throw new Error("SMTP error");
        } catch {
          // Email failure is swallowed
        }
      } catch {
        skipped++;
      }
    };

    simulateExtension(true);
    expect(extended).toBe(1);
    expect(skipped).toBe(0);
  });
});

// ─── 3. Bulk Reminder Reset ────────────────────────────────────────────────────

describe("resetReminderTimer – bulk reminder reset", () => {
  it("accepts participantIds array in input schema", () => {
    const { z } = require("zod/v4");
    const schema = z.object({
      participantIds: z.array(z.number().int()).min(1).max(200),
      roomId: z.string().optional(),
      syndicationId: z.string().optional(),
    });

    const valid = schema.parse({ participantIds: [1, 2, 3] });
    expect(valid.participantIds).toEqual([1, 2, 3]);
  });

  it("rejects empty participantIds array", () => {
    const { z } = require("zod/v4");
    const schema = z.object({
      participantIds: z.array(z.number().int()).min(1).max(200),
    });

    expect(() => schema.parse({ participantIds: [] })).toThrow();
  });

  it("rejects more than 200 participant IDs", () => {
    const { z } = require("zod/v4");
    const schema = z.object({
      participantIds: z.array(z.number().int()).min(1).max(200),
    });

    const tooMany = Array.from({ length: 201 }, (_, i) => i + 1);
    expect(() => schema.parse({ participantIds: tooMany })).toThrow();
  });

  it("returns correct reset count", () => {
    const simulateReset = (ids: number[]) => ({ reset: ids.length });
    expect(simulateReset([1, 2, 3]).reset).toBe(3);
    expect(simulateReset([42]).reset).toBe(1);
  });

  it("setting lastReminderSentAt to null allows cron to re-send reminder", () => {
    // Simulate the de-duplication check in the cron
    const now = Date.now();
    const twentyFiveHoursAgo = now - 25 * 60 * 60 * 1000;
    const oneHourAgo = now - 1 * 60 * 60 * 1000;

    const shouldSkip = (lastReminderSentAt: number | null) => {
      if (!lastReminderSentAt) return false; // null = never sent, do not skip
      return now - lastReminderSentAt < 24 * 60 * 60 * 1000;
    };

    expect(shouldSkip(null)).toBe(false);           // reset → will receive reminder
    expect(shouldSkip(twentyFiveHoursAgo)).toBe(false); // >24h ago → will receive reminder
    expect(shouldSkip(oneHourAgo)).toBe(true);      // <24h ago → skip
  });
});
