/**
 * lenderPush.ts — helpers for sending Web Push notifications to lender-side users
 *
 * Mirrors investorPush.ts but targets the lender_push_subscriptions table.
 */
import { getDb } from "./db";
import { lenderPushSubscriptions, lenderNotifications } from "../../drizzle/schema";
import { eq, and, inArray } from "drizzle-orm";
import { sendPushNotification } from "./_core/webPush";

export type LenderPushEventType =
  | "new_deal"
  | "loan_payment"
  | "capital_call_funded"
  | "doc_upload";

interface LenderPushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  badge?: string;
  tag?: string;
}

interface SendLenderPushOptions {
  tenantId: number;
  eventType: LenderPushEventType;
  payload: LenderPushPayload;
}

/**
 * Fan-out a push notification to all lender users subscribed to the given event type.
 * Silently removes stale (410) subscriptions.
 */

/**
 * Returns true if the current UTC hour falls within the quiet hours window.
 * start/end are 0-23 hour values. Handles midnight wrap-around.
 */
function isInQuietHours(start: number, end: number): boolean {
  const h = new Date().getUTCHours();
  if (start > end) return h >= start || h < end; // wraps midnight
  return h >= start && h < end;
}

export async function sendPushToLenderUsers(opts: SendLenderPushOptions): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  // Determine the toggle column for this event type
  const toggleMap: Record<LenderPushEventType, keyof typeof lenderPushSubscriptions.$inferSelect> = {
    new_deal: "notifyNewDeals",
    loan_payment: "notifyLoanPayments",
    capital_call_funded: "notifyCapitalCallFunded",
    doc_upload: "notifyDocUploads",
  };
  const toggleCol = toggleMap[opts.eventType];

  // Fetch all enabled subscriptions for this tenant + event type
  const subs = await db
    .select()
    .from(lenderPushSubscriptions)
    .where(
      and(
        eq(lenderPushSubscriptions.tenantId, opts.tenantId),
        eq(lenderPushSubscriptions[toggleCol] as any, 1)
      )
    );

  if (!subs.length) return;

  const staleIds: number[] = [];

  await Promise.allSettled(
    subs.map(async (sub) => {
      // Skip if quiet hours are active for this subscription
      if (sub.quietHoursEnabled && isInQuietHours(sub.quietHoursStart ?? 22, sub.quietHoursEnd ?? 8)) {
        return;
      }
      try {
        await sendPushNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          {
            title: opts.payload.title,
            body: opts.payload.body,
            url: opts.payload.url ?? "/",
            icon: opts.payload.icon ?? "/icons/icon-192.png",
            badge: opts.payload.badge ?? "/icons/icon-192.png",
            tag: opts.payload.tag ?? opts.eventType,
          }
        );
      } catch (err: any) {
        // Remove stale subscriptions (HTTP 410 Gone)
        if (err?.statusCode === 410 || err?.body?.includes?.("unsubscribed")) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  // Cleanup stale subscriptions
  for (const id of staleIds) {
    await db.delete(lenderPushSubscriptions).where(eq(lenderPushSubscriptions.id, id)).catch(() => {});
  }

  // Log notification to lender_notifications for all subscribed users (deduplicated by userId)
  const notifiedUserIds = [...new Set(subs.map(s => s.userId))];
  if (notifiedUserIds.length > 0) {
    const rows = notifiedUserIds.map(userId => ({
      tenantId: opts.tenantId,
      userId,
      type: opts.eventType,
      title: opts.payload.title,
      body: opts.payload.body,
      url: opts.payload.url ?? null,
    }));
    await db.insert(lenderNotifications).values(rows).catch(() => {});
  }
}
