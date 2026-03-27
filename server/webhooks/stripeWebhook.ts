/**
 * Stripe Webhook Handler
 *
 * Registered as a raw-body Express route in server/_core/index.ts BEFORE the
 * JSON body parser, because Stripe requires the raw Buffer for signature
 * verification.
 *
 * Processing model:
 *  1. Verify signature using tenant's stripeWebhookSecret
 *  2. Classify event (classifyStripeWebhookEvent)
 *  3. Find the ACH payment record by stripePaymentIntentId
 *  4. Update status + trigger NSF flow if needed
 *  5. Return 200 immediately
 *
 * Idempotency: terminal-status payments are skipped silently.
 */

import type { Request, Response } from "express";
import { getDb } from "../db";
import { achPayments, loans, loanFees, paymentLedger, tenantSettings, nsfEvents } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import { getStripeClient, verifyStripeWebhook } from "../services/stripeAch";
import { classifyStripeWebhookEvent, allocateAchPayment } from "../services/paymentEngine";
import { notifyOwner } from "../_core/notification";
import { handleVaultChargeEvent } from "./stripeVaultWebhook";

const TERMINAL_STATUSES = new Set(["succeeded", "refunded", "cancelled"]);

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export async function handleStripeWebhook(req: Request, res: Response): Promise<void> {
  const sig = req.headers["stripe-signature"] as string | undefined;
  if (!sig) {
    res.status(400).json({ error: "Missing stripe-signature header" });
    return;
  }

  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody) {
    res.status(400).json({ error: "Missing raw body" });
    return;
  }

  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: "Database unavailable" });
    return;
  }

  let rawEvent: { type?: string; data?: { object?: { id?: string; last_payment_error?: { code?: string } } } };
  try {
    rawEvent = JSON.parse(rawBody.toString());
  } catch {
    res.status(400).json({ error: "Invalid JSON body" });
    return;
  }

  const paymentIntentId = rawEvent?.data?.object?.id;
  if (!paymentIntentId) {
    res.status(200).json({ received: true });
    return;
  }

  // ── Look up ACH payment by Stripe payment intent ID ──
  const [achPayment] = await db
    .select({
      id: achPayments.id,
      loanId: achPayments.loanId,
      tenantId: achPayments.tenantId,
      status: achPayments.status,
      amount: achPayments.amount,
    })
    .from(achPayments)
    .where(eq(achPayments.stripePaymentIntentId, paymentIntentId))
    .limit(1);

  if (!achPayment) {
    // Fall through to vault charge handler — PI may belong to a vaulted charge
    const vaultHandled = await handleVaultChargeEvent(
      rawEvent as Parameters<typeof handleVaultChargeEvent>[0]
    );
    res.status(200).json({ received: true, vaultHandled });
    return;
  }

  // ── Fetch tenant Stripe config ──
  const [settings] = await db
    .select({
      stripeSecretKey: tenantSettings.stripeSecretKey,
      stripeWebhookSecret: tenantSettings.stripeWebhookSecret,
      nsfFeeAmount: tenantSettings.nsfFeeAmount,
      nsfMaxPerYear: tenantSettings.nsfMaxPerYear,
      nsfAutoAssessFee: tenantSettings.nsfAutoAssessFee,
    })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, achPayment.tenantId))
    .limit(1);

  if (!settings?.stripeWebhookSecret) {
    res.status(400).json({ error: "Stripe not configured for this tenant" });
    return;
  }

  // ── Verify webhook signature ──
  const stripe = getStripeClient(settings.stripeSecretKey);
  if (!stripe) {
    res.status(400).json({ error: "Stripe not configured" });
    return;
  }

  let event;
  try {
    event = verifyStripeWebhook(stripe, rawBody, sig, settings.stripeWebhookSecret);
  } catch {
    res.status(400).json({ error: "Webhook signature verification failed" });
    return;
  }

  // ── Classify event ──
  const failureCode = (event.data.object as { last_payment_error?: { code?: string } })
    ?.last_payment_error?.code;
  const classification = classifyStripeWebhookEvent(event.type, failureCode);

  if (!classification.newStatus) {
    res.status(200).json({ received: true });
    return;
  }

  // ── Idempotency: skip if already terminal ──
  if (TERMINAL_STATUSES.has(achPayment.status ?? "")) {
    res.status(200).json({ received: true, skipped: "already_terminal" });
    return;
  }

  // ── Update ACH payment status ──
  await db
    .update(achPayments)
    .set({
      status: classification.newStatus,
      failureReason: classification.failureReason,
      processedAt: classification.newStatus === "succeeded" ? new Date() : undefined,
      updatedAt: new Date(),
    })
    .where(eq(achPayments.id, achPayment.id));

  // ── On success: post payment to ledger ──
  if (classification.newStatus === "succeeded") {
    await postPaymentToLedger(db, achPayment.loanId, achPayment.tenantId, achPayment.amount);
  }

  // ── On NSF: assess fee + notify owner ──
  if (classification.isNsf) {
    const failureReason = classification.failureReason ?? undefined;
    const stripeFailureCode = failureCode ?? undefined;
    await handleNsfEvent(db, achPayment, settings, failureReason, stripeFailureCode);
  }

  res.status(200).json({ received: true, processed: classification.newStatus });
}

