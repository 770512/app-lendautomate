/**
 * Subscription Expiry Alert Cron
 * Runs daily at 08:00 AM server time.
 * Checks for tenant subscriptions expiring within 7 days and sends an owner notification.
 */
import cron from "node-cron";
import { eq, and, sql } from "drizzle-orm";
import { getDb } from "./db";
import { tenantSubscriptions, tenants, subscriptionPlans } from "../drizzle/schema";
import { notifyOwner } from "./_core/notification";

export async function checkExpiringSubscriptions(): Promise<{ checked: boolean; expiringCount: number }> {
  const db = await getDb();
  if (!db) {
    console.warn("[SubscriptionExpiryCron] Database unavailable, skipping run.");
    return { checked: false, expiringCount: 0 };
  }

  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const expiring = await db
    .select({
      id: tenantSubscriptions.id,
      tenantId: tenantSubscriptions.tenantId,
      tenantName: tenants.name,
      planName: subscriptionPlans.name,
      endDate: tenantSubscriptions.currentPeriodEnd,
      status: tenantSubscriptions.status,
    })
    .from(tenantSubscriptions)
    .leftJoin(tenants, eq(tenants.id, tenantSubscriptions.tenantId))
    .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, tenantSubscriptions.planId))
    .where(
      and(
        eq(tenantSubscriptions.status, "active"),
        sql`${tenantSubscriptions.currentPeriodEnd} <= ${sevenDaysFromNow}`,
        sql`${tenantSubscriptions.currentPeriodEnd} >= ${now}`
      )
    );

  if (expiring.length > 0) {
    const lines = expiring
      .map(
        (s) =>
          `• ${s.tenantName ?? "Unknown Tenant"} — ${s.planName ?? "Unknown Plan"} plan expires ${
            s.endDate ? new Date(s.endDate).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "unknown"
          }`
      )
      .join("\n");

    await notifyOwner({
      title: `⚠️ ${expiring.length} Subscription(s) Expiring Within 7 Days`,
      content: `The following tenant subscriptions are expiring soon and may need renewal:\n\n${lines}\n\nPlease contact these tenants to renew their subscriptions before they lose access.`,
    });

    console.log(
      `[SubscriptionExpiryCron] Alert sent — ${expiring.length} subscription(s) expiring within 7 days.`
    );
  } else {
    console.log("[SubscriptionExpiryCron] No subscriptions expiring within 7 days.");
  }

  return { checked: true, expiringCount: expiring.length };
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
  console.log("[SubscriptionExpiryCron] Scheduled — runs daily at 08:00 AM.");
}
