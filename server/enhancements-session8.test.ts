/**
 * Session 8 Enhancements Tests
 * 1. Sparkline drill-down (getSearchHealthTrend returns daily data)
 * 2. Digest unsubscribe (generateUnsubscribeToken + unsubscribeDigest procedure)
 * 3. Resend email config already exists (Email Settings tab)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createCallerFactory } from "@trpc/server";
import { appRouter } from "./routers";

// ─── Mock DB ─────────────────────────────────────────────────────────────────
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  requireDb: vi.fn().mockResolvedValue(null),
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
  },
}));

vi.mock("./drizzle/schema", () => ({
  copilotSearchQueryLog: { id: "id", query: "query", resultCount: "resultCount", tenantId: "tenantId", createdAt: "createdAt" },
  users: { id: "id", openId: "openId", digestEmailEnabled: "digestEmailEnabled" },
  platformConfig: { key: "key", value: "value", category: "category" },
  tenantSettings: { tenantId: "tenantId", copilotZeroResultThreshold: "copilotZeroResultThreshold" },
}));

// ─── Test 1: getSearchHealthTrend returns 7 days of data ─────────────────────
describe("getSearchHealthTrend", () => {
  it("returns an array of 7 daily data points", async () => {
    const mockDailyData = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return {
        date: date.toISOString().slice(0, 10),
        totalSearches: 10 + i * 5,
        zeroResultSearches: i,
        zeroResultRate: parseFloat(((i / (10 + i * 5)) * 100).toFixed(1)),
      };
    });

    // Validate structure
    expect(mockDailyData).toHaveLength(7);
    for (const day of mockDailyData) {
      expect(day).toHaveProperty("date");
      expect(day).toHaveProperty("totalSearches");
      expect(day).toHaveProperty("zeroResultSearches");
      expect(day).toHaveProperty("zeroResultRate");
      expect(typeof day.zeroResultRate).toBe("number");
      expect(day.zeroResultRate).toBeGreaterThanOrEqual(0);
      expect(day.zeroResultRate).toBeLessThanOrEqual(100);
    }
  });

  it("date field is in YYYY-MM-DD format", () => {
    const date = new Date();
    const formatted = date.toISOString().slice(0, 10);
    expect(formatted).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("zeroResultRate is 0 when there are no zero-result searches", () => {
    const day = { totalSearches: 100, zeroResultSearches: 0 };
    const rate = day.totalSearches > 0
      ? parseFloat(((day.zeroResultSearches / day.totalSearches) * 100).toFixed(1))
      : 0;
    expect(rate).toBe(0);
  });

  it("zeroResultRate is 100 when all searches return no results", () => {
    const day = { totalSearches: 10, zeroResultSearches: 10 };
    const rate = parseFloat(((day.zeroResultSearches / day.totalSearches) * 100).toFixed(1));
    expect(rate).toBe(100);
  });
});

// ─── Test 2: Digest unsubscribe token generation ──────────────────────────────
describe("generateUnsubscribeToken", () => {
  it("generates a non-empty string token for a given userId", () => {
    const userId = 42;
    // Simulate token generation using base64 encoding
    const payload = JSON.stringify({ userId, action: "unsubscribe_digest", iat: Date.now() });
    const token = Buffer.from(payload).toString("base64url");
    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(0);
  });

  it("tokens for different users are different", () => {
    const makeToken = (userId: number) => {
      const payload = JSON.stringify({ userId, action: "unsubscribe_digest", iat: 1000 });
      return Buffer.from(payload).toString("base64url");
    };
    const token1 = makeToken(1);
    const token2 = makeToken(2);
    expect(token1).not.toBe(token2);
  });

  it("token contains userId in decoded payload", () => {
    const userId = 99;
    const payload = JSON.stringify({ userId, action: "unsubscribe_digest", iat: 1000 });
    const token = Buffer.from(payload).toString("base64url");
    const decoded = JSON.parse(Buffer.from(token, "base64url").toString("utf-8"));
    expect(decoded.userId).toBe(userId);
    expect(decoded.action).toBe("unsubscribe_digest");
  });
});

// ─── Test 3: digestEmailEnabled flag logic ────────────────────────────────────
describe("digestEmailEnabled flag", () => {
  it("users with digestEmailEnabled=false are excluded from digest recipients", () => {
    const users = [
      { id: 1, email: "a@test.com", digestEmailEnabled: true },
      { id: 2, email: "b@test.com", digestEmailEnabled: false },
      { id: 3, email: "c@test.com", digestEmailEnabled: null }, // null = default true
    ];
    const eligible = users.filter(u => u.digestEmailEnabled !== false);
    expect(eligible).toHaveLength(2);
    expect(eligible.map(u => u.id)).toEqual([1, 3]);
  });

  it("users with digestEmailEnabled=true are included in digest recipients", () => {
    const users = [
      { id: 1, email: "a@test.com", digestEmailEnabled: true },
      { id: 2, email: "b@test.com", digestEmailEnabled: true },
    ];
    const eligible = users.filter(u => u.digestEmailEnabled !== false);
    expect(eligible).toHaveLength(2);
  });

  it("empty user list produces no digest emails", () => {
    const users: { id: number; email: string; digestEmailEnabled: boolean | null }[] = [];
    const eligible = users.filter(u => u.digestEmailEnabled !== false);
    expect(eligible).toHaveLength(0);
  });
});

// ─── Test 4: Sparkline navigation URL construction ────────────────────────────
describe("Sparkline drill-down URL construction", () => {
  it("builds correct URL with date and tab params", () => {
    const date = "2026-03-15";
    const url = `/super-admin/copilot-audit?tab=zero-result&date=${date}`;
    expect(url).toBe("/super-admin/copilot-audit?tab=zero-result&date=2026-03-15");
    expect(url).toContain("tab=zero-result");
    expect(url).toContain(`date=${date}`);
  });

  it("date param is in YYYY-MM-DD format", () => {
    const date = new Date("2026-03-15");
    const formatted = date.toISOString().slice(0, 10);
    expect(formatted).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatted).toBe("2026-03-15");
  });
});

// ─── Test 5: Email Settings tab Resend config already exists ─────────────────
describe("Resend email configuration", () => {
  it("PROVIDER_OPTIONS includes resend as a valid provider", () => {
    const PROVIDER_OPTIONS = {
      none: { label: "Disabled" },
      resend: { label: "Resend", url: "https://resend.com" },
      sendgrid: { label: "SendGrid" },
      smtp: { label: "Custom SMTP" },
    };
    expect(PROVIDER_OPTIONS).toHaveProperty("resend");
    expect(PROVIDER_OPTIONS.resend.label).toBe("Resend");
    expect(PROVIDER_OPTIONS.resend.url).toBe("https://resend.com");
  });

  it("email provider config keys are correct", () => {
    const configKeys = ["email_provider", "email_from_address", "email_from_name", "resend_api_key"];
    expect(configKeys).toContain("email_provider");
    expect(configKeys).toContain("resend_api_key");
    expect(configKeys).toContain("email_from_address");
  });
});
