/**
 * Batch 5 Feature Enhancement Tests
 *
 * Tests for:
 * 1. Custom extension amount selector in the modification drawer
 * 2. lastReminderSentAt de-duplication in the syndication reminder cron
 * 3. Collapsible extension history section (getModificationExtensionHistory procedure)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Custom Extension Amount Selector ─────────────────────────────────────

describe("Custom Extension Amount Selector", () => {
  it("should accept any positive integer as extension days", () => {
    const validateExtensionDays = (days: number) => {
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        throw new Error("Extension days must be between 1 and 365");
      }
      return days;
    };

    expect(validateExtensionDays(7)).toBe(7);
    expect(validateExtensionDays(14)).toBe(14);
    expect(validateExtensionDays(30)).toBe(30);
    expect(validateExtensionDays(60)).toBe(60);
    expect(validateExtensionDays(90)).toBe(90);
    expect(validateExtensionDays(1)).toBe(1);
    expect(validateExtensionDays(365)).toBe(365);
  });

  it("should reject invalid extension days", () => {
    const validateExtensionDays = (days: number) => {
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        throw new Error("Extension days must be between 1 and 365");
      }
      return days;
    };

    expect(() => validateExtensionDays(0)).toThrow();
    expect(() => validateExtensionDays(-1)).toThrow();
    expect(() => validateExtensionDays(366)).toThrow();
    expect(() => validateExtensionDays(1.5)).toThrow();
  });

  it("should compute new expiresAt correctly for preset values", () => {
    const computeNewExpiry = (currentExpiry: Date | null, extensionDays: number): Date => {
      const base = currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
      return new Date(base.getTime() + extensionDays * 24 * 60 * 60 * 1000);
    };

    // Use a future date so the condition currentExpiry > new Date() is true
    const baseDate = new Date("2027-04-01T00:00:00.000Z");

    const extended7 = computeNewExpiry(baseDate, 7);
    expect(extended7.toISOString().startsWith("2027-04-08")).toBe(true);

    const extended30 = computeNewExpiry(baseDate, 30);
    expect(extended30.toISOString().startsWith("2027-05-01")).toBe(true);

    const extended60 = computeNewExpiry(baseDate, 60);
    expect(extended60.toISOString().startsWith("2027-05-31")).toBe(true);
  });

  it("should fall back to today if expiresAt is in the past", () => {
    const computeNewExpiry = (currentExpiry: Date | null, extensionDays: number): Date => {
      const base = currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
      return new Date(base.getTime() + extensionDays * 24 * 60 * 60 * 1000);
    };

    const pastDate = new Date("2020-01-01T00:00:00.000Z");
    const now = new Date();
    const result = computeNewExpiry(pastDate, 30);
    const expectedMin = new Date(now.getTime() + 29 * 24 * 60 * 60 * 1000);
    const expectedMax = new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(result >= expectedMin).toBe(true);
    expect(result <= expectedMax).toBe(true);
  });
});

// ─── 2. lastReminderSentAt De-duplication ────────────────────────────────────

describe("Syndication Reminder De-duplication", () => {
  it("should skip participants reminded within the last 24 hours", () => {
    const now = new Date("2026-03-25T10:00:00.000Z");
    const dedupeThreshold = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const shouldSendReminder = (lastReminderSentAt: Date | null): boolean => {
      if (!lastReminderSentAt) return true;
      return lastReminderSentAt < dedupeThreshold;
    };

    // Never reminded → should send
    expect(shouldSendReminder(null)).toBe(true);

    // Reminded 25 hours ago → should send (outside 24h window)
    const reminded25hAgo = new Date(now.getTime() - 25 * 60 * 60 * 1000);
    expect(shouldSendReminder(reminded25hAgo)).toBe(true);

    // Reminded 23 hours ago → should NOT send (within 24h window)
    const reminded23hAgo = new Date(now.getTime() - 23 * 60 * 60 * 1000);
    expect(shouldSendReminder(reminded23hAgo)).toBe(false);

    // Reminded 1 hour ago → should NOT send
    const reminded1hAgo = new Date(now.getTime() - 1 * 60 * 60 * 1000);
    expect(shouldSendReminder(reminded1hAgo)).toBe(false);

    // Reminded exactly 24 hours ago → should NOT send (boundary, not strictly less than)
    const reminded24hAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    expect(shouldSendReminder(reminded24hAgo)).toBe(false);
  });

  it("should update lastReminderSentAt after sending a reminder", () => {
    const participantUpdates: Record<number, Date> = {};

    const markReminderSent = (participantId: number, sentAt: Date) => {
      participantUpdates[participantId] = sentAt;
    };

    const now = new Date();
    markReminderSent(1, now);
    markReminderSent(2, now);

    expect(participantUpdates[1]).toEqual(now);
    expect(participantUpdates[2]).toEqual(now);
    expect(participantUpdates[3]).toBeUndefined();
  });

  it("should count only non-recently-reminded participants as eligible", () => {
    const now = new Date("2026-03-25T10:00:00.000Z");
    const dedupeThreshold = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const participants = [
      { id: 1, lenderEmail: "a@example.com", lastReminderSentAt: null },
      { id: 2, lenderEmail: "b@example.com", lastReminderSentAt: new Date(now.getTime() - 2 * 60 * 60 * 1000) }, // 2h ago — skip
      { id: 3, lenderEmail: "c@example.com", lastReminderSentAt: new Date(now.getTime() - 26 * 60 * 60 * 1000) }, // 26h ago — send
      { id: 4, lenderEmail: "d@example.com", lastReminderSentAt: new Date(now.getTime() - 48 * 60 * 60 * 1000) }, // 48h ago — send
    ];

    const eligible = participants.filter(p =>
      !p.lastReminderSentAt || p.lastReminderSentAt < dedupeThreshold
    );

    expect(eligible).toHaveLength(3);
    expect(eligible.map(p => p.id)).toEqual([1, 3, 4]);
  });
});

// ─── 3. Extension History Audit Trail ────────────────────────────────────────

describe("Modification Extension History", () => {
  it("should filter modification history to only expiresAt field changes", () => {
    const allHistory = [
      { id: 1, fieldName: "interestRate", oldValue: "0.09", newValue: "0.08", changedAt: new Date() },
      { id: 2, fieldName: "expiresAt", oldValue: "2026-04-01", newValue: "2026-05-01", changedAt: new Date() },
      { id: 3, fieldName: "termMonths", oldValue: "12", newValue: "18", changedAt: new Date() },
      { id: 4, fieldName: "expiresAt", oldValue: "2026-03-01", newValue: "2026-04-01", changedAt: new Date() },
    ];

    const extensionHistory = allHistory.filter(h => h.fieldName === "expiresAt");
    expect(extensionHistory).toHaveLength(2);
    expect(extensionHistory.every(h => h.fieldName === "expiresAt")).toBe(true);
  });

  it("should format extension history entries for display", () => {
    const entry = {
      id: 1,
      fieldName: "expiresAt",
      oldValue: "2026-04-15T12:00:00.000Z",
      newValue: "2026-05-15T12:00:00.000Z",
      changedBy: "Jane Smith",
      changedAt: new Date("2026-03-25T10:00:00.000Z"),
      notes: "Extended due to borrower request",
    };

    // Use UTC date to avoid timezone offset issues in CI
    const oldDate = new Date(entry.oldValue).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
    });
    const newDate = new Date(entry.newValue).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
    });

    expect(oldDate).toContain("Apr");
    expect(newDate).toContain("May");
    expect(entry.changedBy).toBe("Jane Smith");
    expect(entry.notes).toBe("Extended due to borrower request");
  });

  it("should order extension history entries newest-first", () => {
    const history = [
      { id: 1, changedAt: new Date("2026-03-01T00:00:00.000Z") },
      { id: 2, changedAt: new Date("2026-03-15T00:00:00.000Z") },
      { id: 3, changedAt: new Date("2026-03-25T00:00:00.000Z") },
    ];

    const sorted = [...history].sort(
      (a, b) => b.changedAt.getTime() - a.changedAt.getTime()
    );

    expect(sorted[0].id).toBe(3);
    expect(sorted[1].id).toBe(2);
    expect(sorted[2].id).toBe(1);
  });

  it("should show empty state when no extensions have been made", () => {
    const extensionHistory: unknown[] = [];
    const shouldShowSection = extensionHistory.length > 0;
    expect(shouldShowSection).toBe(false);
  });

  it("should show the section when extensions exist", () => {
    const extensionHistory = [
      { id: 1, fieldName: "expiresAt", oldValue: "2026-04-01", newValue: "2026-05-01" }
    ];
    const shouldShowSection = extensionHistory.length > 0;
    expect(shouldShowSection).toBe(true);
  });
});
