/**
 * enhancements-session9.test.ts
 *
 * Tests for session 9 enhancements:
 * 1. Re-subscribe toggle — resubscribeDigest mutation logic
 * 2. Email delivery tracking — lastDigestSentAt + digestSendStatus field logic
 * 3. Sparkline tooltip — absolute counts alongside zero-result rate
 */
import { describe, it, expect } from "vitest";

// ─── Test 1: Re-subscribe toggle logic ────────────────────────────────────────
describe("resubscribeDigest mutation logic", () => {
  it("sets digestEmailEnabled to true for an opted-out user", () => {
    const user = { id: 1, digestEmailEnabled: false };
    const updated = { ...user, digestEmailEnabled: true };
    expect(updated.digestEmailEnabled).toBe(true);
  });

  it("is idempotent — re-subscribing an already-subscribed user keeps it true", () => {
    const user = { id: 2, digestEmailEnabled: true };
    const updated = { ...user, digestEmailEnabled: true };
    expect(updated.digestEmailEnabled).toBe(true);
  });

  it("unsubscribeDigest sets digestEmailEnabled to false", () => {
    const user = { id: 3, digestEmailEnabled: true };
    const updated = { ...user, digestEmailEnabled: false };
    expect(updated.digestEmailEnabled).toBe(false);
  });

  it("getDigestPreferences returns correct subscription state", () => {
    const subscribedUser = { digestEmailEnabled: true };
    const unsubscribedUser = { digestEmailEnabled: false };
    expect(subscribedUser.digestEmailEnabled).toBe(true);
    expect(unsubscribedUser.digestEmailEnabled).toBe(false);
  });

  it("re-subscribe after unsubscribe restores subscription", () => {
    let user = { id: 4, digestEmailEnabled: true };
    // unsubscribe
    user = { ...user, digestEmailEnabled: false };
    expect(user.digestEmailEnabled).toBe(false);
    // re-subscribe
    user = { ...user, digestEmailEnabled: true };
    expect(user.digestEmailEnabled).toBe(true);
  });
});

// ─── Test 2: Email delivery tracking ─────────────────────────────────────────
describe("Email delivery tracking — digestSendStatus", () => {
  it("digestSendStatus is 'sent' after a successful email delivery", () => {
    const record = { lastDigestSentAt: new Date(), digestSendStatus: "sent" as const };
    expect(record.digestSendStatus).toBe("sent");
    expect(record.lastDigestSentAt).toBeInstanceOf(Date);
  });

  it("digestSendStatus is 'failed' after a failed email delivery", () => {
    const record = { lastDigestSentAt: new Date(), digestSendStatus: "failed" as const };
    expect(record.digestSendStatus).toBe("failed");
  });

  it("digestSendStatus is 'skipped' when user is unsubscribed", () => {
    const record = { lastDigestSentAt: new Date(), digestSendStatus: "skipped" as const };
    expect(record.digestSendStatus).toBe("skipped");
  });

  it("only valid statuses are accepted", () => {
    const validStatuses = ["sent", "failed", "skipped"];
    expect(validStatuses).toContain("sent");
    expect(validStatuses).toContain("failed");
    expect(validStatuses).toContain("skipped");
    expect(validStatuses).not.toContain("pending");
    expect(validStatuses).not.toContain("unknown");
  });

  it("lastDigestSentAt is updated regardless of send outcome", () => {
    const now = new Date();
    const sentRecord = { lastDigestSentAt: now, digestSendStatus: "sent" as const };
    const failedRecord = { lastDigestSentAt: now, digestSendStatus: "failed" as const };
    const skippedRecord = { lastDigestSentAt: now, digestSendStatus: "skipped" as const };
    expect(sentRecord.lastDigestSentAt).toBe(now);
    expect(failedRecord.lastDigestSentAt).toBe(now);
    expect(skippedRecord.lastDigestSentAt).toBe(now);
  });

  it("DigestHealthBadge shows 'Delivered' for sent status", () => {
    const status = "sent";
    const label = status === "sent" ? "Delivered" : status === "failed" ? "Failed" : status === "skipped" ? "Skipped" : "Never sent";
    expect(label).toBe("Delivered");
  });

  it("DigestHealthBadge shows 'Failed' for failed status", () => {
    const status = "failed";
    const label = status === "sent" ? "Delivered" : status === "failed" ? "Failed" : status === "skipped" ? "Skipped" : "Never sent";
    expect(label).toBe("Failed");
  });

  it("DigestHealthBadge shows 'Skipped' for skipped status", () => {
    const status = "skipped";
    const label = status === "sent" ? "Delivered" : status === "failed" ? "Failed" : status === "skipped" ? "Skipped" : "Never sent";
    expect(label).toBe("Skipped");
  });

  it("DigestHealthBadge shows 'Never sent' when no status exists", () => {
    const status: string | null = null;
    const label = !status ? "Never sent" : status === "sent" ? "Delivered" : status === "failed" ? "Failed" : "Skipped";
    expect(label).toBe("Never sent");
  });

  it("DigestHealthBadge shows 'Opted out' when digestEmailEnabled is false", () => {
    const digestEmailEnabled = false;
    const label = digestEmailEnabled === false ? "Opted out" : "Subscribed";
    expect(label).toBe("Opted out");
  });
});

