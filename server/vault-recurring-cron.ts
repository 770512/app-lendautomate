/**
 * vault-recurring-cron.ts
 *
 * Vault Recurring Charge Scheduler — runs every hour.
 *
 * For each active vault_charge_schedule whose nextChargeAt ≤ now:
 *  1. Create a Stripe PaymentIntent using the stored payment method
 *  2. Write a vault_charge_log row
 *  3. Update schedule counters and calculate next nextChargeAt
 *  4. Notify owner on failure
 */
import cron from "node-cron";
import Stripe from "stripe";
import { getDb } from "./db";
import {
  vaultChargeSchedule,
  vaultChargeLog,
  paymentVault,
  tenants,
} from "../../drizzle/schema";
import { eq, and, lte, or, isNull } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", {
  apiVersion: "2024-06-20" as any,
});

// ─── Date helpers ─────────────────────────────────────────────────────────────

export function calcNextChargeAt(
  frequency: "weekly" | "biweekly" | "monthly" | "quarterly" | "annually",
  from: Date
): Date {
  const d = new Date(from);
  switch (frequency) {
    case "weekly":
      d.setDate(d.getDate() + 7);
      break;
    case "biweekly":
      d.setDate(d.getDate() + 14);
      break;
    case "monthly":
      d.setMonth(d.getMonth() + 1);
      break;
    case "quarterly":
      d.setMonth(d.getMonth() + 3);
      break;
    case "annually":
      d.setFullYear(d.getFullYear() + 1);
      break;
  }
  return d;
}

// ─── Core engine ──────────────────────────────────────────────────────────────

export async function processRecurringCharges(): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
}> {
  const db = await getDb();
  if (!db) return { processed: 0, succeeded: 0, failed: 0 };

  const now = new Date();

  // Fetch all active schedules due to charge
  const schedules = await db
    .select({
      schedule: vaultChargeSchedule,
      vault: paymentVault,
    })
    .from(vaultChargeSchedule)
    .innerJoin(paymentVault, eq(vaultChargeSchedule.vaultId, paymentVault.id))
    .where(
      and(
        eq(vaultChargeSchedule.status, "active"),
        lte(vaultChargeSchedule.nextChargeAt, now),
        or(isNull(vaultChargeSchedule.endDate), lte(now, vaultChargeSchedule.endDate!))
      )
    )
    .limit(100);

  let succeeded = 0;
  let failed = 0;

  for (const row of schedules) {
    const { schedule, vault } = row;
    let chargeStatus: "succeeded" | "failed" = "failed";
    let stripeIntentId = `sched_${schedule.id}_${Date.now()}`;
    let failureCode: string | undefined;
    let failureMessage: string | undefined;

    try {
      // Create off-session PaymentIntent using stored Stripe customer + payment method
      const intent = await stripe.paymentIntents.create({
        amount: schedule.amountCents,
        currency: schedule.currency,
        customer: vault.stripeCustomerId ?? undefined,
        payment_method: vault.stripePaymentMethodId,
        off_session: true,
        confirm: true,
        description: schedule.description ?? `Recurring charge — schedule #${schedule.id}`,
        metadata: {
          scheduleId: String(schedule.id),
          vaultId: String(schedule.vaultId),
          tenantId: String(schedule.tenantId),
        },
      });

      stripeIntentId = intent.id;
      chargeStatus = intent.status === "succeeded" ? "succeeded" : "failed";
      if (chargeStatus === "succeeded") succeeded++;
      else {
        failed++;
        failureCode = intent.last_payment_error?.code ?? undefined;
        failureMessage = intent.last_payment_error?.message ?? undefined;
      }
    } catch (err: any) {
      failed++;
      failureCode = err?.code ?? "stripe_error";
      failureMessage = err?.message ?? "Stripe charge failed";
    }

    // Write charge log
    try {
      await db.insert(vaultChargeLog).values({
        tenantId: schedule.tenantId,
        vaultId: schedule.vaultId,
        dealId: schedule.dealId ?? null,
        stripePaymentIntentId: stripeIntentId,
        amountCents: schedule.amountCents,
        currency: schedule.currency,
        status: chargeStatus === "succeeded" ? "succeeded" : "failed",
        failureCode: failureCode ?? null,
        failureMessage: failureMessage ?? null,
        description: schedule.description ?? `Recurring charge — schedule #${schedule.id}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } catch (_) {
      // Log write failure is non-fatal
    }

    // Update schedule counters and next charge date
    const nextChargeAt = calcNextChargeAt(schedule.frequency, now);
    const isExpired = schedule.endDate && nextChargeAt > schedule.endDate;

    await db
      .update(vaultChargeSchedule)
      .set({
        totalCharges: (schedule.totalCharges ?? 0) + 1,
        successfulCharges:
          (schedule.successfulCharges ?? 0) + (chargeStatus === "succeeded" ? 1 : 0),
        failedCharges:
          (schedule.failedCharges ?? 0) + (chargeStatus === "failed" ? 1 : 0),
        lastChargedAt: now,
        lastChargeStatus: chargeStatus,
        nextChargeAt: isExpired ? schedule.endDate! : nextChargeAt,
        status: isExpired ? "completed" : "active",
        updatedAt: new Date(),
      })
      .where(eq(vaultChargeSchedule.id, schedule.id));

    // Notify owner on failure
    if (chargeStatus === "failed") {
      await notifyOwner({
        title: `Recurring Charge Failed — Schedule #${schedule.id}`,
        content: `A scheduled charge of $${(schedule.amountCents / 100).toFixed(2)} failed for vault #${schedule.vaultId}. Reason: ${failureMessage ?? "Unknown"}`,
      }).catch(() => {});
    }
  }

  return { processed: schedules.length, succeeded, failed };
}

// ─── Cron scheduler ───────────────────────────────────────────────────────────

export function startVaultRecurringChargeCron(): void {
  // Run every hour at :05 to avoid contention with other crons
  cron.schedule("0 5 * * * *", async () => {
    console.log(`[VaultRecurringCharge] Tick at ${new Date().toISOString()}`);
    try {
      const result = await processRecurringCharges();
      if (result.processed > 0) {
        console.log(
          `[VaultRecurringCharge] processed=${result.processed} succeeded=${result.succeeded} failed=${result.failed}`
        );
      }
    } catch (err: any) {
      console.error("[VaultRecurringCharge] Unhandled error:", err?.message);
    }
  });
  console.log("[VaultRecurringCharge] Scheduled — runs every hour at :05.");
}
