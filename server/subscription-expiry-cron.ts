/**
 * Subscription Expiry Alert Cron
 * Runs daily at 08:00 AM server time.
 * Three-tier escalating alerts:
 *   - 30 days: Early warning — "Renewal Reminder"
 *   - 14 days: Moderate urgency — "Action Required"
 *   - 1 day:   Critical — "Subscription Expiring Tomorrow"
 */
import cron from "node-cron";
import { eq, and, sql, gte, lte } from "drizzle-orm";
import { getDb } from "./db";
import { tenantSubscriptions, tenants, subscriptionPlans } from "../../drizzle/schema";
import { notifyOwner } from "./_core/notification";

interface ExpiryTier {
  days: number;
  label: string;
  emoji: string;
  urgency: "low" | "medium" | "high";
}

const TIERS: ExpiryTier[] = [
  { days: 30, label: "30-Day Renewal Reminder",        emoji: "📅", urgency: "low"    },
  { days: 14, label: "14-Day Action Required",          emoji: "⚠️",  urgency: "medium" },
  { days: 1,  label: "Subscription Expiring Tomorrow",  emoji: "🚨", urgency: "high"   },
];

/**
 * Check for subscriptions expiring within a specific window (daysFrom..daysTo).
 * Returns the list of matching subscriptions.
 */
async function getSubscriptionsExpiringInWindow(
  db: Awaited<ReturnType<typeof getDb>>,
  daysFrom: number,
  daysTo: number
) {
  if (!db) return [];
  const now = new Date();
  const from = new Date(now.getTime() + daysFrom * 24 * 60 * 60 * 1000);
  const to   = new Date(now.getTime() + daysTo   * 24 * 60 * 60 * 1000);

  return db
    .select({
      id:         tenantSubscriptions.id,
      tenantId:   tenantSubscriptions.tenantId,
      tenantName: tenants.name,
      planName:   subscriptionPlans.name,
      endDate:    tenantSubscriptions.currentPeriodEnd,
      status:     tenantSubscriptions.status,
    })
    .from(tenantSubscriptions)
    .leftJoin(tenants,            eq(tenants.id,            tenantSubscriptions.tenantId))
    .leftJoin(subscriptionPlans,  eq(subscriptionPlans.id,  tenantSubscriptions.planId))
    .where(
      and(
        eq(tenantSubscriptions.status, "active"),
        gte(tenantSubscriptions.currentPeriodEnd, from),
        lte(tenantSubscriptions.currentPeriodEnd, to)
      )
    );
}

/**
 * Run all three expiry tiers and send escalating notifications.
 * Returns the total count of subscriptions flagged across all tiers.
 */
export async function checkExpiringSubscriptions(): Promise<{ checked: boolean; expiringCount: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[SubscriptionExpiryCron] Database unavailable, skipping run.");
    return { checked: false, expiringCount: 0 };
  }

  let totalFlagged = 0;

  for (const tier of TIERS) {
    // Window: [days-0.5 .. days+0.5] so each subscription is caught exactly once per tier
    const windowHours = tier.days === 1 ? 0.5 : 0.5;
    const daysFrom = tier.days - windowHours / 24;
    const daysTo   = tier.days + windowHours / 24;

    // For 30-day tier: window is [29.5 .. 30.5]
    // For 14-day tier: window is [13.5 .. 14.5]
    // For  1-day tier: window is [ 0.5 ..  1.5]
    const subscriptions = await getSubscriptionsExpiringInWindow(db, daysFrom, daysTo);

    if (subscriptions.length === 0) {
      console.log(`[SubscriptionExpiryCron] ${tier.label}: No subscriptions in window.`);
      continue;
    }

    totalFlagged += subscriptions.length;

    const lines = subscriptions
      .map((s) => {
        const expDate = s.endDate
          ? new Date(s.endDate).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
          : "unknown";
        return `• ${s.tenantName ?? "Unknown Tenant"} — ${s.planName ?? "Unknown Plan"} plan expires ${expDate}`;
      })
      .join("\n");

    const urgencyPrefix =
      tier.urgency === "high"   ? "CRITICAL: "  :
      tier.urgency === "medium" ? "ACTION REQUIRED: " :
                                  "";

    const title = `${tier.emoji} ${urgencyPrefix}${subscriptions.length} Subscription(s) — ${tier.label}`;

    const actionNote =
      tier.urgency === "high"
        ? "\n\n🚨 These tenants will lose platform access TOMORROW unless renewed immediately."
        : tier.urgency === "medium"
        ? "\n\n⚠️ Please contact these tenants within the next few days to arrange renewal."
        : "\n\n📅 Early reminder — you have 30 days to coordinate renewal with these tenants.";

    const content =
      `The following tenant subscriptions require attention:\n\n${lines}${actionNote}\n\n` +
      `Log in to the Super Admin portal → Subscriptions to manage renewals.`;

    await notifyOwner({ title, content });

    console.log(
      `[SubscriptionExpiryCron] ${tier.label}: Alert sent for ${subscriptions.length} subscription(s).`
    );
  }

  if (totalFlagged === 0) {
    console.log("[SubscriptionExpiryCron] All clear — no subscriptions expiring in any alert window.");
  }

  return { checked: true, expiringCount: totalFlagged };
}

/**
 * Starts the subscription expiry cron job.
 * Runs daily at 08:00 AM server time.
 */
export function startSubscriptionExpiryCron(): void {
  // "0 0 8 * * *" = every day at 08:00:00
  cron.schedule("0 0 8 * * *", async () => {
    console.log(`[SubscriptionExpiryCron] Starting scheduled run at ${new Date().toISOString()}`);
    try {
      await checkExpiringSubscriptions();
    } catch (err: any) {
      console.error("[SubscriptionExpiryCron] Unhandled error during scheduled run:", err?.message);
    }
  });
  console.log("[SubscriptionExpiryCron] Scheduled — runs daily at 08:00 AM (3-tier: 30d / 14d / 1d alerts).");
}
