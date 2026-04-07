/**
 * quiet-hours-delivery-cron.ts
 *
 * Every 15 minutes, find lender_notifications rows where:
 *   - snoozeUntil IS NOT NULL AND snoozeUntil <= now()
 *   - isRead = false
 *   - isArchived = false
 *
 * For each such row:
 *   1. Clear snoozeUntil so the notification becomes immediately visible
 *      in the bell drawer on the next poll/invalidation.
 *   2. Emit a `notification:wake` Socket.IO event to the affected lender's
 *      connected clients so the bell badge updates in real time without
 *      waiting for the next 30-second poll.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { lenderNotifications } from "../../drizzle/schema";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { getWebSocketServer } from "./notificationWebSocket";

/**
 * Release all snoozed notifications whose snoozeUntil timestamp has passed,
 * and push a `notification:wake` WebSocket event to each affected user.
 *
 * Returns the number of rows released.
 */
export async function releaseExpiredSnoozes(): Promise<{ released: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[QuietHoursDeliveryCron] Database unavailable, skipping run.");
    return { released: 0 };
  }

  const now = Date.now();

  // ── Step 1: SELECT affected rows so we know which users to notify ──────────
  const toRelease = await db
    .select({
      id: lenderNotifications.id,
      userId: lenderNotifications.userId,
    })
    .from(lenderNotifications)
    .where(
      and(
        isNotNull(lenderNotifications.snoozeUntil),
        lte(lenderNotifications.snoozeUntil, now),
        eq(lenderNotifications.isRead, false),
        eq(lenderNotifications.isArchived, false)
      )
    );

  if (toRelease.length === 0) {
    return { released: 0 };
  }

  // ── Step 2: UPDATE — clear snoozeUntil for all matched rows ────────────────
  await db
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

  console.log(
    `[QuietHoursDeliveryCron] Released ${toRelease.length} snoozed notification(s) at ${new Date(now).toISOString()}.`
  );

  // ── Step 3: Emit notification:wake to each affected user via Socket.IO ─────
  // Deduplicate user IDs so we emit once per user even if they have multiple
  // notifications waking up in the same cron tick.
  const io = getWebSocketServer();
  if (io) {
    const uniqueUserIds = [...new Set(toRelease.map((r) => String(r.userId)))];
    for (const userId of uniqueUserIds) {
      io.to(`user:${userId}`).emit("notification:wake", {
        releasedAt: now,
        count: toRelease.filter((r) => String(r.userId) === userId).length,
      });
    }
    console.log(
      `[QuietHoursDeliveryCron] Emitted notification:wake to ${uniqueUserIds.length} user(s).`
    );
  } else {
    console.warn(
      "[QuietHoursDeliveryCron] WebSocket server not available — clients will pick up changes on next poll."
    );
  }

  return { released: toRelease.length };
}

/**
 * Start the quiet-hours delivery cron.
 * Runs every 15 minutes: "0 0,15,30,45 * * * *"
 */
export function startQuietHoursDeliveryCron(): void {
  // 6-field cron: seconds minutes hours day-of-month month day-of-week
  // "0 0,15,30,45 * * * *" = at :00, :15, :30, :45 of every hour
  cron.schedule("0 1,16,31,46 * * * *", async () => {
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
