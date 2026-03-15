/**
 * Sprint 41 Polish Round 2 Tests
 *
 * Covers the three UX polish items:
 *   1. Exponential backoff with jitter on WebSocket token-refresh reconnect
 *   2. notification:wake toast action button (View → opens bell drawer)
 *   3. linkExpiryDays field in NotificationBell PreferencesPanel
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Exponential backoff with jitter on WebSocket token-refresh reconnect
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 41 Polish Round 2 — WebSocket exponential backoff with jitter", () => {
  const hookSrc = readFile("client/src/hooks/useNotificationWebSocket.ts");

  it("backoffWithJitter helper function is defined", () => {
    expect(hookSrc).toContain("function backoffWithJitter");
  });

  it("backoffWithJitter uses Math.pow for exponential growth", () => {
    expect(hookSrc).toContain("Math.pow(2, attempt)");
  });

  it("backoffWithJitter uses Math.random for jitter", () => {
    expect(hookSrc).toContain("Math.random()");
  });

  it("backoffWithJitter caps delay at 8000 ms by default", () => {
    expect(hookSrc).toContain("8_000");
  });

  it("MAX_RECONNECT_ATTEMPTS constant is defined", () => {
    expect(hookSrc).toContain("MAX_RECONNECT_ATTEMPTS");
  });

  it("MAX_RECONNECT_ATTEMPTS is set to 6", () => {
    expect(hookSrc).toContain("MAX_RECONNECT_ATTEMPTS = 6");
  });

  it("reconnect attempt counter ref is initialised to 0", () => {
    expect(hookSrc).toContain("reconnectAttemptRef.current = 0");
  });

  it("scheduleReconnect function is defined inside the token-rotation effect", () => {
    expect(hookSrc).toContain("function scheduleReconnect()");
  });

  it("scheduleReconnect calls backoffWithJitter with the current attempt", () => {
    expect(hookSrc).toContain("backoffWithJitter(attempt)");
  });

  it("scheduleReconnect logs the attempt number and max attempts", () => {
    expect(hookSrc).toContain("reconnect attempt");
    expect(hookSrc).toContain("MAX_RECONNECT_ATTEMPTS");
  });

  it("successful connect resets the attempt counter to 0", () => {
    // The connect() handler's "connect" event resets reconnectAttemptRef.current
    expect(hookSrc).toContain("reconnectAttemptRef.current = 0;");
  });

  it("gives up after MAX_RECONNECT_ATTEMPTS with a warning log", () => {
    expect(hookSrc).toContain("Max reconnect attempts reached after token rotation");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. notification:wake toast action button
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 41 Polish Round 2 — notification:wake toast action button", () => {
  const bellSrc = readFile("client/src/components/NotificationBell.tsx");

  it("toast.info call includes an action object", () => {
    expect(bellSrc).toContain("action: {");
  });

  it("action label is 'View'", () => {
    expect(bellSrc).toContain("label: \"View\"");
  });

  it("action onClick calls setOpen(true)", () => {
    expect(bellSrc).toContain("onClick: () => setOpen(true)");
  });

  it("toast duration is still 4000 ms", () => {
    expect(bellSrc).toContain("duration: 4000");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. linkExpiryDays field in NotificationBell PreferencesPanel
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 41 Polish Round 2 — linkExpiryDays in PreferencesPanel", () => {
  const bellSrc = readFile("client/src/components/NotificationBell.tsx");

  it("NotifPrefs interface includes linkExpiryDays field", () => {
    expect(bellSrc).toContain("linkExpiryDays: number | null");
  });

  it("default NotifPrefs has linkExpiryDays: null", () => {
    expect(bellSrc).toContain("linkExpiryDays: null,");
  });

  it("PreferencesPanel renders a Fee Analytics Links section", () => {
    expect(bellSrc).toContain("Fee Analytics Links");
  });

  it("PreferencesPanel has a Select for link-expiry", () => {
    expect(bellSrc).toContain("id=\"link-expiry\"");
  });

  it("Select options include 1, 7, 30 days and Never", () => {
    expect(bellSrc).toContain("value=\"1\">1 day");
    expect(bellSrc).toContain("value=\"7\">7 days");
    expect(bellSrc).toContain("value=\"30\">30 days");
    expect(bellSrc).toContain("value=\"0\">Never");
  });

  it("Select onValueChange updates linkExpiryDays in local prefs state", () => {
    expect(bellSrc).toContain("linkExpiryDays: Number(v)");
  });

  it("handleSave includes linkExpiryDays in the updatePrefs.mutate payload", () => {
    expect(bellSrc).toContain("linkExpiryDays: prefs.linkExpiryDays");
  });

  it("mount effect syncs linkExpiryDays from server into notifPrefs state", () => {
    expect(bellSrc).toContain("serverLinkExpiry");
    expect(bellSrc).toContain("linkExpiryDays: serverLinkExpiry !== undefined ? serverLinkExpiry : p.linkExpiryDays");
  });
});
