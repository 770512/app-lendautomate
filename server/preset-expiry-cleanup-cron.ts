/**
 * preset-expiry-cleanup-cron.ts
 *
 * Nightly job (02:00 AM) that:
 *  1. Auto-renews shared presets expiring within 1 day if they meet the tenant's
 *     presetAutoRenewThreshold (uses in the past 30 days >= threshold > 0).
 *     → Sends the preset owner an in-app notification + email summarising renewed presets.
 *  2. Marks all remaining expired shared presets as isShared = false so stale
 *     presets no longer appear in the "Shared by Team" section.
 *
 * Auto-renewal extends expiresAt by 30 days from the current expiry date.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { filterPresets, filterPresetUses, tenantSettings, users } from "../../drizzle/schema";
import { and, eq, lt, lte, isNotNull, gte, count, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";

// ─── Auto-renewal logic ──────────────────────────────────────────────────────

interface RenewedPreset {
  id: number;
  name: string;
  newExpiry: Date;
  useCount: number;
  ownerEmail: string | null;
  ownerName: string | null;
  ownerId: number;
}

/**
 * For each tenant with presetAutoRenewThreshold > 0, find shared presets that:
 *   - expire within the next 24 hours
 *   - have been used >= threshold times in the past 30 days
 * Extends their expiresAt by 30 days and notifies each owner.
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
      .select({
        id: filterPresets.id,
        name: filterPresets.name,
        expiresAt: filterPresets.expiresAt,
        userId: filterPresets.userId,
      })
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

    // Collect renewed presets grouped by owner for batched notifications
    const renewedByOwner = new Map<number, RenewedPreset[]>();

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

      // Fetch owner info for notification
      const [owner] = await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(eq(users.id, preset.userId))
        .limit(1);

      const renewedEntry: RenewedPreset = {
        id: preset.id,
        name: preset.name,
        newExpiry,
        useCount,
        ownerEmail: owner?.email ?? null,
        ownerName: owner?.name ?? null,
        ownerId: preset.userId,
      };

      const existing = renewedByOwner.get(preset.userId) ?? [];
      existing.push(renewedEntry);
      renewedByOwner.set(preset.userId, existing);

      console.log(
        `[PresetExpiryCron] Auto-renewed preset #${preset.id} "${preset.name}" (${useCount} uses in 30d, threshold=${threshold}) → new expiry ${newExpiry.toISOString()}`
      );
    }

    // Send batched notifications per owner
    for (const [, presetList] of renewedByOwner) {
      await notifyAutoRenewal(presetList);
    }
  }

  return { renewed: totalRenewed };
}

/**
 * Send an in-app notification and email to the preset owner summarising auto-renewed presets.
 */
async function notifyAutoRenewal(presets: RenewedPreset[]): Promise<void> {
  if (presets.length === 0) return;

  const owner = presets[0];
  const count = presets.length;
  const title = `${count} filter preset${count !== 1 ? "s" : ""} auto-renewed`;

  // Build a summary list for the notification body
  const presetLines = presets
    .map(
      (p) =>
        `• "${p.name}" — renewed until ${p.newExpiry.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })} (used ${p.useCount}× in last 30 days)`
    )
    .join("\n");

  const content = `Your shared filter presets were automatically renewed because they met the usage threshold:\n\n${presetLines}\n\nTo adjust the auto-renewal policy, visit Tenant Settings → Filter Preset Auto-Renewal.`;

  // In-app notification (owner-facing)
  try {
    await notifyOwner({ title, content });
  } catch (err) {
    console.warn("[PresetExpiryCron] notifyOwner failed:", err);
  }

  // Email notification
  if (owner.ownerEmail) {
    try {
      const presetRows = presets
        .map(
          (p) =>
            `<tr>
              <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${p.name}</td>
              <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;text-align:center;">${p.useCount}</td>
              <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">${p.newExpiry.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
            </tr>`
        )
        .join("");

      await sendEmail({
        to: owner.ownerEmail,
        subject: `[LendAutomate] ${title}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <h2 style="font-size:18px;margin-bottom:4px;">Filter Preset Auto-Renewal Summary</h2>
            <p style="color:#6b7280;font-size:14px;margin-top:0;">
              Hi ${owner.ownerName ?? "there"}, the following shared presets were automatically renewed
              because they met your tenant's usage threshold.
            </p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
              <thead>
                <tr style="background:#f9fafb;">
                  <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #e5e7eb;">Preset Name</th>
                  <th style="padding:8px 12px;text-align:center;border-bottom:2px solid #e5e7eb;">Uses (30d)</th>
                  <th style="padding:8px 12px;text-align:right;border-bottom:2px solid #e5e7eb;">New Expiry</th>
                </tr>
              </thead>
              <tbody>${presetRows}</tbody>
            </table>
            <p style="font-size:13px;color:#6b7280;">
              To adjust the auto-renewal threshold, visit
              <strong>Tenant Settings → Filter Preset Auto-Renewal</strong>.
            </p>
          </div>
        `,
      });
    } catch (err) {
      console.warn("[PresetExpiryCron] sendEmail failed for auto-renewal notification:", err);
    }
  }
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
 * Order: auto-renew qualifying presets first (with owner notifications), then unshare remaining expired ones.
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
    "[PresetExpiryCron] Scheduled — runs daily at 02:00 AM (auto-renew with notifications, then cleanup)."
  );
}
