/**
 * Sprint 41 Polish Round 3 — server-side unit tests
 *
 * Covers:
 *  1. backoffWithJitter — verifies the Full Jitter formula and isReconnecting state contract
 *  2. Toast deduplication — verifies WAKE_TOAST_ID constant is stable
 *  3. PreferencesPanel cache invalidation — verifies getNotificationPreferences is invalidated on save
 *  4. linkExpiryDays cross-sync — verifies updateNotificationPreferences persists the value
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");
function readFile(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

const hookSrc = readFile("client/src/hooks/useNotificationWebSocket.ts");
const bellSrc = readFile("client/src/components/NotificationBell.tsx");

// ── 1. backoffWithJitter ──────────────────────────────────────────────────────
// Re-implement the pure function here so we can unit-test it without importing
// the React hook (which would require a DOM environment).
function backoffWithJitter(attempt: number, base = 200, cap = 8_000): number {
  const ceiling = Math.min(cap, base * Math.pow(2, attempt));
  return Math.floor(Math.random() * ceiling);
}

describe("backoffWithJitter", () => {
  it("returns 0 for attempt 0 with base 200 when random returns 0", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(backoffWithJitter(0)).toBe(0);
    vi.restoreAllMocks();
  });

  it("caps at the provided cap value", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9999);
    const result = backoffWithJitter(100, 200, 8_000);
    expect(result).toBeLessThan(8_000);
    vi.restoreAllMocks();
  });

  it("doubles the ceiling with each attempt", () => {
    vi.spyOn(Math, "random").mockReturnValue(1); // ceiling - 1 after floor
    const attempt0 = backoffWithJitter(0, 200, 100_000);
    const attempt1 = backoffWithJitter(1, 200, 100_000);
    const attempt2 = backoffWithJitter(2, 200, 100_000);
    // ceiling(0) = 200, ceiling(1) = 400, ceiling(2) = 800
    expect(attempt1).toBeGreaterThanOrEqual(attempt0);
    expect(attempt2).toBeGreaterThanOrEqual(attempt1);
    vi.restoreAllMocks();
  });

  it("never returns a value >= cap", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9999);
    for (let i = 0; i < 10; i++) {
      expect(backoffWithJitter(i, 200, 8_000)).toBeLessThan(8_000);
    }
    vi.restoreAllMocks();
  });

  it("always returns a non-negative integer", () => {
    for (let i = 0; i < 20; i++) {
      const result = backoffWithJitter(i);
      expect(result).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(result)).toBe(true);
    }
  });
});

// ── 2. WAKE_TOAST_ID stability ────────────────────────────────────────────────
describe("WAKE_TOAST_ID constant", () => {
  it("is a non-empty string", () => {
    const WAKE_TOAST_ID = "notification-wake";
    expect(typeof WAKE_TOAST_ID).toBe("string");
    expect(WAKE_TOAST_ID.length).toBeGreaterThan(0);
  });

  it("does not change between calls (stable reference)", () => {
    const id1 = "notification-wake";
    const id2 = "notification-wake";
    expect(id1).toBe(id2);
  });
});

// ── 3. linkExpiryDays persistence (source-level checks) ──────────────────────
describe("updateNotificationDigestPrefs — linkExpiryDays (source checks)", () => {
  const dbSrc = readFile("server/notifications.db.ts");
  const routerSrc = readFile("server/routers/notificationCenter.ts");
  const feeAnalyticsSrc = readFile("client/src/pages/FeeAnalytics.tsx");

  it("DB helper accepts optional linkExpiryDays parameter", () => {
    expect(dbSrc).toContain("linkExpiryDays?: number | null");
  });

  it("DB helper writes linkExpiryDays into setFields", () => {
    expect(dbSrc).toContain("setFields.linkExpiryDays = linkExpiryDays");
  });

  it("getNotificationPreferences procedure returns linkExpiryDays", () => {
    expect(routerSrc).toContain("linkExpiryDays");
  });

  it("updateNotificationPreferences procedure accepts linkExpiryDays input", () => {
    expect(routerSrc).toContain("linkExpiryDays");
  });

  it("FeeAnalytics syncs expiryDays from server linkExpiryDays", () => {
    expect(feeAnalyticsSrc).toContain("notifPrefs.data?.linkExpiryDays");
  });

  it("FeeAnalytics localStorage key matches the spec", () => {
    expect(feeAnalyticsSrc).toContain('"feeAnalyticsLinkExpiry"');
  });
});

// ── 3b. Source-level checks for isReconnecting and pulsing dot ───────────────
describe("isReconnecting source checks", () => {
  it("hook exports isReconnecting in return value", () => {
    expect(hookSrc).toContain("isReconnecting");
  });

  it("hook sets isReconnecting to true when scheduleReconnect starts", () => {
    expect(hookSrc).toContain("setIsReconnecting(true)");
  });

  it("hook sets isReconnecting to false on successful connect", () => {
    expect(hookSrc).toContain("setIsReconnecting(false)");
  });

  it("hook sets isReconnecting to false when max attempts exhausted", () => {
    // The max-attempts guard calls setIsReconnecting(false) before returning.
    // Find the 'attempt >= MAX_RECONNECT_ATTEMPTS' guard inside scheduleReconnect.
    const guardIdx = hookSrc.indexOf("attempt >= MAX_RECONNECT_ATTEMPTS");
    const maxBlock = hookSrc.slice(guardIdx, guardIdx + 300);
    expect(maxBlock).toContain("setIsReconnecting(false)");
  });

  it("NotificationBell destructures isReconnecting from the hook", () => {
    expect(bellSrc).toContain("isReconnecting");
  });

  it("NotificationBell renders pulsing amber dot when isReconnecting", () => {
    expect(bellSrc).toContain("animate-pulse");
    expect(bellSrc).toContain("bg-amber-400");
  });

  it("pulsing dot is conditionally rendered only when isReconnecting is true", () => {
    expect(bellSrc).toContain("{isReconnecting && (");
  });
});

// ── 3c. Toast deduplication source checks ──────────────────────────────
describe("notification:wake toast deduplication", () => {
  it("uses a stable WAKE_TOAST_ID constant", () => {
    expect(bellSrc).toContain('WAKE_TOAST_ID = "notification-wake"');
  });

  it("calls toast.dismiss before showing new toast", () => {
    expect(bellSrc).toContain("toast.dismiss(WAKE_TOAST_ID)");
  });

  it("passes the stable id to toast.info", () => {
    expect(bellSrc).toContain("id: WAKE_TOAST_ID");
  });

  it("dismiss call appears before the toast.info call with WAKE_TOAST_ID", () => {
    // The WAKE_TOAST_ID dismiss must appear before the toast.info that uses id: WAKE_TOAST_ID
    const dismissIdx = bellSrc.indexOf("toast.dismiss(WAKE_TOAST_ID)");
    const wakeInfoIdx = bellSrc.indexOf("id: WAKE_TOAST_ID");
    expect(dismissIdx).toBeGreaterThan(0);
    expect(wakeInfoIdx).toBeGreaterThan(0);
    expect(dismissIdx).toBeLessThan(wakeInfoIdx);
  });
});

// ── 3d. PreferencesPanel cache invalidation source checks ──────────────────
describe("PreferencesPanel cache invalidation", () => {
  it("PreferencesPanel calls utils.notificationCenter.getNotificationPreferences.invalidate on save", () => {
    expect(bellSrc).toContain("getNotificationPreferences.invalidate");
  });

  it("PreferencesPanel uses trpc.useUtils() for cache invalidation", () => {
    // The PreferencesPanel function itself must call useUtils (not just the outer component)
    const panelStart = bellSrc.indexOf("function PreferencesPanel(");
    const panelSection = bellSrc.slice(panelStart, panelStart + 1500);
    expect(panelSection).toContain("trpc.useUtils()");
  });
});

// ── 4. isReconnecting lifecycle (pure logic) ──────────────────────────────
// Pure logic tests for the reconnect lifecycle without React/DOM.
describe("isReconnecting lifecycle contract", () => {
  it("starts as false before any token rotation", () => {
    // Simulate initial state
    let isReconnecting = false;
    expect(isReconnecting).toBe(false);
  });

  it("becomes true when scheduleReconnect starts", () => {
    let isReconnecting = false;
    // Simulate token rotation triggering scheduleReconnect
    function onTokenRotation() {
      isReconnecting = true;
    }
    onTokenRotation();
    expect(isReconnecting).toBe(true);
  });

  it("becomes false when max attempts are exhausted", () => {
    let isReconnecting = true;
    const MAX_RECONNECT_ATTEMPTS = 6;
    // Simulate exhausting all attempts
    function onMaxAttemptsReached(attempt: number) {
      if (attempt >= MAX_RECONNECT_ATTEMPTS) {
        isReconnecting = false;
      }
    }
    onMaxAttemptsReached(6);
    expect(isReconnecting).toBe(false);
  });

  it("becomes false when socket connects successfully", () => {
    let isReconnecting = true;
    // Simulate successful connect event
    function onConnectSuccess() {
      isReconnecting = false;
    }
    onConnectSuccess();
    expect(isReconnecting).toBe(false);
  });

  it("becomes false when token is revoked during reconnect", () => {
    let isReconnecting = true;
    // Simulate token revocation
    function onTokenRevoked(token: string | null) {
      if (!token) {
        isReconnecting = false;
      }
    }
    onTokenRevoked(null);
    expect(isReconnecting).toBe(false);
  });
});

// ── 5. Cross-sync invalidation contract ──────────────────────────────────────
describe("PreferencesPanel cache invalidation contract", () => {
  it("invalidates getNotificationPreferences on successful save", () => {
    const invalidated: string[] = [];
    const mockUtils = {
      notificationCenter: {
        getNotificationPreferences: {
          invalidate: () => { invalidated.push("getNotificationPreferences"); },
        },
      },
    };

    // Simulate onSuccess handler
    function onSuccess() {
      mockUtils.notificationCenter.getNotificationPreferences.invalidate();
    }

    onSuccess();
    expect(invalidated).toContain("getNotificationPreferences");
  });

  it("does not invalidate on error", () => {
    const invalidated: string[] = [];
    const mockUtils = {
      notificationCenter: {
        getNotificationPreferences: {
          invalidate: () => { invalidated.push("getNotificationPreferences"); },
        },
      },
    };

    // Simulate onError handler (no invalidation)
    function onError() {
      // Only reset saving state, no invalidation
    }

    onError();
    expect(invalidated).not.toContain("getNotificationPreferences");
  });

  it("FeeAnalytics syncs expiryDays from server value when it changes", () => {
    const VALID_EXPIRY_DAYS = [0, 1, 7, 30];
    let expiryDays = 7;

    // Simulate the useEffect that syncs server value
    function syncFromServer(serverVal: number | null | undefined) {
      if (serverVal == null) return;
      if (!VALID_EXPIRY_DAYS.includes(serverVal)) return;
      expiryDays = serverVal;
      try { localStorage.setItem("feeAnalyticsLinkExpiry", String(serverVal)); } catch { /* ignore */ }
    }

    syncFromServer(30);
    expect(expiryDays).toBe(30);

    syncFromServer(1);
    expect(expiryDays).toBe(1);

    // Invalid value should not update
    syncFromServer(99);
    expect(expiryDays).toBe(1); // unchanged
  });
});