// ─── Ledger Posting ───────────────────────────────────────────────────────────

async function postPaymentToLedger(
  db: Db,
  loanId: number,
  tenantId: number,
  amount: string | null
): Promise<void> {
  const [loan] = await db
    .select({
      interestDue: loans.interestDue,
      principalBalance: loans.principalBalance,
    })
    .from(loans)
    .where(eq(loans.id, loanId))
    .limit(1);

  if (!loan) return;

  const amountDollars = parseFloat(amount ?? "0");
  const allocation = allocateAchPayment({
    paymentAmount: amountDollars,
    outstandingFees: 0,
    interestDue: parseFloat(loan.interestDue ?? "0"),
    principalDue: parseFloat(loan.principalBalance ?? "0"),
  });

  const newBalance = parseFloat(loan.principalBalance ?? "0") - allocation.allocatedPrincipal;

  // Write ledger entry (credit = money received)
  await db.insert(paymentLedger).values({
    loanId,
    tenantId,
    entryType: "payment_received",
    debit: "0.00",
    credit: String(amountDollars),
    runningBalance: String(newBalance),
    description: "ACH payment received",
    entryDate: new Date(),
    createdAt: new Date(),
  });

  // Update loan balances
  await db
    .update(loans)
    .set({
      principalBalance: String(newBalance),
      interestDue: String(
        Math.max(0, parseFloat(loan.interestDue ?? "0") - allocation.allocatedInterest)
      ),
      updatedAt: new Date(),
    })
    .where(eq(loans.id, loanId));
}

// ─── NSF Handler ─────────────────────────────────────────────────────────────

async function handleNsfEvent(
  db: Db,
  achPayment: { id: number; loanId: number; tenantId: number; amount: string | null; stripePaymentIntentId?: string | null },
  settings: {
    nsfFeeAmount: string | null;
    nsfMaxPerYear: number | null;
    nsfAutoAssessFee: boolean | null;
  },
  failureReason?: string,
  stripeFailureCode?: string,
): Promise<void> {
  const [loan] = await db
    .select({ id: loans.id, nsfCountThisYear: loans.nsfCountThisYear, loanNumber: loans.loanNumber })
    .from(loans)
    .where(eq(loans.id, achPayment.loanId))
    .limit(1);

  if (!loan) return;

  const nsfFeeAmount = parseFloat(settings.nsfFeeAmount ?? "35");
  const nsfMaxPerYear = settings.nsfMaxPerYear ?? 3;
  const currentCount = loan.nsfCountThisYear ?? 0;
  const feeApplied = (settings.nsfAutoAssessFee ?? true) && currentCount < nsfMaxPerYear;
  const feeForEvent = feeApplied ? nsfFeeAmount : 0;

  // ── Write NSF event record ──
  const [nsfEvent] = await db.insert(nsfEvents).values({
    tenantId: achPayment.tenantId,
    loanId: achPayment.loanId,
    achPaymentId: achPayment.id,
    stripePaymentIntentId: achPayment.stripePaymentIntentId ?? undefined,
    amount: achPayment.amount ?? "0",
    failureReason: failureReason ?? "Payment returned NSF",
    stripeFailureCode: stripeFailureCode ?? undefined,
    status: feeApplied ? "fee_assessed" : "pending",
    feeAmount: String(feeForEvent),
    feeWaived: false,
    representAttempt: 0,
    occurredAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  }).$returningId();

  // Increment NSF count on loan
  await db
    .update(loans)
    .set({ nsfCountThisYear: currentCount + 1, updatedAt: new Date() })
    .where(eq(loans.id, loan.id));

  // Assess fee if auto-assess is on and annual cap not reached
  if (feeApplied && nsfEvent?.id) {
    await db.insert(loanFees).values({
      loanId: loan.id,
      tenantId: achPayment.tenantId,
      feeType: "nsf_fee",
      amount: String(nsfFeeAmount),
      status: "outstanding",
      description: `NSF fee — returned ACH payment`,
      assessedDate: new Date(),
      dueDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Notify platform owner
  await notifyOwner({
    title: `NSF Return — Loan ${loan.loanNumber ?? loan.id}`,
    content: `ACH payment of $${parseFloat(achPayment.amount ?? "0").toFixed(2)} returned NSF for loan ${loan.loanNumber ?? loan.id}. NSF count this year: ${currentCount + 1}/${nsfMaxPerYear}.`,
  });
}
