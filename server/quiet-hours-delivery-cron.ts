/**
 * quiet-hours-delivery-cron.ts
 *
 * Every 15 minutes, find lender_notifications rows where:
 *   - snoozeUntil IS NOT NULL AND snoozeUntil <= now()
 *   - isRead = false
 *   - isArchived = false
 *
 * For each such row, clear snoozeUntil so the notification becomes
 * immediately visible in the bell drawer on the next poll/invalidation.
 *
 * This is the delivery mechanism for notifications that were suppressed
 * during a lender's quiet hours and queued for delivery at quietHoursEnd.
 */

import cron from "node-cron";
import { getDb } from "./db";
import { lenderNotifications } from "../drizzle/schema";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";

/**
 * Release all snoozed notifications whose snoozeUntil timestamp has passed.
 * Returns the number of rows updated.
 */
export async function releaseExpiredSnoozes(): Promise<{ released: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[QuietHoursDeliveryCron] Database unavailable, skipping run.");
    return { released: 0 };
  }

  const now = Date.now();

  // Find rows to release: snoozeUntil <= now, not yet read, not archived
  const result = await db
    .update(lenderNotifications)
    .set({ snoozeUntil: sql`NULL` })
    .where(
      and(
        isNotNull(lenderNotifications.snoozeUntil),
        lte(lenderNotifications.snoozeUntil, now),
        eq(lenderNotifications.isRead, false),
        eq(lenderNotifications.isArchived, false)
      )
    );

  const released =
    (result as unknown as { rowsAffected?: number }).rowsAffected ?? 0;

  if (released > 0) {
    console.log(
      `[QuietHoursDeliveryCron] Released ${released} snoozed notification(s) at ${new Date(now).toISOString()}.`
    );
  }

  return { released };
}

/**
 * Start the quiet-hours delivery cron.
 * Runs every 15 minutes: "0 0,15,30,45 * * * *"
 */
export function startQuietHoursDeliveryCron(): void {
  // 6-field cron: seconds minutes hours day-of-month month day-of-week
  // "0 0,15,30,45 * * * *" = at :00, :15, :30, :45 of every hour
  cron.schedule("0 0,15,30,45 * * * *", async () => {
    try {
      await releaseExpiredSnoozes();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[QuietHoursDeliveryCron] Unhandled error:", message);
    }
  });

  console.log(
    "[QuietHoursDeliveryCron] Scheduled — runs every 15 minutes to surface quiet-hours-snoozed notifications."
  );
}
