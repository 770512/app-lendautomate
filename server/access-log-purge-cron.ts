/**
 * access-log-purge-cron.ts
 *
 * Daily job that removes borrower access log entries older than the configured
 * retention period (default: 90 days) for every tenant in the database.
 *
 * Runs every day at 03:00 AM server time.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { borrowerAccessLog, tenants } from "../../drizzle/schema";
import { lt, sql } from "drizzle-orm";

const RETENTION_DAYS = 90;

/**
 * Purge access log entries older than retentionDays across all tenants.
 * Returns the total number of rows deleted.
 */
export async function purgeOldAccessLogEntries(
  retentionDays: number = RETENTION_DAYS
): Promise<{ purged: number; cutoff: string }> {
  const db = await getDb();
  if (!db) {
    console.warn("[AccessLogPurgeCron] Database unavailable, skipping run.");
    return { purged: 0, cutoff: "" };
  }

  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const cutoffMs = cutoff.getTime();

  const result = await db
    .delete(borrowerAccessLog)
    .where(lt(borrowerAccessLog.loggedInAt, cutoffMs));

  const purged = (result as unknown as { rowsAffected?: number }).rowsAffected ?? 0;

  if (purged > 0) {
    console.log(
      `[AccessLogPurgeCron] Purged ${purged} access log entries older than ${cutoff.toISOString()} (retention: ${retentionDays} days).`
    );
  } else {
    console.log(
      `[AccessLogPurgeCron] No access log entries older than ${cutoff.toISOString()} found.`
    );
  }

  return { purged, cutoff: cutoff.toISOString() };
}

/**
 * Start the access log purge cron.
 * Runs every day at 03:00 AM server time.
 */
export function startAccessLogPurgeCron(): void {
  // "0 0 3 * * *" = every day at 03:00:00
  cron.schedule("0 0 3 * * *", async () => {
    console.log(
      `[AccessLogPurgeCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await purgeOldAccessLogEntries(RETENTION_DAYS);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[AccessLogPurgeCron] Unhandled error:", message);
    }
  });
  console.log(
    `[AccessLogPurgeCron] Scheduled — runs daily at 03:00 AM to purge access logs older than ${RETENTION_DAYS} days.`
  );
}