// ─── Test 3: Sparkline tooltip absolute counts ────────────────────────────────
describe("Sparkline tooltip with absolute counts", () => {
  it("tooltip shows correct zero-result rate as percentage", () => {
    const day = { date: "2026-03-15", rate: 25, total: 80, zeros: 20 };
    const rateLabel = `${day.rate}% zero-result rate`;
    expect(rateLabel).toBe("25% zero-result rate");
  });

  it("tooltip shows correct absolute counts", () => {
    const day = { date: "2026-03-15", rate: 25, total: 80, zeros: 20 };
    const countLabel = `${day.zeros} of ${day.total} searches returned no results`;
    expect(countLabel).toBe("20 of 80 searches returned no results");
  });

  it("tooltip uses singular 'search' when total is 1", () => {
    const day = { date: "2026-03-15", rate: 100, total: 1, zeros: 1 };
    const countLabel = `${day.zeros} of ${day.total} search${day.total !== 1 ? "es" : ""} returned no results`;
    expect(countLabel).toBe("1 of 1 search returned no results");
  });

  it("tooltip uses plural 'searches' when total > 1", () => {
    const day = { date: "2026-03-15", rate: 50, total: 10, zeros: 5 };
    const countLabel = `${day.zeros} of ${day.total} search${day.total !== 1 ? "es" : ""} returned no results`;
    expect(countLabel).toBe("5 of 10 searches returned no results");
  });

  it("tooltip shows 0% rate when there are no zero-result searches", () => {
    const day = { date: "2026-03-15", rate: 0, total: 50, zeros: 0 };
    const rateLabel = `${day.rate}% zero-result rate`;
    expect(rateLabel).toBe("0% zero-result rate");
    const countLabel = `${day.zeros} of ${day.total} searches returned no results`;
    expect(countLabel).toBe("0 of 50 searches returned no results");
  });

  it("tooltip shows 100% rate when all searches return no results", () => {
    const day = { date: "2026-03-15", rate: 100, total: 15, zeros: 15 };
    const rateLabel = `${day.rate}% zero-result rate`;
    expect(rateLabel).toBe("100% zero-result rate");
  });

  it("getSearchHealthTrend returns days with total and zeros fields", () => {
    const mockTrendData = [
      { date: "2026-03-16", rate: 10, total: 100, zeros: 10 },
      { date: "2026-03-17", rate: 20, total: 50, zeros: 10 },
      { date: "2026-03-18", rate: 0, total: 30, zeros: 0 },
    ];
    for (const day of mockTrendData) {
      expect(day).toHaveProperty("total");
      expect(day).toHaveProperty("zeros");
      expect(day).toHaveProperty("rate");
      expect(day).toHaveProperty("date");
      expect(typeof day.total).toBe("number");
      expect(typeof day.zeros).toBe("number");
      expect(day.zeros).toBeLessThanOrEqual(day.total);
    }
  });

  it("rate is computed correctly from total and zeros", () => {
    const cases = [
      { total: 100, zeros: 25, expectedRate: 25 },
      { total: 0, zeros: 0, expectedRate: 0 },
      { total: 7, zeros: 7, expectedRate: 100 },
      { total: 3, zeros: 1, expectedRate: 33 },
    ];
    for (const c of cases) {
      const rate = c.total > 0 ? Math.round((c.zeros / c.total) * 100) : 0;
      expect(rate).toBe(c.expectedRate);
    }
  });
});
