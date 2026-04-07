/**
 * Syndication Deadline Cron
 *
 * Runs daily at 03:00.
 * Finds open/soft-closed syndication rooms whose `closingDeadline` has passed
 * without reaching full commitment, auto-cancels them, logs activity, and
 * notifies the platform owner.
 */
import cron from "node-cron";
import { getDb } from "./db";
import {
  dealSyndications,
  syndicationActivity,
} from "../../drizzle/schema";
import { eq, and, lte, inArray } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

// ─── Core logic (exported for testing) ───────────────────────────────────────
export async function runSyndicationDeadlineCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[SyndicationDeadlineCron] Database unavailable — skipping run.");
    return;
  }

  const now = new Date();

  // Find open or soft-closed rooms whose closingDeadline has passed
  const expiredRooms = await db
    .select()
    .from(dealSyndications)
    .where(
      and(
        inArray(dealSyndications.status, ["open", "soft_closed"]),
        lte(dealSyndications.closingDeadline, now)
      )
    );

  if (expiredRooms.length === 0) {
    console.log(`[SyndicationDeadlineCron] No expired syndication rooms at ${now.toISOString()}.`);
    return;
  }

  console.log(`[SyndicationDeadlineCron] Found ${expiredRooms.length} expired room(s) to auto-cancel.`);

  let cancelledCount = 0;

  for (const room of expiredRooms) {
    try {
      // Auto-cancel the room
      await db
        .update(dealSyndications)
        .set({
          status: "cancelled",
          closedAt: now,
        })
        .where(eq(dealSyndications.id, room.id));

      // Log activity for the auto-cancel
      await db.insert(syndicationActivity).values({
        syndicationId: room.id,
        tenantId: room.tenantId,
        participantId: null,
        userId: null,
        activityType: "room_cancelled",
        description: `Room auto-cancelled: closing deadline of ${new Date(room.closingDeadline!).toLocaleDateString()} passed without full commitment.`,
        metadata: {
          autoCancelled: true,
          closingDeadline: room.closingDeadline,
          cancelledAt: now.toISOString(),
        },
      });

      cancelledCount++;
      console.log(`[SyndicationDeadlineCron] Auto-cancelled room #${room.id} "${room.roomName}" (tenant ${room.tenantId}).`);
    } catch (err) {
      console.error(`[SyndicationDeadlineCron] Failed to auto-cancel room #${room.id}:`, err);
    }
  }

  if (cancelledCount > 0) {
    try {
      await notifyOwner({
        title: `[Syndication] ${cancelledCount} room(s) auto-cancelled`,
        content: `${cancelledCount} syndication room(s) were automatically cancelled because their closing deadline passed without reaching full commitment.\n\nRooms:\n${expiredRooms
          .slice(0, 10)
          .map((r) => `• Room #${r.id}: "${r.roomName}" (tenant ${r.tenantId})`)
          .join("\n")}`,
      });
    } catch (notifyErr) {
      console.error("[SyndicationDeadlineCron] Failed to notify owner:", notifyErr);
    }
  }
}

// ─── Cron schedule (daily at 03:00) ──────────────────────────────────────────
export function startSyndicationDeadlineCron(): void {
  cron.schedule("0 3 * * *", async () => {
    console.log("[SyndicationDeadlineCron] Running scheduled deadline check…");
    await runSyndicationDeadlineCron();
  });
  console.log("[SyndicationDeadlineCron] Scheduled — runs daily at 03:00.");
}
