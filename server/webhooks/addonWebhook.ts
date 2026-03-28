/**
 * addonWebhook.ts — Stripe webhook handler for platform add-on subscriptions.
 *
 * Events handled:
 *  - checkout.session.completed  → activate add-on, create tenantAddonSubscriptions row
 *  - customer.subscription.deleted → deactivate add-on, update row status
 *
 * This handler uses the PLATFORM-LEVEL Stripe key (STRIPE_SECRET_KEY), not
 * per-tenant keys, because add-on subscriptions are managed by the platform.
 *
 * Registration: called from server/webhooks.ts BEFORE the ACH webhook handler
 * so that add-on sessions are intercepted first.
 */
import type { Request, Response } from "express";
import Stripe from "stripe";
import { getDb } from "../db";
import { tenantProducts, tenantAddonSubscriptions } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { notifyOwner } from "../_core/notification";
import { sendEmail } from "../_core/email";
import { ADDON_LABELS, type AddonKey } from "../services/addonBilling";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/**
 * Returns true if the event was handled by this handler (so the caller can
 * skip further processing), false if the event should be passed to other handlers.
 */
export async function handleAddonWebhookEvent(
  event: Stripe.Event,
  res: Response,
): Promise<boolean> {
  // ── checkout.session.completed ────────────────────────────────────────────
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const addon = session.metadata?.addon as AddonKey | undefined;
    const tenantIdStr = session.metadata?.tenantId;
    const adminEmail = session.metadata?.adminEmail ?? "";
    const adminName = session.metadata?.adminName ?? "Tenant Admin";

    // Only handle add-on checkout sessions (identified by addon metadata)
    if (!addon || !tenantIdStr) return false;

    const tenantId = parseInt(tenantIdStr, 10);
    if (isNaN(tenantId)) return false;

    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Database unavailable" });
      return true;
    }

    const subscriptionId = typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id ?? "";
    const customerId = typeof session.customer === "string"
      ? session.customer
      : session.customer?.id ?? "";

    // Upsert tenantAddonSubscriptions row
    const [existing] = await db.select({ id: tenantAddonSubscriptions.id })
      .from(tenantAddonSubscriptions)
      .where(and(
        eq(tenantAddonSubscriptions.tenantId, tenantId),
        eq(tenantAddonSubscriptions.addon, addon),
      )).limit(1);

    if (existing) {
      await db.update(tenantAddonSubscriptions)
        .set({
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
          stripeSessionId: session.id,
          status: "active",
          cancelAtPeriodEnd: false,
          cancelAt: undefined,
          activatedAt: new Date(),
          cancelledAt: undefined,
          updatedAt: new Date(),
        })
        .where(eq(tenantAddonSubscriptions.id, existing.id));
    } else {
      await db.insert(tenantAddonSubscriptions).values({
        tenantId,
        addon,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        stripeSessionId: session.id,
        status: "active",
        cancelAtPeriodEnd: false,
        activatedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Activate the module flag in tenantProducts
    await db.update(tenantProducts)
      .set({ [addon]: true, updatedAt: new Date() })
      .where(eq(tenantProducts.tenantId, tenantId));

    const label = ADDON_LABELS[addon];

    // Email the tenant admin
    if (adminEmail) {
      void sendEmail({
        to: adminEmail,
        subject: `Add-on Activated: ${label}`,
        html: `<p>Hi ${adminName},</p>
<p>Your <strong>${label}</strong> add-on has been successfully activated for your Mortgage Automator account.</p>
<p>You can now access all features included in this add-on from your dashboard.</p>
<p>If you have any questions, please contact <a href="mailto:support@mortgageautomator.com">support@mortgageautomator.com</a>.</p>`,
      });
    }

    // Notify platform owner
    void notifyOwner({
      title: `Add-on Activated: ${label}`,
      content: `Tenant ${tenantId} (${adminName}, ${adminEmail}) activated the ${label} add-on via Stripe checkout. Session: ${session.id}`,
    });

    res.status(200).json({ received: true, addon, tenantId, activated: true });
    return true;
  }

  // ── customer.subscription.deleted ─────────────────────────────────────────
  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object as Stripe.Subscription;
    const addon = subscription.metadata?.addon as AddonKey | undefined;
    const tenantIdStr = subscription.metadata?.tenantId;

    if (!addon || !tenantIdStr) return false;

    const tenantId = parseInt(tenantIdStr, 10);
    if (isNaN(tenantId)) return false;

    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Database unavailable" });
      return true;
    }

    // Update subscription record
    await db.update(tenantAddonSubscriptions)
      .set({
        status: "cancelled",
        cancelledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(
        eq(tenantAddonSubscriptions.tenantId, tenantId),
        eq(tenantAddonSubscriptions.addon, addon),
      ));

    // Deactivate the module flag in tenantProducts
    await db.update(tenantProducts)
      .set({ [addon]: false, updatedAt: new Date() })
      .where(eq(tenantProducts.tenantId, tenantId));

    const label = ADDON_LABELS[addon];

    void notifyOwner({
      title: `Add-on Cancelled: ${label}`,
      content: `Tenant ${tenantId}'s ${label} add-on subscription was cancelled via Stripe. Subscription: ${subscription.id}`,
    });

    res.status(200).json({ received: true, addon, tenantId, deactivated: true });
    return true;
  }

  return false;
}
