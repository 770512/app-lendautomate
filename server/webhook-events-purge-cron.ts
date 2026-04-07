/**
 * webhook-events-purge-cron.ts
 *
 * Daily job that removes webhook_events rows older than 90 days so the table
 * does not grow unbounded in production.
 *
 * Runs every day at 03:30 AM server time (30 min after the access-log purge).
 */
import cron from "node-cron";
import { getDb } from "./db";
import { webhookEvents } from "../../drizzle/schema";
import { sql } from "drizzle-orm";

const RETENTION_DAYS = 90;

/**
 * Purge webhook_events rows older than retentionDays.
 * Returns the total number of rows deleted.
 */
export async function purgeOldWebhookEvents(
  retentionDays: number = RETENTION_DAYS
): Promise<{ purged: number; cutoff: string }> {
  const db = await getDb();
  if (!db) {
    console.warn("[WebhookEventsPurgeCron] Database unavailable, skipping run.");
    return { purged: 0, cutoff: "" };
  }

  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

  const result = await db
    .delete(webhookEvents)
    .where(sql`${webhookEvents.receivedAt} < ${cutoff}`);

  const purged = (result as unknown as { rowsAffected?: number }).rowsAffected ?? 0;

  if (purged > 0) {
    console.log(
      `[WebhookEventsPurgeCron] Purged ${purged} webhook events older than ${cutoff.toISOString()} (retention: ${retentionDays} days).`
    );
  } else {
    console.log(
      `[WebhookEventsPurgeCron] No webhook events older than ${cutoff.toISOString()} found.`
    );
  }

  return { purged, cutoff: cutoff.toISOString() };
}

/**
 * Start the webhook events purge cron.
 * Runs every day at 03:30 AM server time.
 */
export function startWebhookEventsPurgeCron(): void {
  // "0 30 3 * * *" = every day at 03:30:00
  cron.schedule("0 30 3 * * *", async () => {
    console.log(
      `[WebhookEventsPurgeCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await purgeOldWebhookEvents(RETENTION_DAYS);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[WebhookEventsPurgeCron] Unhandled error:", message);
    }
  });

  console.log(
    `[WebhookEventsPurgeCron] Scheduled — runs daily at 03:30 AM to purge webhook events older than ${RETENTION_DAYS} days.`
  );
}
