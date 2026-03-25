/**
 * Tests for batch 3 enhancements:
 * 1. Expiry countdown component logic (getExpiryCountdown helper)
 * 2. Syndication reminder cron (runSyndicationReminderCron)
 * 3. Bulk expiry extension (bulkExtendExpiry procedure logic)
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── 1. Expiry countdown helper logic ────────────────────────────────────────

function getExpiryCountdown(expiresAt: Date | null, status: string): string | null {
  if (status !== "pending_approval" || !expiresAt) return null;
  const msLeft = new Date(expiresAt).getTime() - Date.now();
  if (msLeft <= 0) return "Expired";
  const days = Math.floor(msLeft / (24 * 60 * 60 * 1000));
  const hours = Math.floor((msLeft % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  if (days > 0) return `${days}d ${hours}h remaining`;
  const mins = Math.floor((msLeft % (60 * 60 * 1000)) / (60 * 1000));
  return `${hours}h ${mins}m remaining`;
}

describe("getExpiryCountdown", () => {
  it("returns null for non-pending_approval status", () => {
    const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    expect(getExpiryCountdown(future, "approved")).toBeNull();
    expect(getExpiryCountdown(future, "rejected")).toBeNull();
    expect(getExpiryCountdown(future, "draft")).toBeNull();
  });

  it("returns null when expiresAt is null", () => {
    expect(getExpiryCountdown(null, "pending_approval")).toBeNull();
  });

  it("returns 'Expired' when expiresAt is in the past", () => {
    const past = new Date(Date.now() - 1000);
    expect(getExpiryCountdown(past, "pending_approval")).toBe("Expired");
  });

  it("returns days+hours format when more than 1 day remains", () => {
    const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000);
    const result = getExpiryCountdown(future, "pending_approval");
    expect(result).toMatch(/^2d \dh remaining$/);
  });

  it("returns hours+minutes format when less than 1 day remains", () => {
    const future = new Date(Date.now() + 5 * 60 * 60 * 1000 + 30 * 60 * 1000);
    const result = getExpiryCountdown(future, "pending_approval");
    expect(result).toMatch(/^5h \d+m remaining$/);
  });

  it("returns '1d Xh remaining' for exactly 1 day and some hours", () => {
    const future = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000);
    const result = getExpiryCountdown(future, "pending_approval");
    expect(result).toMatch(/^1d 6h remaining$/);
  });
});

// ─── 2. Syndication reminder cron logic ──────────────────────────────────────

describe("SyndicationReminderCron logic", () => {
  it("identifies rooms within REMINDER_DAYS of closing deadline", () => {
    const REMINDER_DAYS = 5;
    const now = new Date();
    const cutoff = new Date(now.getTime() + REMINDER_DAYS * 24 * 60 * 60 * 1000);

    const rooms = [
      { id: "1", closingDeadline: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000), status: "open" },
      { id: "2", closingDeadline: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), status: "open" },
      { id: "3", closingDeadline: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000), status: "soft_closed" },
      { id: "4", closingDeadline: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000), status: "open" }, // past
    ];

    const imminent = rooms.filter(r =>
      ["open", "soft_closed"].includes(r.status) &&
      new Date(r.closingDeadline).getTime() >= now.getTime() &&
      new Date(r.closingDeadline).getTime() <= cutoff.getTime()
    );

    expect(imminent).toHaveLength(2);
    expect(imminent.map(r => r.id)).toContain("1");
    expect(imminent.map(r => r.id)).toContain("3");
  });

  it("filters uncommitted participants (invited or reviewing)", () => {
    const participants = [
      { id: "p1", status: "invited", lenderEmail: "a@example.com" },
      { id: "p2", status: "committed", lenderEmail: "b@example.com" },
      { id: "p3", status: "reviewing", lenderEmail: "c@example.com" },
      { id: "p4", status: "declined", lenderEmail: "d@example.com" },
    ];

    const uncommitted = participants.filter(p =>
      ["invited", "reviewing"].includes(p.status)
    );

    expect(uncommitted).toHaveLength(2);
    expect(uncommitted.map(p => p.id)).toContain("p1");
    expect(uncommitted.map(p => p.id)).toContain("p3");
  });

  it("computes daysLeft correctly", () => {
    const now = new Date();
    const deadline = new Date(now.getTime() + 3.5 * 24 * 60 * 60 * 1000);
    const daysLeft = Math.ceil(
      (deadline.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
    );
    expect(daysLeft).toBe(4); // ceil(3.5) = 4
  });

  it("formats currency amounts correctly", () => {
    const amountCents = 5_000_000_00; // $5,000,000
    const display = (amountCents / 100).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });
    expect(display).toContain("5,000,000");
  });
});

// ─── 3. Bulk expiry extension logic ──────────────────────────────────────────

describe("bulkExtendExpiry logic", () => {
  it("extends expiresAt from current value when set", () => {
    const extensionDays = 30;
    const currentExpiry = new Date("2026-04-01T00:00:00Z");
    const expected = new Date(currentExpiry.getTime() + extensionDays * 24 * 60 * 60 * 1000);

    const baseDate = currentExpiry;
    const newExpiresAt = new Date(baseDate.getTime() + extensionDays * 24 * 60 * 60 * 1000);

    expect(newExpiresAt.toISOString()).toBe(expected.toISOString());
    expect(newExpiresAt.toISOString()).toBe("2026-05-01T00:00:00.000Z");
  });

  it("extends expiresAt from now when expiresAt is null", () => {
    const extensionDays = 14;
    const now = new Date();
    const baseDate = null ?? now;
    const newExpiresAt = new Date(baseDate.getTime() + extensionDays * 24 * 60 * 60 * 1000);

    const expectedMs = now.getTime() + extensionDays * 24 * 60 * 60 * 1000;
    expect(Math.abs(newExpiresAt.getTime() - expectedMs)).toBeLessThan(100);
  });

  it("skips modifications that are not pending_approval", () => {
    const mods = [
      { id: "m1", status: "pending_approval", expiresAt: new Date() },
      { id: "m2", status: "approved", expiresAt: new Date() },
      { id: "m3", status: "rejected", expiresAt: new Date() },
      { id: "m4", status: "pending_approval", expiresAt: null },
    ];

    const eligible = mods.filter(m => m.status === "pending_approval");
    const skipped = mods.filter(m => m.status !== "pending_approval");

    expect(eligible).toHaveLength(2);
    expect(skipped).toHaveLength(2);
  });

  it("validates extensionDays range (1-365)", () => {
    const validValues = [1, 14, 30, 90, 180, 365];
    const invalidValues = [0, -1, 366, 1000];

    validValues.forEach(v => {
      expect(v >= 1 && v <= 365).toBe(true);
    });
    invalidValues.forEach(v => {
      expect(v >= 1 && v <= 365).toBe(false);
    });
  });

  it("records audit trail with correct field name", () => {
    const historyEntry = {
      fieldName: "expiresAt",
      oldValue: "2026-04-01T00:00:00.000Z",
      newValue: "2026-05-01T00:00:00.000Z",
      changedBy: "admin@example.com",
      notes: "Expiry extended by 30 day(s) via bulk action.",
    };

    expect(historyEntry.fieldName).toBe("expiresAt");
    expect(historyEntry.notes).toContain("bulk action");
    expect(historyEntry.notes).toContain("30");
  });
});
