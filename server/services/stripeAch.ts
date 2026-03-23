/**
 * Stripe ACH Service
 *
 * Wraps the Stripe Node SDK for ACH/bank-account payment operations.
 * All functions are pure async — no DB writes happen here.
 * DB writes happen in the calling tRPC procedure or cron for testability.
 *
 * Security:
 *  - stripeSecretKey is fetched from tenantSettings (never from env directly)
 *  - Webhook signatures are verified with Stripe's constructEvent()
 *  - No PII is logged
 */

import Stripe from "stripe";

// ─── Stripe Client Factory ────────────────────────────────────────────────────

/**
 * Build a Stripe client for a specific tenant's secret key.
 * Returns null if the tenant has not configured Stripe yet.
 */
export function getStripeClient(secretKey: string | null | undefined): Stripe | null {
  if (!secretKey) return null;
  return new Stripe(secretKey, { apiVersion: "2024-06-20", typescript: true });
}

// ─── Customer Management ──────────────────────────────────────────────────────

export interface CreateCustomerParams {
  email: string;
  name: string;
  metadata?: Record<string, string>;
}

export async function createStripeCustomer(
  stripe: Stripe,
  params: CreateCustomerParams
): Promise<string> {
  const customer = await stripe.customers.create({
    email: params.email,
    name: params.name,
    metadata: params.metadata ?? {},
  });
  return customer.id;
}

// ─── Payment Method / Mandate Setup ──────────────────────────────────────────

export interface SetupIntentResult {
  setupIntentId: string;
  clientSecret: string;
  status: string;
}

/**
 * Create a SetupIntent for collecting bank account details via Stripe Financial Connections.
 * The client secret is returned to the frontend to complete the flow.
 */
export async function createAchSetupIntent(
  stripe: Stripe,
  customerId: string,
  metadata?: Record<string, string>
): Promise<SetupIntentResult> {
  const intent = await stripe.setupIntents.create({
    customer: customerId,
    payment_method_types: ["us_bank_account"],
    payment_method_options: {
      us_bank_account: {
        financial_connections: {
          permissions: ["payment_method"],
        },
      },
    },
    metadata: metadata ?? {},
  });
  return {
    setupIntentId: intent.id,
    clientSecret: intent.client_secret!,
    status: intent.status,
  };
}

// ─── Payment Initiation ───────────────────────────────────────────────────────

export interface InitiateAchPaymentParams {
  customerId: string;
  paymentMethodId: string;
  amountCents: number; // Stripe uses cents
  currency: "usd" | "cad";
  description: string;
  metadata?: Record<string, string>;
  idempotencyKey: string; // required — prevents duplicate charges
}

export interface AchPaymentResult {
  paymentIntentId: string;
  status: string;
  amountCents: number;
}

/**
 * Initiate an ACH debit payment.
 * Uses confirm:true so the payment is submitted immediately.
 */
export async function initiateAchPayment(
  stripe: Stripe,
  params: InitiateAchPaymentParams
): Promise<AchPaymentResult> {
  const intent = await stripe.paymentIntents.create(
    {
      amount: params.amountCents,
      currency: params.currency,
      customer: params.customerId,
      payment_method: params.paymentMethodId,
      payment_method_types: ["us_bank_account"],
      confirm: true,
      description: params.description,
      metadata: params.metadata ?? {},
    },
    { idempotencyKey: params.idempotencyKey }
  );
  return {
    paymentIntentId: intent.id,
    status: intent.status,
    amountCents: intent.amount,
  };
}

// ─── Webhook Verification ─────────────────────────────────────────────────────

/**
 * Verify a Stripe webhook signature and return the parsed event.
 * Throws if the signature is invalid.
 */
export function verifyStripeWebhook(
  stripe: Stripe,
  rawBody: Buffer,
  signature: string,
  webhookSecret: string
): Stripe.Event {
  return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
}

// ─── Refund ───────────────────────────────────────────────────────────────────

export async function refundAchPayment(
  stripe: Stripe,
  paymentIntentId: string,
  amountCents?: number // partial refund if specified
): Promise<{ refundId: string; status: string }> {
  const refund = await stripe.refunds.create({
    payment_intent: paymentIntentId,
    ...(amountCents ? { amount: amountCents } : {}),
  });
  return { refundId: refund.id, status: refund.status };
}
