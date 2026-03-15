/**
 * realtime-notifications.test.ts
 *
 * TDD tests for the real-time WebSocket notification system:
 * 1. Fix broken getWebSocketInstance import alias
 * 2. NotificationBell wires onNotification to invalidate queries + play sound
 * 3. Browser push permission request wired into NotificationBell settings
 * 4. lenderPush.savePushSubscription called from frontend after permission granted
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

// ── Source files ──────────────────────────────────────────────────────────────
const pipelineSrc = readFileSync(
  resolve(ROOT, "server/notificationDeliveryPipeline.ts"),
  "utf8"
);
const wsSrc = readFileSync(
  resolve(ROOT, "server/notificationWebSocket.ts"),
  "utf8"
);
const bellSrc = readFileSync(
  resolve(ROOT, "client/src/components/NotificationBell.tsx"),
  "utf8"
);
const wsHookSrc = readFileSync(
  resolve(ROOT, "client/src/hooks/useNotificationWebSocket.ts"),
  "utf8"
);
const lenderPushRouterSrc = readFileSync(
  resolve(ROOT, "server/routers/lenderPush.ts"),
  "utf8"
);

// ── 1. Fix broken import alias ────────────────────────────────────────────────
describe("WebSocket import alias fix", () => {
  it("notificationWebSocket.ts exports getWebSocketInstance (or alias)", () => {
    // The delivery pipeline imports getWebSocketInstance — the server must export it
    expect(
      wsSrc.includes("export function getWebSocketInstance") ||
      wsSrc.includes("getWebSocketInstance")
    ).toBe(true);
  });

  it("notificationDeliveryPipeline.ts imports getWebSocketInstance successfully", () => {
    // The import must reference a name that is actually exported
    expect(pipelineSrc).toContain("getWebSocketInstance");
    // The function must be called in the broadcast path
    const broadcastIdx = pipelineSrc.indexOf("broadcastNotificationToUser");
    const block = pipelineSrc.slice(broadcastIdx, broadcastIdx + 1500);
    expect(block).toContain("getWebSocketInstance()");
  });

  it("getWebSocketInstance is exported from notificationWebSocket.ts", () => {
    expect(wsSrc).toMatch(/export function getWebSocketInstance/);
  });
});

// ── 2. NotificationBell: onNotification invalidates queries + plays sound ─────
describe("NotificationBell real-time updates", () => {
  it("passes onNotification callback to useNotificationWebSocket", () => {
    const hookCallIdx = bellSrc.indexOf("useNotificationWebSocket(");
    expect(hookCallIdx).toBeGreaterThan(-1);
    const block = bellSrc.slice(hookCallIdx, hookCallIdx + 800);
    expect(block).toContain("onNotification");
  });

  it("onNotification invalidates getNotificationsFull query", () => {
    const hookCallIdx = bellSrc.indexOf("useNotificationWebSocket(");
    const block = bellSrc.slice(hookCallIdx, hookCallIdx + 1200);
    expect(block).toContain("getNotificationsFull");
    expect(block).toContain("invalidate");
  });

  it("onNotification invalidates getUnreadCount query", () => {
    const hookCallIdx = bellSrc.indexOf("useNotificationWebSocket(");
    const block = bellSrc.slice(hookCallIdx, hookCallIdx + 1200);
    expect(block).toContain("getUnreadCount");
  });

  it("onNotification shows a toast for the new notification", () => {
    const hookCallIdx = bellSrc.indexOf("useNotificationWebSocket(");
    const block = bellSrc.slice(hookCallIdx, hookCallIdx + 1200);
    expect(block).toContain("toast");
  });

  it("onNotification plays a sound when soundEnabled", () => {
    // The bell should play a notification sound on new notification:new events
    expect(bellSrc).toMatch(/playSound|Audio|sound|chime|bell/i);
    const hookCallIdx = bellSrc.indexOf("useNotificationWebSocket(");
    const block = bellSrc.slice(hookCallIdx, hookCallIdx + 1500);
    // Either plays sound inline or calls a playSound helper
    expect(block).toMatch(/playSound|Audio|sound/i);
  });
});

// ── 3. Browser push permission request in NotificationBell ────────────────────
describe("Browser push permission request", () => {
  it("NotificationBell has a push notifications enable button or toggle", () => {
    expect(bellSrc).toMatch(/push|Push|browser.*notif|Notification.*permission/i);
  });

  it("NotificationBell calls Notification.requestPermission or subscribeToPush", () => {
    expect(bellSrc).toMatch(/requestPermission|subscribeToPush|PushManager|pushSubscription/i);
  });

  it("lenderPush router has subscribe procedure", () => {
    expect(lenderPushRouterSrc).toContain("subscribe: protectedProcedure");
  });

  it("NotificationBell calls trpc.lenderPush.subscribe after permission granted", () => {
    expect(bellSrc).toMatch(/lenderPush\.subscribe|lenderPush\.savePushSubscription/);
  });
});

// ── 4. Sound playback wired to notification:new ───────────────────────────────
describe("Notification sound playback", () => {
  it("useNotificationWebSocket hook fires onNotification when notification:new arrives", () => {
    expect(wsHookSrc).toContain("notification:new");
    const idx = wsHookSrc.indexOf("notification:new");
    const block = wsHookSrc.slice(idx, idx + 200);
    expect(block).toContain("onNotification");
  });

  it("NotificationBell loads sound preference from trpc.notificationSounds", () => {
    expect(bellSrc).toMatch(/notificationSounds|getSoundPreference|soundPreference/i);
  });

  it("NotificationBell respects soundEnabled preference before playing", () => {
    expect(bellSrc).toMatch(/soundEnabled|sound.*enabled|enabled.*sound/i);
  });
});

// ── 5. Reconnection logic ─────────────────────────────────────────────────────
describe("WebSocket reconnection logic", () => {
  it("useNotificationWebSocket has exponential backoff reconnect", () => {
    expect(wsHookSrc).toMatch(/backoff|reconnect|MAX_RECONNECT/i);
  });

  it("useNotificationWebSocket tracks isReconnecting state", () => {
    expect(wsHookSrc).toContain("isReconnecting");
  });

  it("NotificationBell shows reconnecting indicator", () => {
    expect(bellSrc).toContain("isReconnecting");
  });
});

// ── 6. Digest cron is started ─────────────────────────────────────────────────
describe("Digest cron job", () => {
  const coreSrc = readFileSync(
    resolve(ROOT, "server/_core/index.ts"),
    "utf8"
  );

  it("lender-digest-cron is imported in server entry point", () => {
    expect(coreSrc).toContain("startLenderDigestCron");
  });

  it("lender-digest-cron is started in server entry point", () => {
    // Find the call site (second occurrence — first is the import)
    const firstIdx = coreSrc.indexOf("startLenderDigestCron");
    expect(firstIdx).toBeGreaterThan(-1);
    const callIdx = coreSrc.indexOf("startLenderDigestCron", firstIdx + 1);
    expect(callIdx).toBeGreaterThan(-1);
    const block = coreSrc.slice(callIdx, callIdx + 50);
    expect(block).toMatch(/startLenderDigestCron\s*\(/);
  });

  it("lender-digest-cron sends digest emails on schedule", () => {
    const digestSrc = readFileSync(
      resolve(ROOT, "server/lender-digest-cron.ts"),
      "utf8"
    );
    expect(digestSrc).toContain("sendLenderNotificationDigests");
    expect(digestSrc).toContain("cron.schedule");
  });
});
