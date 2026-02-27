/**
 * Web Push helper — wraps the `web-push` library with VAPID credentials
 * from ENV and provides a typed `sendPushNotification` function.
 *
 * Usage:
 *   import { sendPushNotification } from "./_core/webPush";
 *   await sendPushNotification(subscription, { title: "New Distribution", body: "..." });
 */
import webPush from "web-push";
import { ENV } from "./env";

export type PushPayload = {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  url?: string;           // URL to open when notification is clicked
  tag?: string;           // Collapse key — replaces existing notification with same tag
  data?: Record<string, unknown>;
};

export type PushSubscriptionKeys = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

let _initialized = false;

function ensureInitialized() {
  if (_initialized) return;
  if (!ENV.vapidPublicKey || !ENV.vapidPrivateKey) {
    console.warn("[WebPush] VAPID keys not configured — push notifications disabled");
    return;
  }
  webPush.setVapidDetails(
    "mailto:support@lendautomate.com",
    ENV.vapidPublicKey,
    ENV.vapidPrivateKey
  );
  _initialized = true;
}

/**
 * Send a single push notification to one subscription endpoint.
 * Returns true on success, false on failure (expired/gone subscriptions
 * return false with a 410 status so callers can delete stale records).
 */
export async function sendPushNotification(
  sub: PushSubscriptionKeys,
  payload: PushPayload
): Promise<{ ok: boolean; gone: boolean }> {
  ensureInitialized();
  if (!ENV.vapidPublicKey || !ENV.vapidPrivateKey) {
    return { ok: false, gone: false };
  }
  const pushSubscription: webPush.PushSubscription = {
    endpoint: sub.endpoint,
    keys: { p256dh: sub.p256dh, auth: sub.auth },
  };
  try {
    await webPush.sendNotification(
      pushSubscription,
      JSON.stringify(payload),
      { TTL: 86400 } // 24 h
    );
    return { ok: true, gone: false };
  } catch (err: any) {
    const status = err?.statusCode ?? 0;
    // 410 Gone / 404 Not Found = subscription expired, caller should delete it
    const gone = status === 410 || status === 404;
    if (!gone) {
      console.error("[WebPush] sendNotification error:", err?.message ?? err);
    }
    return { ok: false, gone };
  }
}
