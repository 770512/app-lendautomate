/**
 * addonBilling.ts — Stripe billing helpers for tenant add-on subscriptions.
 *
 * Each purchasable add-on has a corresponding Stripe Price ID (monthly recurring).
 * The platform uses its own STRIPE_SECRET_KEY (not per-tenant keys) to manage
 * add-on subscriptions on behalf of tenants.
 *
 * Flow:
 *  1. purchaseAddon  → create Stripe Checkout Session → redirect tenant admin
 *  2. Stripe webhook checkout.session.completed → activate add-on in tenantProducts
 *  3. cancelAddon    → schedule cancellation at period end via Stripe API
 *  4. Stripe webhook customer.subscription.deleted → deactivate add-on in tenantProducts
 */
import Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { getDb, requireDb } from "../db";
import { tenantSettings } from "../../drizzle/schema";

// ─── Add-on Price IDs ─────────────────────────────────────────────────────────
// Price IDs are stored in the platform tenantSettings row (set via Super Admin → Platform Config → Payment Settings).
// Falls back to env vars, then to placeholder strings.
export const ADDON_PRICE_IDS: Record<AddonKey, string> = {
  aiCredit:       process.env.STRIPE_ADDON_PRICE_AI_CREDIT       ?? "price_addon_ai_credit_monthly",
  smsAutomation:  process.env.STRIPE_ADDON_PRICE_SMS_AUTOMATION   ?? "price_addon_sms_automation_monthly",
  compliancePack: process.env.STRIPE_ADDON_PRICE_COMPLIANCE_PACK  ?? "price_addon_compliance_pack_monthly",
};

/**
 * Fetch the live Stripe Price IDs from the platform tenantSettings row.
 * Super Admin sets these via Platform Config → Payment Settings.
 * Falls back to ADDON_PRICE_IDS (env vars / placeholders) if DB row is not found or columns are empty.
 */
export async function getAddonPriceIds(): Promise<Record<AddonKey, string>> {
  try {
    const db = await requireDb();
    const [row] = await db.select({
      aiCredit: tenantSettings.addonPriceAiCredit,
      smsAutomation: tenantSettings.addonPriceSmsAutomation,
      compliancePack: tenantSettings.addonPriceCompliancePack,
    }).from(tenantSettings).limit(1);
    return {
      aiCredit:       row?.aiCredit       || ADDON_PRICE_IDS.aiCredit,
      smsAutomation:  row?.smsAutomation  || ADDON_PRICE_IDS.smsAutomation,
      compliancePack: row?.compliancePack || ADDON_PRICE_IDS.compliancePack,
    };
  } catch {
    return ADDON_PRICE_IDS;
  }
}

export const ADDON_LABELS: Record<AddonKey, string> = {
  aiCredit:       "AI Credit Intelligence",
  smsAutomation:  "SMS & Campaign Automation",
  compliancePack: "Compliance Pack",
};

export const ADDON_PRICES_DISPLAY: Record<AddonKey, string> = {
  aiCredit:       "$299/mo",
  smsAutomation:  "$149/mo",
  compliancePack: "$399/mo",
};

export type AddonKey = "aiCredit" | "smsAutomation" | "compliancePack";

// ─── Stripe Client ────────────────────────────────────────────────────────────
export function getAddonStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Stripe not configured" });
  return new Stripe(key, { apiVersion: "2025-01-27.acacia" });
}

// ─── Find or Create Stripe Customer for a Tenant ─────────────────────────────
export async function findOrCreateStripeCustomer(
  stripe: Stripe,
  tenantId: number,
  tenantName: string,
  adminEmail: string,
): Promise<string> {
  // Search by metadata.tenantId first
  const existing = await stripe.customers.search({
    query: `metadata["tenantId"]:"${tenantId}"`,
    limit: 1,
  });
  if (existing.data.length > 0) return existing.data[0].id;

  // Create new customer
  const customer = await stripe.customers.create({
    name: tenantName,
    email: adminEmail,
    metadata: { tenantId: String(tenantId) },
  });
  return customer.id;
}

// ─── Create Checkout Session for Add-on ──────────────────────────────────────
export interface CreateAddonCheckoutParams {
  tenantId: number;
  tenantName: string;
  adminEmail: string;
  adminName: string;
  addon: AddonKey;
  successUrl: string;
  cancelUrl: string;
}

export async function createAddonCheckoutSession(params: CreateAddonCheckoutParams): Promise<string> {
  const stripe = getAddonStripe();
  const customerId = await findOrCreateStripeCustomer(
    stripe,
    params.tenantId,
    params.tenantName,
    params.adminEmail,
  );

  // Fetch Price IDs from DB (set by Super Admin in Platform Config → Payment Settings)
  const priceIds = await getAddonPriceIds();
  const priceId = priceIds[params.addon];

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    allow_promotion_codes: true,
    subscription_data: {
      metadata: {
        tenantId: String(params.tenantId),
        addon: params.addon,
      },
    },
    metadata: {
      tenantId: String(params.tenantId),
      addon: params.addon,
      adminEmail: params.adminEmail,
      adminName: params.adminName,
    },
    client_reference_id: String(params.tenantId),
  });

  if (!session.url) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Stripe did not return a checkout URL" });
  return session.url;
}

// ─── Cancel Add-on Subscription at Period End ─────────────────────────────────
export async function cancelAddonAtPeriodEnd(stripeSubscriptionId: string): Promise<{ cancelAt: Date | null }> {
  const stripe = getAddonStripe();
  const sub = await stripe.subscriptions.update(stripeSubscriptionId, {
    cancel_at_period_end: true,
  });
  return {
    cancelAt: sub.cancel_at ? new Date(sub.cancel_at * 1000) : null,
  };
}

// ─── Immediately Cancel Add-on Subscription ──────────────────────────────────
export async function cancelAddonImmediately(stripeSubscriptionId: string): Promise<void> {
  const stripe = getAddonStripe();
  await stripe.subscriptions.cancel(stripeSubscriptionId);
}

// ─── Reactivate Add-on Subscription (undo pending cancellation) ──────────────
export async function reactivateAddonSubscription(stripeSubscriptionId: string): Promise<void> {
  const stripe = getAddonStripe();
  await stripe.subscriptions.update(stripeSubscriptionId, {
    cancel_at_period_end: false,
  });
}

// ─── Create Stripe Customer Portal Session ────────────────────────────────────
export async function createStripePortalSession(params: {
  tenantId: number;
  tenantName: string;
  adminEmail: string;
  returnUrl: string;
}): Promise<string> {
  const stripe = getAddonStripe();
  const customerId = await findOrCreateStripeCustomer(
    stripe,
    params.tenantId,
    params.tenantName,
    params.adminEmail,
  );
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: params.returnUrl,
  });
  return session.url;
}
