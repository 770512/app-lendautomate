/**
 * Sprint 41 Follow-up Tests
 *
 * Covers the three follow-up features shipped after Sprint 41:
 *   1. WebSocket reconnect on token refresh
 *   2. notification:wake toast badge
 *   3. Server-side persistence of feeAnalyticsLinkExpiry
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. WebSocket reconnect on token refresh
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 41 Follow-up — WebSocket reconnect on token refresh", () => {
  const hookSrc = readFile("client/src/hooks/useNotificationWebSocket.ts");
  const authCtxSrc = readFile("client/src/contexts/AuthContext.tsx");

  it("useAccessToken hook is exported from AuthContext", () => {
    expect(authCtxSrc).toContain("export function useAccessToken");
  });

  it("useNotificationWebSocket imports useAccessToken", () => {
    expect(hookSrc).toContain("useAccessToken");
  });

  it("hook has a token-rotation reconnect effect that depends on accessToken", () => {
    // The effect should reference accessToken as the key dependency
    expect(hookSrc).toContain("accessToken");
    // Should disconnect and reconnect
    expect(hookSrc).toContain("Access token rotated");
  });

  it("hook reads ma_access_token from localStorage at connect time", () => {
    expect(hookSrc).toContain("ma_access_token");
  });

  it("reconnect effect uses a short delay before reconnecting", () => {
    // setTimeout with 200 ms delay
    expect(hookSrc).toContain("setTimeout");
    expect(hookSrc).toContain("200");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. notification:wake toast badge
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 41 Follow-up — notification:wake toast badge", () => {
  const bellSrc = readFile("client/src/components/NotificationBell.tsx");

  it("onWake handler calls toast.info with the released count", () => {
    expect(bellSrc).toContain("toast.info");
    expect(bellSrc).toContain("snoozed notification");
  });

  it("toast message is singular for count === 1", () => {
    expect(bellSrc).toContain("1 snoozed notification is now available");
  });

  it("toast message is plural for count > 1", () => {
    expect(bellSrc).toContain("snoozed notifications are now available");
  });

  it("toast has a 4-second duration", () => {
    expect(bellSrc).toContain("duration: 4000");
  });

  it("onWake callback still invalidates both bell queries", () => {
    expect(bellSrc).toContain("getNotificationsFull.invalidate");
    expect(bellSrc).toContain("getUnreadCount.invalidate");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Server-side persistence of feeAnalyticsLinkExpiry
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 41 Follow-up — server-side expiry preference", () => {
  const schemaSrc = readFile("drizzle/schema.ts");
  const dbSrc = readFile("server/notifications.db.ts");
  const routerSrc = readFile("server/routers/notificationCenter.ts");
  const feeAnalyticsSrc = readFile("client/src/pages/FeeAnalytics.tsx");

  it("lenderNotificationDigestPrefs schema has linkExpiryDays column", () => {
    expect(schemaSrc).toContain("linkExpiryDays");
  });

  it("updateNotificationDigestPrefs accepts linkExpiryDays parameter", () => {
    expect(dbSrc).toContain("linkExpiryDays?: number | null");
  });

  it("updateNotificationDigestPrefs persists linkExpiryDays in setFields", () => {
    expect(dbSrc).toContain("setFields.linkExpiryDays = linkExpiryDays");
  });

  it("getNotificationPreferences procedure returns linkExpiryDays", () => {
    expect(routerSrc).toContain("linkExpiryDays: prefs?.linkExpiryDays");
  });

  it("updateNotificationPreferences procedure accepts linkExpiryDays input", () => {
    expect(routerSrc).toContain("linkExpiryDays: z.number().int().min(0).max(30).nullable().optional()");
  });

  it("FeeAnalytics queries getNotificationPreferences on mount", () => {
    expect(feeAnalyticsSrc).toContain("getNotificationPreferences.useQuery");
  });

  it("FeeAnalytics has persistExpiryDays helper that calls updateNotificationPreferences", () => {
    expect(feeAnalyticsSrc).toContain("persistExpiryDays");
    expect(feeAnalyticsSrc).toContain("updateNotifPrefs.mutate");
  });

  it("FeeAnalytics syncs server value into local state via useEffect", () => {
    expect(feeAnalyticsSrc).toContain("notifPrefs.data?.linkExpiryDays");
  });

  it("expiry selector onClick uses persistExpiryDays instead of inline setExpiryDays", () => {
    // The old inline pattern should be gone
    expect(feeAnalyticsSrc).not.toContain("setExpiryDays(days);\n                      try { localStorage.setItem");
    // The new helper should be present
    expect(feeAnalyticsSrc).toContain("persistExpiryDays(days)");
  });
});
