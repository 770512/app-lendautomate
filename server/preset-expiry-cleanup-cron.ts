/**
 * preset-expiry-cleanup-cron.ts
 *
 * Nightly job (02:00 AM) that:
 *  1. Auto-renews shared presets expiring within 1 day if they meet the tenant's
 *     presetAutoRenewThreshold (uses in the past 30 days >= threshold > 0).
 *  2. Marks all remaining expired shared presets as isShared = false so stale
 *     presets no longer appear in the "Shared by Team" section.
 *
 * Auto-renewal extends expiresAt by 30 days from the current expiry date.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { filterPresets, filterPresetUses, tenantSettings } from "../drizzle/schema";
import { and, eq, lt, lte, isNotNull, gte, count, sql } from "drizzle-orm";

// ─── Auto-renewal logic ──────────────────────────────────────────────────────

/**
 * For each tenant with presetAutoRenewThreshold > 0, find shared presets that:
 *   - expire within the next 24 hours
 *   - have been used >= threshold times in the past 30 days
 * and extend their expiresAt by 30 days.
 *
 * Returns the number of presets auto-renewed.
 */
export async function autoRenewExpiringPresets(): Promise<{ renewed: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[PresetExpiryCron] Database unavailable, skipping auto-renewal.");
    return { renewed: 0 };
  }

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Fetch all tenants that have auto-renewal enabled (threshold > 0)
  const tenantsWithPolicy = await db
    .select({ tenantId: tenantSettings.tenantId, threshold: tenantSettings.presetAutoRenewThreshold })
    .from(tenantSettings)
    .where(sql`${tenantSettings.presetAutoRenewThreshold} > 0`);

  if (tenantsWithPolicy.length === 0) return { renewed: 0 };

  let totalRenewed = 0;

  for (const { tenantId, threshold } of tenantsWithPolicy) {
    // Find shared presets for this tenant expiring within 24 hours
    const expiringPresets = await db
      .select({ id: filterPresets.id, expiresAt: filterPresets.expiresAt })
      .from(filterPresets)
      .where(
        and(
          eq(filterPresets.tenantId, tenantId),
          eq(filterPresets.isShared, true),
          isNotNull(filterPresets.expiresAt),
          gte(filterPresets.expiresAt, now),
          lte(filterPresets.expiresAt, in24h)
        )
      );

    if (expiringPresets.length === 0) continue;

    for (const preset of expiringPresets) {
      // Count uses in the past 30 days
      const [usageRow] = await db
        .select({ useCount: count(filterPresetUses.id) })
        .from(filterPresetUses)
        .where(
          and(
            eq(filterPresetUses.presetId, preset.id),
            gte(filterPresetUses.createdAt, thirtyDaysAgo)
          )
        );

      const useCount = Number(usageRow?.useCount ?? 0);
      if (useCount < threshold) continue;

      // Extend expiresAt by 30 days from current expiry
      const currentExpiry = new Date(preset.expiresAt!);
      const newExpiry = new Date(currentExpiry.getTime() + 30 * 24 * 60 * 60 * 1000);

      await db
        .update(filterPresets)
        .set({ expiresAt: newExpiry })
        .where(eq(filterPresets.id, preset.id));

      totalRenewed++;
      console.log(
        `[PresetExpiryCron] Auto-renewed preset #${preset.id} (${useCount} uses in 30d, threshold=${threshold}) → new expiry ${newExpiry.toISOString()}`
      );
    }
  }

  return { renewed: totalRenewed };
}

// ─── Cleanup logic ───────────────────────────────────────────────────────────

/**
 * Mark all shared presets whose expiresAt is in the past as isShared = false.
 * Returns the number of presets that were unshared.
 */
export async function cleanupExpiredPresets(): Promise<{ unshared: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[PresetExpiryCron] Database unavailable, skipping cleanup.");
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

// ─── Cron entry point ────────────────────────────────────────────────────────

/**
 * Start the preset expiry cron.
 * Runs every day at 02:00 AM server time.
 * Order: auto-renew qualifying presets first, then unshare remaining expired ones.
 */
export function startPresetExpiryCron(): void {
  // "0 0 2 * * *" = every day at 02:00:00
  cron.schedule("0 0 2 * * *", async () => {
    const ts = new Date().toISOString();
    console.log(`[PresetExpiryCron] Starting scheduled run at ${ts}`);
    try {
      const { renewed } = await autoRenewExpiringPresets();
      const { unshared } = await cleanupExpiredPresets();
      console.log(
        `[PresetExpiryCron] Run complete — auto-renewed: ${renewed}, unshared: ${unshared}`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[PresetExpiryCron] Unhandled error:", message);
    }
  });
  console.log(
    "[PresetExpiryCron] Scheduled — runs daily at 02:00 AM (auto-renew then cleanup)."
  );
}
