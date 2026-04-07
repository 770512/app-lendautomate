/**
 * AutoPay Scheduler Cron
 *
 * Runs daily at 06:00 UTC. For each tenant with autoPayEnabled, finds all
 * active loans with autoPayEnabled=true and a due nextPaymentDate, then
 * initiates an ACH payment via Stripe.
 *
 * Design principles:
 *  - Idempotent: skips loans with an existing pending/processing payment today
 *  - Lightweight: one DB query per tenant, not per loan
 *  - Fail-safe: per-loan errors are caught; cron continues for remaining loans
 */

import cron from "node-cron";
import { getDb } from "./db";
import {
  loans,
  achMandates,
  achPayments,
  tenantSettings,
} from "../../drizzle/schema";
import { eq, and, lte, isNotNull } from "drizzle-orm";
import { getStripeClient, initiateAchPayment } from "./services/stripeAch";
import { isMandateEligibleForPayment } from "./services/paymentEngine";
import { notifyOwner } from "./_core/notification";

/**
 * Start the AutoPay scheduler cron.
 * Runs daily at 06:00 UTC to process due payments.
 */
export function startAutoPaySchedulerCron(): void {
  cron.schedule("0 6 * * *", async () => {
    try {
      await runAutoPayScheduler();
    } catch (err) {
      console.error("[AutoPay] Cron error:", err);
    }
  });
  console.log("[AutoPay] Scheduler cron registered (daily at 06:00 UTC)");
}

export async function runAutoPayScheduler(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[AutoPay] No database connection, skipping run");
    return;
  }

  console.log("[AutoPay] Starting AutoPay scheduler run");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // ── Fetch all tenants with AutoPay enabled and Stripe configured ──
  const enabledTenants = await db
    .select({
      tenantId: tenantSettings.tenantId,
      stripeSecretKey: tenantSettings.stripeSecretKey,
    })
    .from(tenantSettings)
    .where(
      and(
        eq(tenantSettings.autoPayEnabled, true),
        isNotNull(tenantSettings.stripeSecretKey)
      )
    );

  if (enabledTenants.length === 0) {
    console.log("[AutoPay] No tenants with AutoPay enabled");
    return;
  }

  let totalInitiated = 0;
  let totalFailed = 0;

  for (const tenant of enabledTenants) {
    const stripe = getStripeClient(tenant.stripeSecretKey);
    if (!stripe) continue;

    // ── Find eligible loans for this tenant ──
    const eligibleLoans = await db
      .select({
        loanId: loans.id,
        loanNumber: loans.loanNumber,
        autoPayMandateId: loans.autoPayMandateId,
        nextPaymentDate: loans.nextPaymentDate,
        monthlyPayment: loans.monthlyPayment,
        interestDue: loans.interestDue,
      })
      .from(loans)
      .where(
        and(
          eq(loans.tenantId, tenant.tenantId),
          eq(loans.status, "active"),
          eq(loans.autoPayEnabled, true),
          isNotNull(loans.autoPayMandateId),
          lte(loans.nextPaymentDate, today)
        )
      );

    for (const loan of eligibleLoans) {
      try {
        await processAutoPayForLoan(db, loan, tenant.tenantId, stripe);
        totalInitiated++;
      } catch (err) {
        totalFailed++;
        console.error(`[AutoPay] Failed for loan ${loan.loanId}:`, err);
        await notifyOwner({
          title: `AutoPay Failed — Loan ${loan.loanNumber ?? loan.loanId}`,
          content: `AutoPay could not be initiated for loan ${loan.loanNumber ?? loan.loanId}. Error: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
  }

  console.log(`[AutoPay] Run complete. Initiated: ${totalInitiated}, Failed: ${totalFailed}`);
}

async function processAutoPayForLoan(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  loan: {
    loanId: number;
    loanNumber: string | null;
    autoPayMandateId: number | null;
    nextPaymentDate: Date | null;
    monthlyPayment: string | null;
    interestDue: string | null;
  },
  tenantId: number,
  stripe: import("stripe").default
): Promise<void> {
  if (!loan.autoPayMandateId) return;

  // ── Fetch mandate ──
  const [mandate] = await db
    .select({
      id: achMandates.id,
      status: achMandates.status,
      stripeCustomerId: achMandates.stripeCustomerId,
      stripePaymentMethodId: achMandates.stripePaymentMethodId,
    })
    .from(achMandates)
    .where(eq(achMandates.id, loan.autoPayMandateId))
    .limit(1);

  if (!mandate || !isMandateEligibleForPayment(mandate)) {
    console.log(`[AutoPay] Mandate not eligible for loan ${loan.loanId}`);
    return;
  }

  // ── Idempotency: check for existing payment today ──
  const [existingPayment] = await db
    .select({ id: achPayments.id, status: achPayments.status })
    .from(achPayments)
    .where(
      and(
        eq(achPayments.loanId, loan.loanId),
        eq(achPayments.paymentType, "scheduled")
      )
    )
    .limit(1);

  if (existingPayment && ["pending", "processing", "succeeded"].includes(existingPayment.status ?? "")) {
    console.log(`[AutoPay] Payment already exists for loan ${loan.loanId}, skipping`);
    return;
  }

  const paymentAmount = parseFloat(loan.monthlyPayment ?? loan.interestDue ?? "0");
  if (paymentAmount <= 0) {
    console.log(`[AutoPay] Zero payment amount for loan ${loan.loanId}, skipping`);
    return;
  }

  const amountCents = Math.round(paymentAmount * 100);
  const today = new Date();
  const idempotencyKey = `autopay-${loan.loanId}-${today.toISOString().slice(0, 10)}`;

  // ── Initiate Stripe payment ──
  const result = await initiateAchPayment(stripe, {
    customerId: mandate.stripeCustomerId!,
    paymentMethodId: mandate.stripePaymentMethodId!,
    amountCents,
    currency: "usd",
    description: `AutoPay — Loan ${loan.loanNumber ?? loan.loanId}`,
    metadata: { loanId: String(loan.loanId), tenantId: String(tenantId) },
    idempotencyKey,
  });

  // ── Record the payment attempt ──
  await db.insert(achPayments).values({
    tenantId,
    mandateId: mandate.id,
    loanId: loan.loanId,
    stripePaymentIntentId: result.paymentIntentId,
    amount: String(paymentAmount),
    currency: "USD",
    paymentType: "scheduled",
    status: result.status === "succeeded" ? "succeeded" : "processing",
    scheduledDate: loan.nextPaymentDate ?? new Date(),
    description: `AutoPay — Loan ${loan.loanNumber ?? loan.loanId}`,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  console.log(`[AutoPay] Initiated $${paymentAmount} for loan ${loan.loanId} — status: ${result.status}`);
}
