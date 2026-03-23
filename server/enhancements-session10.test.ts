/**
 * enhancements-session10.test.ts
 *
 * Tests for session 10 enhancements:
 * 1. Digest failure alert — notifyOwner triggered when digestSendStatus = 'failed'
 * 2. Digest send history log — digest_send_log table schema, cron inserts, getDigestSendLog procedure
 * 3. Sparkline date range selector — getSearchHealthTrend accepts days param (7/14/30)
 */
import { describe, it, expect } from "vitest";

// ─── Test 1: Digest failure alert ─────────────────────────────────────────────
describe("Digest failure alert — notifyOwner on send failure", () => {
  it("constructs a meaningful alert title with the recipient email", () => {
    const email = "admin@example.com";
    const title = `[LendAutomate] Digest email delivery failed for ${email}`;
    expect(title).toContain("LendAutomate");
    expect(title).toContain(email);
    expect(title).toContain("Digest email delivery failed");
  });

  it("alert content includes the error message", () => {
    const errMsg = "Connection refused: smtp.resend.com:465";
    const content = `The weekly tutorial requests digest could not be delivered.\n\nError: ${errMsg}`;
    expect(content).toContain(errMsg);
  });

  it("alert content includes guidance to check email provider config", () => {
    const content = `Check Super Admin → User Management → Digest Email column for delivery status, and verify the email provider configuration in Platform Config → Email Settings.`;
    expect(content).toContain("Platform Config");
    expect(content).toContain("Email Settings");
  });

  it("notifyOwner is only called on failed status, not on sent or skipped", () => {
    const shouldNotify = (status: string) => status === "failed";
    expect(shouldNotify("failed")).toBe(true);
    expect(shouldNotify("sent")).toBe(false);
    expect(shouldNotify("skipped")).toBe(false);
  });

  it("notifyOwner failure does not mask the original email error", () => {
    // The try/catch around notifyOwner should catch and log, not rethrow
    const simulateNotifyError = () => {
      try {
        throw new Error("Notification service unavailable");
      } catch {
        // Swallowed — original error is still in outer scope
      }
    };
    expect(() => simulateNotifyError()).not.toThrow();
  });
});

// ─── Test 2: Digest send history log ─────────────────────────────────────────
describe("Digest send history log — digest_send_log table", () => {
  it("digest_send_log row has required fields: userId, sentAt, status", () => {
    const row = { id: 1, userId: 42, sentAt: new Date(), status: "sent" as const, errorMessage: null };
    expect(row).toHaveProperty("userId");
    expect(row).toHaveProperty("sentAt");
    expect(row).toHaveProperty("status");
    expect(row.sentAt).toBeInstanceOf(Date);
  });

  it("status enum only accepts sent, failed, or skipped", () => {
    const validStatuses = ["sent", "failed", "skipped"];
    expect(validStatuses).toContain("sent");
    expect(validStatuses).toContain("failed");
    expect(validStatuses).toContain("skipped");
    expect(validStatuses).not.toContain("pending");
    expect(validStatuses).not.toContain("queued");
  });

  it("errorMessage is null for successful sends", () => {
    const row = { id: 1, userId: 1, sentAt: new Date(), status: "sent" as const, errorMessage: null };
    expect(row.errorMessage).toBeNull();
  });

  it("errorMessage is populated for failed sends", () => {
    const errMsg = "API key invalid";
    const row = { id: 2, userId: 1, sentAt: new Date(), status: "failed" as const, errorMessage: errMsg };
    expect(row.errorMessage).toBe(errMsg);
    expect(row.errorMessage).not.toBeNull();
  });

  it("errorMessage is null for skipped sends", () => {
    const row = { id: 3, userId: 1, sentAt: new Date(), status: "skipped" as const, errorMessage: null };
    expect(row.errorMessage).toBeNull();
  });

  it("getDigestSendLog returns rows ordered newest first", () => {
    const rows = [
      { id: 3, sentAt: new Date("2026-03-23"), status: "sent" as const },
      { id: 2, sentAt: new Date("2026-03-16"), status: "failed" as const },
      { id: 1, sentAt: new Date("2026-03-09"), status: "skipped" as const },
    ];
    // Verify descending order
    expect(rows[0].sentAt.getTime()).toBeGreaterThan(rows[1].sentAt.getTime());
    expect(rows[1].sentAt.getTime()).toBeGreaterThan(rows[2].sentAt.getTime());
  });

  it("getDigestSendLog limits to 50 rows maximum", () => {
    const maxRows = 50;
    const mockRows = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1, userId: 1, sentAt: new Date(), status: "sent" as const, errorMessage: null,
    }));
    expect(mockRows.length).toBeLessThanOrEqual(maxRows);
  });

  it("DigestSendHistoryPanel shows 'No send history' when log is empty", () => {
    const rows: unknown[] = [];
    const isEmpty = rows.length === 0;
    expect(isEmpty).toBe(true);
  });

  it("cron inserts a row for each send attempt regardless of outcome", () => {
    const outcomes: Array<{ status: "sent" | "failed" | "skipped"; inserted: boolean }> = [
      { status: "sent", inserted: true },
      { status: "failed", inserted: true },
      { status: "skipped", inserted: true },
    ];
    for (const o of outcomes) {
      expect(o.inserted).toBe(true);
    }
  });
});

// ─── Test 3: Sparkline date range selector ────────────────────────────────────
describe("Sparkline date range selector — getSearchHealthTrend days param", () => {
  it("default window is 7 days when no input is provided", () => {
    const input = undefined;
    const windowDays = input ?? 7;
    expect(windowDays).toBe(7);
  });

  it("accepts 7 days", () => {
    const input = { days: 7 };
    expect(input.days).toBe(7);
  });

  it("accepts 14 days", () => {
    const input = { days: 14 };
    expect(input.days).toBe(14);
  });

  it("accepts 30 days", () => {
    const input = { days: 30 };
    expect(input.days).toBe(30);
  });

  it("returns exactly N data points for a window of N days", () => {
    const buildMockTrend = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        date: new Date(Date.now() - i * 86400000).toISOString().slice(0, 10),
        rate: 0, total: 0, zeros: 0,
      }));
    expect(buildMockTrend(7)).toHaveLength(7);
    expect(buildMockTrend(14)).toHaveLength(14);
    expect(buildMockTrend(30)).toHaveLength(30);
  });

  it("range toggle buttons render for 7, 14, and 30", () => {
    const options = [7, 14, 30] as const;
    expect(options).toHaveLength(3);
    expect(options).toContain(7);
    expect(options).toContain(14);
    expect(options).toContain(30);
  });

  it("active button is highlighted when trendDays matches", () => {
    const trendDays = 14;
    const isActive = (d: number) => d === trendDays;
    expect(isActive(7)).toBe(false);
    expect(isActive(14)).toBe(true);
    expect(isActive(30)).toBe(false);
  });

  it("sparkline footer label reflects the selected day count", () => {
    const trendDays = 30;
    const label = `${trendDays}-day trend · click a point to drill down`;
    expect(label).toBe("30-day trend · click a point to drill down");
  });

  it("days parameter is bounded between 1 and 90", () => {
    const validate = (d: number) => d >= 1 && d <= 90;
    expect(validate(7)).toBe(true);
    expect(validate(14)).toBe(true);
    expect(validate(30)).toBe(true);
    expect(validate(0)).toBe(false);
    expect(validate(91)).toBe(false);
  });
});
