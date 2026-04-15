/**
 * fee-collection-alert-cron.ts
 *
 * Daily job that checks the portfolio-wide fee collection rate for every
 * tenant and fires a notifyOwner alert when the rate drops below the
 * tenant-configured threshold (default: 70%).
 *
 * Runs every day at 08:00 AM server time.
 * Rate-limited to once per 24 hours per tenant (enforced in the procedure).
 */
import cron from "node-cron";
import { getDb } from "./db";
import { tenants, tenantSettings, deals } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

// ── Core logic (exported for unit testing) ────────────────────────────────────

export interface FeeAlertResult {
  tenantId: string;
  alerted: boolean;
  reason: "below_threshold" | "above_threshold" | "alerts_disabled" | "rate_limited" | "no_fees";
  collectionRate: number;
  threshold: number;
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

/**
 * Check and alert a single tenant's fee collection rate.
 * Returns the result without side-effects when dryRun is true.
 */
export async function checkTenantFeeCollectionRate(
  tenantId: string,
  dryRun = false
): Promise<FeeAlertResult> {
  const db = await getDb();
  if (!db) return { tenantId, alerted: false, reason: "no_fees", collectionRate: 0, threshold: 70 };

  // Load tenant settings
  const settingsRows = await db
    .select({ settings: tenantSettings.settings })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, Number(tenantId)))
    .limit(1);

  const settings = (settingsRows[0]?.settings ?? {}) as Record<string, unknown>;
  const threshold =
    typeof settings.feeCollectionAlertThreshold === "number"
      ? settings.feeCollectionAlertThreshold
      : 70;

  if (settings.feeCollectionAlertEnabled === false) {
    return { tenantId, alerted: false, reason: "alerts_disabled", collectionRate: 0, threshold };
  }

  // Compute portfolio collection rate
  const dealRows = await db
    .select({ otherFees: (deals as any).otherFees, dealFeeStatuses: (deals as any).dealFeeStatuses })
    .from(deals)
    .where(eq(deals.tenantId, Number(tenantId)));

  let totalBilled = 0;
  let totalCollected = 0;

  for (const row of dealRows) {
    const fees: Array<{ name: string; amount: number }> = (row as any).otherFees ?? [];
    const statuses: Array<{ feeName: string; status: string }> = (row as any).dealFeeStatuses ?? [];
    for (const fee of fees) {
      const amt = Number(fee.amount) || 0;
      totalBilled += amt;
      if (
        (statuses.find((s) => s.feeName === fee.name)?.status ?? "pending") === "collected"
      ) {
        totalCollected += amt;
      }
    }
  }

  if (totalBilled === 0) {
    return { tenantId, alerted: false, reason: "no_fees", collectionRate: 100, threshold };
  }

  const collectionRate = (totalCollected / totalBilled) * 100;
  const rate = Math.round(collectionRate * 10) / 10;

  if (collectionRate >= threshold) {
    return { tenantId, alerted: false, reason: "above_threshold", collectionRate: rate, threshold };
  }

  // Rate-limit: skip if alerted within last 24 hours
  const lastAt =
    typeof settings.feeCollectionAlertLastAt === "number"
      ? settings.feeCollectionAlertLastAt
      : 0;
  if (Date.now() - lastAt < 24 * 60 * 60 * 1000) {
    return { tenantId, alerted: false, reason: "rate_limited", collectionRate: rate, threshold };
  }

  if (dryRun) {
    return { tenantId, alerted: true, reason: "below_threshold", collectionRate: rate, threshold };
  }

  // Fire owner notification
  await notifyOwner({
    title: `⚠️ Fee Collection Rate Alert: ${Math.round(collectionRate)}% (below ${threshold}% threshold)`,
    content: [
      `Portfolio fee collection rate has dropped to **${rate}%**, below the configured threshold of **${threshold}%**.`,
      "",
      `- Total billed: ${fmt(totalBilled)}`,
      `- Total collected: ${fmt(totalCollected)}`,
      `- Outstanding: ${fmt(totalBilled - totalCollected)}`,
      "",
      `Review the [Fee Analytics](/fee-analytics) page for deal-level details.`,
    ].join("\n"),
  });

  // Persist last-alerted timestamp
  const updatedSettings = {
    ...settings,
    feeCollectionAlertLastAt: Date.now(),
    feeCollectionAlertLastRate: rate,
  };
  if (settingsRows[0]) {
    await db
      .update(tenantSettings)
      .set({ settings: updatedSettings })
      .where(eq(tenantSettings.tenantId, Number(tenantId)));
  } else {
    await db.insert(tenantSettings).values({ tenantId, settings: updatedSettings } as any);
  }

  return { tenantId, alerted: true, reason: "below_threshold", collectionRate: rate, threshold };
}

/**
 * Run the fee collection rate check across all active tenants.
 */
export async function runFeeCollectionAlertForAllTenants(): Promise<FeeAlertResult[]> {
  const db = await getDb();
  if (!db) {
    console.warn("[FeeCollectionAlertCron] Database unavailable, skipping run.");
    return [];
  }

  const allTenants = await db
    .select({ id: tenants.id, name: tenants.name })
    .from(tenants);

  const results: FeeAlertResult[] = [];

  for (const tenant of allTenants) {
    try {
      const result = await checkTenantFeeCollectionRate(tenant.id);
      results.push(result);
      if (result.alerted) {
        console.log(
          `[FeeCollectionAlertCron] Alert fired for tenant ${tenant.name} (${tenant.id}): ` +
            `collection rate ${result.collectionRate}% < threshold ${result.threshold}%`
        );
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        `[FeeCollectionAlertCron] Error checking tenant ${tenant.id}: ${message}`
      );
    }
  }

  const alerted = results.filter((r) => r.alerted).length;
  const skipped = results.filter((r) => !r.alerted).length;
  console.log(
    `[FeeCollectionAlertCron] Completed: ${alerted} alert(s) fired, ${skipped} tenant(s) skipped.`
  );

  return results;
}

// ── Cron registration ─────────────────────────────────────────────────────────

/**
 * Start the fee collection rate alert cron.
 * Runs every day at 08:00 AM server time.
 */
export function startFeeCollectionAlertCron(): void {
  // "0 0 8 * * *" = every day at 08:00:00
  cron.schedule("0 0 8 * * *", async () => {
    console.log(
      `[FeeCollectionAlertCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await runFeeCollectionAlertForAllTenants();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[FeeCollectionAlertCron] Unhandled error:", message);
    }
  });
  console.log(
    "[FeeCollectionAlertCron] Scheduled — runs daily at 08:00 AM to check portfolio fee collection rates."
  );
}
