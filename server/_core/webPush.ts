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


/**
 * Send modification approval notification
 */
export async function sendModificationApprovalNotification(
  sub: PushSubscriptionKeys,
  modificationData: {
    loanId: string;
    borrowerName: string;
    newRate: number;
    monthlyPayment: number;
  }
) {
  return sendPushNotification(sub, {
    title: '✓ Modification Approved',
    body: `Your loan modification has been approved. New rate: ${modificationData.newRate}%`,
    icon: '/icons/approval-icon.png',
    tag: `modification-${modificationData.loanId}`,
    data: {
      type: 'modification_approval',
      loanId: modificationData.loanId,
      newRate: modificationData.newRate,
      action: 'view_modification',
    },
    url: `/modification-comparison?loan=${modificationData.loanId}`,
  });
}

/**
 * Send payment reminder notification
 */
export async function sendPaymentReminderNotification(
  sub: PushSubscriptionKeys,
  paymentData: {
    loanId: string;
    borrowerName: string;
    dueDate: Date;
    amount: number;
  }
) {
  const daysUntilDue = Math.ceil(
    (paymentData.dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );

  return sendPushNotification(sub, {
    title: '💳 Payment Reminder',
    body: `Payment of $${paymentData.amount.toLocaleString()} due in ${daysUntilDue} days`,
    icon: '/icons/payment-icon.png',
    tag: `payment-${paymentData.loanId}`,
    data: {
      type: 'payment_reminder',
      loanId: paymentData.loanId,
      dueDate: paymentData.dueDate.toISOString(),
      amount: paymentData.amount,
      action: 'make_payment',
    },
    url: `/loans/${paymentData.loanId}`,
  });
}

/**
 * Send rate alert notification
 */
export async function sendRateAlertNotification(
  sub: PushSubscriptionKeys,
  rateData: {
    loanId: string;
    borrowerName: string;
    currentRate: number;
    marketRate: number;
    savings: number;
  }
) {
  return sendPushNotification(sub, {
    title: '📈 Rate Alert',
    body: `Market rates dropped! You could save $${rateData.savings.toLocaleString()} annually`,
    icon: '/icons/rate-alert-icon.png',
    tag: `rate-alert-${rateData.loanId}`,
    data: {
      type: 'rate_alert',
      loanId: rateData.loanId,
      currentRate: rateData.currentRate,
      marketRate: rateData.marketRate,
      savings: rateData.savings,
      action: 'view_recommendation',
    },
    url: `/modification-recommendations?loan=${rateData.loanId}`,
  });
}

/**
 * Send signature request notification
 */
export async function sendSignatureRequestNotification(
  sub: PushSubscriptionKeys,
  signatureData: {
    loanId: string;
    borrowerName: string;
    documentName: string;
    expiresIn: number;
  }
) {
  return sendPushNotification(sub, {
    title: '✍️ Signature Required',
    body: `Please sign ${signatureData.documentName} (expires in ${signatureData.expiresIn} days)`,
    icon: '/icons/signature-icon.png',
    tag: `signature-${signatureData.loanId}`,
    data: {
      type: 'signature_request',
      loanId: signatureData.loanId,
      documentName: signatureData.documentName,
      expiresIn: signatureData.expiresIn,
      action: 'sign_document',
    },
    url: '/mobile/document-signing',
  });
}
