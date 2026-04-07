/**
 * Investor Push Notification dispatcher
 *
 * Provides `sendPushToInvestors` — a fire-and-forget helper that:
 *  1. Looks up all push subscriptions for a given investor (or all investors
 *     in a tenant) that have opted into the relevant event type.
 *  2. Sends the notification payload via web-push.
 *  3. Automatically removes stale (410/404) subscriptions.
 *
 * Call this from funds.ts / distributions.ts / investorPortal.ts after
 * creating distributions, capital calls, or NAV updates.
 */
import { getDb } from "./db";
import { investorPushSubscriptions, investorFundNotificationPrefs } from "../../drizzle/schema";
import { eq, and, inArray } from "drizzle-orm";
import { sendPushNotification, PushPayload } from "./_core/webPush";

export type PushEventType = "distribution" | "capital_call" | "nav_update";

export interface SendPushOptions {
  tenantId: number;
  /** If provided, only notify these specific investor IDs */
  investorIds?: number[];
  /** If provided, check per-fund preferences before sending */
  fundId?: number;
  eventType: PushEventType;
  payload: PushPayload;
}

/**
 * Fan-out push notification to all relevant subscriptions.
 * Runs fire-and-forget — never throws.
 */

/**
 * Returns true if the current UTC hour falls within the quiet hours window.
 * quietHoursStart and quietHoursEnd are stored as local-time hours (0-23).
 * Since we don't store the investor's timezone, we use UTC as a best-effort proxy.
 * Investors can adjust their window to compensate for timezone offset.
 */
function isInQuietHours(start: number, end: number): boolean {
  const currentHour = new Date().getUTCHours();
  if (start <= end) {
    // e.g. 22:00 to 08:00 wraps midnight
    return currentHour >= start || currentHour < end;
  }
  // e.g. 09:00 to 17:00 (no wrap)
  return currentHour >= start && currentHour < end;
}

export async function sendPushToInvestors(opts: SendPushOptions): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;

    // Build the filter column based on event type
    const eventCol =
      opts.eventType === "distribution"
        ? investorPushSubscriptions.notifyDistributions
        : opts.eventType === "capital_call"
        ? investorPushSubscriptions.notifyCapitalCalls
        : investorPushSubscriptions.notifyNavUpdates;

    // Build where conditions
    const conditions = [
      eq(investorPushSubscriptions.tenantId, opts.tenantId),
      eq(eventCol, true),
    ];
    if (opts.investorIds && opts.investorIds.length > 0) {
      conditions.push(inArray(investorPushSubscriptions.investorId, opts.investorIds));
    }

    const subs = await db
      .select({
        id: investorPushSubscriptions.id,
        endpoint: investorPushSubscriptions.endpoint,
        p256dh: investorPushSubscriptions.p256dh,
        auth: investorPushSubscriptions.auth,
      })
      .from(investorPushSubscriptions)
      .where(and(...conditions));

    if (subs.length === 0) return;

    // Apply per-fund preferences if a fundId is provided
    let filteredSubs = subs;
    if (opts.fundId) {
      const fundPrefs = await db
        .select()
        .from(investorFundNotificationPrefs)
        .where(
          and(
            eq(investorFundNotificationPrefs.fundId, opts.fundId),
            inArray(investorFundNotificationPrefs.investorId, subs.map(s => (s as any).investorId ?? 0).filter(Boolean))
          )
        );
      // Build a map of investorId -> pref
      const prefMap = new Map(fundPrefs.map(p => [p.investorId, p]));
      filteredSubs = subs.filter(sub => {
        const pref = prefMap.get((sub as any).investorId);
        if (!pref) return true; // no per-fund pref = use global setting
        // Respect snooze — skip if snoozedUntil is in the future
        if (pref.snoozedUntil && new Date(pref.snoozedUntil) > new Date()) return false;
        const col = opts.eventType === "distribution"
          ? pref.notifyDistributions
          : opts.eventType === "capital_call"
          ? pref.notifyCapitalCalls
          : pref.notifyNavUpdates;
        return col;
      });
    }

    const staleIds: number[] = [];

    await Promise.allSettled(
      filteredSubs.map(async (sub) => {
        const { gone } = await sendPushNotification(
          { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          opts.payload
        );
        if (gone) staleIds.push(sub.id);
      })
    );

    // Clean up expired subscriptions
    if (staleIds.length > 0) {
      await db
        .delete(investorPushSubscriptions)
        .where(inArray(investorPushSubscriptions.id, staleIds))
        .catch(() => {});
    }
  } catch (err) {
    console.error("[InvestorPush] sendPushToInvestors error:", err);
  }
}
