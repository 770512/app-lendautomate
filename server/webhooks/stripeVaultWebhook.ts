/**
 * stripeVaultWebhook.ts
 *
 * Handles Stripe payment_intent events for the Payment Vault feature.
 * Called from the main stripeWebhook handler AFTER the ACH payment lookup
 * returns null (meaning this PI belongs to a vault charge, not an ACH payment).
 *
 * Supported events:
 *  - payment_intent.succeeded   → mark vault_charge_log as succeeded
 *  - payment_intent.payment_failed → mark as failed, notify lender
 *  - payment_intent.canceled    → mark as cancelled
 *
 * Idempotency: terminal-status records are skipped silently.
 */
import type { Request, Response } from "express";
import { getDb } from "../db";
import { vaultChargeLog, paymentVault } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { notifyOwner } from "../_core/notification";

const VAULT_TERMINAL = new Set(["succeeded", "failed", "cancelled"]);

interface StripePaymentIntentEvent {
  type: string;
  id: string;
  data: {
    object: {
      id: string;
      amount: number;
      currency: string;
      status: string;
      description?: string | null;
      metadata?: Record<string, string>;
      last_payment_error?: {
        code?: string;
        message?: string;
      } | null;
    };
  };
}

/**
 * Process a Stripe event that may relate to a vault charge.
 * Returns true if the event was handled (vault charge found), false otherwise.
 */
export async function handleVaultChargeEvent(
  event: StripePaymentIntentEvent
): Promise<boolean> {
  const pi = event.data.object;
  const piId = pi.id;

  // Only handle payment_intent events
  if (
    !event.type.startsWith("payment_intent.") ||
    event.type === "payment_intent.created"
  ) {
    return false;
  }

  const db = await getDb();
  if (!db) return false;

  // Look up vault charge log by payment intent ID
  const [chargeRecord] = await db
    .select()
    .from(vaultChargeLog)
    .where(eq(vaultChargeLog.stripePaymentIntentId, piId))
    .limit(1);

  if (!chargeRecord) {
    // Not a vault charge — let the caller handle it
    return false;
  }

  // Idempotency: skip if already terminal
  if (VAULT_TERMINAL.has(chargeRecord.status)) {
    return true; // handled (no-op)
  }

  // Map Stripe event type to our status
  let newStatus: "succeeded" | "failed" | "cancelled" | null = null;
  if (event.type === "payment_intent.succeeded") {
    newStatus = "succeeded";
  } else if (event.type === "payment_intent.payment_failed") {
    newStatus = "failed";
  } else if (event.type === "payment_intent.canceled") {
    newStatus = "cancelled";
  }

  if (!newStatus) return true; // recognised vault event but no status change needed

  const failureCode = pi.last_payment_error?.code ?? null;
  const failureMessage = pi.last_payment_error?.message ?? null;

  // Update charge log
  await db
    .update(vaultChargeLog)
    .set({
      status: newStatus,
      failureCode: failureCode ?? undefined,
      failureMessage: failureMessage ?? undefined,
      webhookReceivedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(vaultChargeLog.id, chargeRecord.id));

  // Notify lender on failure
  if (newStatus === "failed") {
    // Fetch vault record for context
    const [vaultRecord] = await db
      .select({ borrowerName: paymentVault.borrowerName, label: paymentVault.label })
      .from(paymentVault)
      .where(eq(paymentVault.id, chargeRecord.vaultId))
      .limit(1);

    const amountDollars = (chargeRecord.amountCents / 100).toFixed(2);
    const borrowerName = vaultRecord?.borrowerName ?? "Unknown borrower";
    const methodLabel = vaultRecord?.label ?? "payment method";

    await notifyOwner({
      title: `Payment Vault Charge Failed — ${borrowerName}`,
      content: `A charge of $${amountDollars} against ${methodLabel} for ${borrowerName} failed.\nReason: ${failureMessage ?? failureCode ?? "Unknown"}\nPayment Intent: ${piId}${chargeRecord.dealId ? `\nDeal ID: ${chargeRecord.dealId}` : ""}`,
    });
  }

  return true;
}

/**
 * Express handler for the Stripe webhook route.
 * This is the VAULT-SPECIFIC handler; the main stripeWebhook.ts handles ACH.
 * Both are registered on the same route — the main handler falls through to
 * this one when no ACH payment record is found.
 */
export async function handleStripeVaultWebhook(
  req: Request,
  res: Response
): Promise<void> {
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody ?? req.body;

  let event: StripePaymentIntentEvent;
  try {
    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString() : String(rawBody);
    event = JSON.parse(bodyStr);
  } catch {
    res.status(400).json({ error: "Invalid JSON body" });
    return;
  }

  // Handle test events per Stripe integration instructions
  if (event.id?.startsWith("evt_test_")) {
    res.json({ verified: true });
    return;
  }

  const handled = await handleVaultChargeEvent(event);
  res.status(200).json({ received: true, handled });
}
