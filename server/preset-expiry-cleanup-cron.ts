/**
 * preset-expiry-cleanup-cron.ts
 *
 * Nightly job that marks expired shared filter presets as isShared = false
 * so stale presets no longer appear in the "Shared by Team" section.
 *
 * Runs every day at 02:00 AM server time.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { filterPresets } from "../drizzle/schema";
import { and, eq, lt, isNotNull } from "drizzle-orm";

/**
 * Mark all shared presets whose expiresAt is in the past as isShared = false.
 * Returns the number of presets that were unshared.
 */
export async function cleanupExpiredPresets(): Promise<{ unshared: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[PresetExpiryCron] Database unavailable, skipping run.");
    return { unshared: 0 };
  }

  const now = new Date();

  const result = await db
    .update(filterPresets)
    .set({ isShared: false })
    .where(
      and(
        eq(filterPresets.isShared, true),
        isNotNull(filterPresets.expiresAt),
        lt(filterPresets.expiresAt, now)
      )
    );

  const unshared =
    (result as unknown as { rowsAffected?: number }).rowsAffected ?? 0;

  if (unshared > 0) {
    console.log(
      `[PresetExpiryCron] Unshared ${unshared} expired preset(s) at ${now.toISOString()}.`
    );
  } else {
    console.log(
      `[PresetExpiryCron] No expired shared presets found at ${now.toISOString()}.`
    );
  }

  return { unshared };
}

/**
 * Start the preset expiry cleanup cron.
 * Runs every day at 02:00 AM server time.
 */
export function startPresetExpiryCron(): void {
  // "0 0 2 * * *" = every day at 02:00:00
  cron.schedule("0 0 2 * * *", async () => {
    console.log(
      `[PresetExpiryCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await cleanupExpiredPresets();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[PresetExpiryCron] Unhandled error:", message);
    }
  });
  console.log(
    "[PresetExpiryCron] Scheduled — runs daily at 02:00 AM to unshare expired presets."
  );
}
