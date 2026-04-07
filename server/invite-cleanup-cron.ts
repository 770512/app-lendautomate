/**
 * invite-cleanup-cron.ts
 *
 * Nightly job that marks pending users whose invite token has expired as
 * "inactive" so the Users table doesn't accumulate stale rows.
 *
 * A user is eligible for cleanup if ALL of the following are true:
 *   - status = 'pending'  (never accepted the invite)
 *   - inviteTokenExpiresAt < NOW  (token has expired)
 *   - passwordHash IS NULL  (never set a password)
 *
 * Runs daily at 02:00 AM server time.
 */

import cron from "node-cron";
import { getDb } from "./db";
import { users } from "../../drizzle/schema";
import { and, eq, lt, isNull } from "drizzle-orm";

/**
 * Expire stale pending invites.
 * Returns the number of users deactivated.
 */
export async function expireStaleInvites(): Promise<{ expired: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[InviteCleanupCron] Database unavailable, skipping run.");
    return { expired: 0 };
  }

  const now = new Date();

  const result = await db
    .update(users)
    .set({ status: "inactive" })
    .where(
      and(
        eq(users.status, "pending"),
        lt(users.inviteTokenExpiresAt, now),
        isNull(users.passwordHash)
      )
    );

  const expired = (result as unknown as { affectedRows?: number }[])[0]
    ? ((result as unknown as { affectedRows?: number }[])[0].affectedRows ?? 0)
    : 0;

  if (expired > 0) {
    console.log(
      `[InviteCleanupCron] Deactivated ${expired} expired pending invite(s).`
    );
  } else {
    console.log("[InviteCleanupCron] No expired pending invites found.");
  }

  return { expired };
}

/**
 * Start the invite cleanup cron.
 * Runs every day at 02:00 AM server time.
 */
export function startInviteCleanupCron(): void {
  // "0 0 2 * * *" = every day at 02:00:00
  cron.schedule("0 0 2 * * *", async () => {
    console.log(
      `[InviteCleanupCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await expireStaleInvites();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[InviteCleanupCron] Unhandled error:", message);
    }
  });

  console.log(
    "[InviteCleanupCron] Scheduled — runs daily at 02:00 AM to expire stale pending invites."
  );
}
