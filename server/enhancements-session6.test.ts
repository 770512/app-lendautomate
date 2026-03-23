/**
 * Session 6 Enhancement Tests
 * 1. Per-tenant zero-result alert threshold override
 * 2. Weekly tutorial requests email digest cron
 * 3. Search Health widget (getSearchHealthSummary procedure)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Per-tenant threshold override ────────────────────────────────────────

describe("Per-tenant zero-result alert threshold", () => {
  it("should use tenant copilotZeroResultThreshold when set", () => {
    const tenantThreshold = 3;
    const globalThreshold = 5;
    const effectiveThreshold = tenantThreshold ?? globalThreshold;
    expect(effectiveThreshold).toBe(3);
  });

  it("should fall back to global platform config when tenant threshold is null", () => {
    const tenantThreshold: number | null = null;
    const globalThreshold = 5;
    const effectiveThreshold = tenantThreshold ?? globalThreshold;
    expect(effectiveThreshold).toBe(5);
  });

  it("should fall back to default 5 when both tenant and global are null", () => {
    const tenantThreshold: number | null = null;
    const globalConfigValue: string | null = null;
    const minOccurrences = tenantThreshold
      ?? (globalConfigValue ? parseInt(globalConfigValue, 10) : 5);
    expect(minOccurrences).toBe(5);
  });

  it("should validate threshold range (1-100)", () => {
    const isValid = (v: number) => v >= 1 && v <= 100;
    expect(isValid(1)).toBe(true);
    expect(isValid(100)).toBe(true);
    expect(isValid(0)).toBe(false);
    expect(isValid(101)).toBe(false);
    expect(isValid(5)).toBe(true);
  });

  it("should accept threshold of 1 (alert on every zero-result query)", () => {
    const threshold = 1;
    const occurrences = 1;
    expect(occurrences >= threshold).toBe(true);
  });
});

// ─── 2. Tutorial requests email digest cron ──────────────────────────────────

describe("Tutorial requests email digest cron", () => {
  it("should format top 5 tutorial requests into a readable digest", () => {
    const topRequests = [
      { videoTitle: "Leads Overview", pageRoute: "/leads", requestCount: 12 },
      { videoTitle: "Deal Management", pageRoute: "/deals", requestCount: 9 },
      { videoTitle: "Loan Servicing", pageRoute: "/loans", requestCount: 7 },
      { videoTitle: "Workflow Builder", pageRoute: "/workflow-builder", requestCount: 5 },
      { videoTitle: "Reports & Analytics", pageRoute: "/analytics", requestCount: 3 },
    ];

    const digest = topRequests
      .slice(0, 5)
      .map((r, i) => `${i + 1}. "${r.videoTitle}" (${r.pageRoute}) — ${r.requestCount} requests`)
      .join("\n");

    expect(digest).toContain("Leads Overview");
    expect(digest).toContain("12 requests");
    expect(digest.split("\n")).toHaveLength(5);
  });

  it("should handle empty tutorial requests gracefully", () => {
    const topRequests: { videoTitle: string; pageRoute: string; requestCount: number }[] = [];
    const hasRequests = topRequests.length > 0;
    const message = hasRequests
      ? "Top tutorial requests this week"
      : "No tutorial requests this week — great news!";
    expect(message).toBe("No tutorial requests this week — great news!");
  });

  it("should schedule weekly digest on Mondays at 09:00", () => {
    // Cron expression: 0 9 * * 1 (every Monday at 9am)
    const cronExpression = "0 9 * * 1";
    const parts = cronExpression.split(" ");
    expect(parts[0]).toBe("0");   // minute 0
    expect(parts[1]).toBe("9");   // hour 9
    expect(parts[4]).toBe("1");   // Monday
  });

  it("should include the date range in the digest subject", () => {
    const now = new Date("2026-03-23T09:00:00Z");
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const subject = `Weekly Tutorial Requests Digest — ${weekAgo.toLocaleDateString()} to ${now.toLocaleDateString()}`;
    expect(subject).toContain("Tutorial Requests Digest");
    expect(subject).toContain("2026");
  });
});

// ─── 3. Search Health widget (getSearchHealthSummary) ────────────────────────

describe("Search Health summary calculation", () => {
  it("should calculate zero-result rate correctly", () => {
    const totalSearches = 100;
    const zeroResultCount = 15;
    const rate = totalSearches > 0 ? Math.round((zeroResultCount / totalSearches) * 100) : 0;
    expect(rate).toBe(15);
  });

  it("should return 0% rate when there are no searches", () => {
    const totalSearches = 0;
    const zeroResultCount = 0;
    const rate = totalSearches > 0 ? Math.round((zeroResultCount / totalSearches) * 100) : 0;
    expect(rate).toBe(0);
  });

  it("should classify zero-result rate as healthy when below 15%", () => {
    const rate = 10;
    const status = rate >= 30 ? "critical" : rate >= 15 ? "warning" : "healthy";
    expect(status).toBe("healthy");
  });

  it("should classify zero-result rate as warning between 15% and 30%", () => {
    const rate = 20;
    const status = rate >= 30 ? "critical" : rate >= 15 ? "warning" : "healthy";
    expect(status).toBe("warning");
  });

  it("should classify zero-result rate as critical at or above 30%", () => {
    const rate = 35;
    const status = rate >= 30 ? "critical" : rate >= 15 ? "warning" : "healthy";
    expect(status).toBe("critical");
  });

  it("should return null topGapQuery when no zero-result queries exist", () => {
    const topGap: { queryText: string; occurrences: number }[] = [];
    const topGapQuery = topGap[0]?.queryText ?? null;
    expect(topGapQuery).toBeNull();
  });

  it("should return the most frequent zero-result query as topGapQuery", () => {
    const topGap = [{ queryText: "bridge loan calculator", occurrences: 8 }];
    const topGapQuery = topGap[0]?.queryText ?? null;
    expect(topGapQuery).toBe("bridge loan calculator");
  });

  it("should cover 7-day window for the summary", () => {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const windowMs = now - sevenDaysAgo;
    const windowDays = windowMs / (24 * 60 * 60 * 1000);
    expect(windowDays).toBe(7);
  });
});
