/**
 * paymentVault.ts — PCI-Compliant Payment Vault tRPC Router
 *
 * Procedures:
 *  vault.createSetupIntent   — create a Stripe SetupIntent so the frontend can collect card/bank details
 *  vault.confirmSetupIntent  — after Stripe confirms, save the PaymentMethod token in our DB
 *  vault.list                — list all vaulted methods for a deal or tenant
 *  vault.setDefault          — mark a method as default
 *  vault.delete              — detach from Stripe + delete local record
 *  vault.chargeMethod        — create a PaymentIntent against a vaulted method
 *  vault.getStripePublishableKey — return the publishable key for frontend Stripe.js init
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { paymentVault, vaultChargeLog, vaultChargeSchedule } from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import Stripe from "stripe";

// ─── Stripe client ────────────────────────────────────────────────────────────
function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Stripe not configured" });
  return new Stripe(key, { apiVersion: "2025-01-27.acacia" });
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const paymentVaultRouter = router({

  /** Return the Stripe publishable key for frontend Stripe.js initialisation */
  getPublishableKey: protectedProcedure.query(() => {
    const key = process.env.VITE_STRIPE_PUBLISHABLE_KEY;
    if (!key) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Stripe publishable key not configured" });
    return { publishableKey: key };
  }),

  /**
   * Create a Stripe SetupIntent so the frontend can securely collect card/bank details
   * via Stripe Elements without raw PAN data ever touching our servers.
   */
  createSetupIntent: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive().optional(),
      borrowerEmail: z.string().email().optional(),
      borrowerName: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Find or create Stripe customer
      let stripeCustomerId: string;
      if (input.borrowerEmail) {
        const existing = await stripe.customers.list({ email: input.borrowerEmail, limit: 1 });
        if (existing.data.length > 0) {
          stripeCustomerId = existing.data[0].id;
        } else {
          const customer = await stripe.customers.create({
            email: input.borrowerEmail,
            name: input.borrowerName,
            metadata: { tenantId: String(tenantId), dealId: String(input.dealId ?? "") },
          });
          stripeCustomerId = customer.id;
        }
      } else {
        const customer = await stripe.customers.create({
          name: input.borrowerName,
          metadata: { tenantId: String(tenantId), dealId: String(input.dealId ?? "") },
        });
        stripeCustomerId = customer.id;
      }

      const setupIntent = await stripe.setupIntents.create({
        customer: stripeCustomerId,
        payment_method_types: ["card"],
        usage: "off_session",
        metadata: {
          tenantId: String(tenantId),
          dealId: String(input.dealId ?? ""),
          borrowerEmail: input.borrowerEmail ?? "",
        },
      });

      return {
        clientSecret: setupIntent.client_secret!,
        stripeCustomerId,
        setupIntentId: setupIntent.id,
      };
    }),

  /**
   * After Stripe confirms the SetupIntent on the frontend, save the PaymentMethod token.
   * We retrieve the PaymentMethod from Stripe to get the display label (brand + last4).
   */
  confirmSetupIntent: protectedProcedure
    .input(z.object({
      setupIntentId: z.string(),
      stripeCustomerId: z.string(),
      dealId: z.number().int().positive().optional(),
      borrowerEmail: z.string().email().optional(),
      borrowerName: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Retrieve the confirmed SetupIntent to get the payment method ID
      const si = await stripe.setupIntents.retrieve(input.setupIntentId);
      if (si.status !== "succeeded") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `SetupIntent not succeeded (status: ${si.status})` });
      }
      const pmId = typeof si.payment_method === "string" ? si.payment_method : si.payment_method?.id;
      if (!pmId) throw new TRPCError({ code: "BAD_REQUEST", message: "No payment method on SetupIntent" });

      // Retrieve PaymentMethod for display label
      const pm = await stripe.paymentMethods.retrieve(pmId);
      let label = "Payment Method";
      let methodType: "card" | "us_bank_account" = "card";
      if (pm.type === "card" && pm.card) {
        label = `${pm.card.brand.charAt(0).toUpperCase() + pm.card.brand.slice(1)} ••••${pm.card.last4}`;
        methodType = "card";
      } else if (pm.type === "us_bank_account" && pm.us_bank_account) {
        label = `${pm.us_bank_account.bank_name ?? "Bank"} ••••${pm.us_bank_account.last4}`;
        methodType = "us_bank_account";
      }

      // Check if this is the first method for this deal/tenant — make it default
      const existing = await db.select({ id: paymentVault.id })
        .from(paymentVault)
        .where(and(
          eq(paymentVault.tenantId, tenantId),
          ...(input.dealId ? [eq(paymentVault.dealId, input.dealId)] : []),
        ))
        .limit(1);
      const isDefault = existing.length === 0;

      const [result] = await db.insert(paymentVault).values({
        tenantId,
        dealId: input.dealId ?? null,
        stripeCustomerId: input.stripeCustomerId,
        stripePaymentMethodId: pmId,
        label,
        methodType,
        isDefault,
        borrowerEmail: input.borrowerEmail ?? null,
        borrowerName: input.borrowerName ?? null,
        createdBy: ctx.user.id,
      });

      return { id: (result as { insertId: number }).insertId, label, methodType, isDefault };
    }),

  /** List vaulted payment methods for a deal or all methods for the tenant */
  list: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive().optional(),
      limit: z.number().int().min(1).max(50).default(20),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const conditions = [eq(paymentVault.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(paymentVault.dealId, input.dealId));

      const rows = await db.select()
        .from(paymentVault)
        .where(and(...conditions))
        .orderBy(desc(paymentVault.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return { methods: rows };
    }),

  /** Set a payment method as the default for its deal/tenant */
  setDefault: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Find the record to get dealId
      const [record] = await db.select()
        .from(paymentVault)
        .where(and(eq(paymentVault.id, input.id), eq(paymentVault.tenantId, tenantId)));
      if (!record) throw new TRPCError({ code: "NOT_FOUND" });

      // Clear existing defaults for this deal
      const clearConditions = [eq(paymentVault.tenantId, tenantId)];
      if (record.dealId) clearConditions.push(eq(paymentVault.dealId, record.dealId));
      await db.update(paymentVault).set({ isDefault: false }).where(and(...clearConditions));

      // Set this one as default
      await db.update(paymentVault).set({ isDefault: true })
        .where(and(eq(paymentVault.id, input.id), eq(paymentVault.tenantId, tenantId)));

      return { success: true };
    }),

  /** Detach the PaymentMethod from Stripe and delete the local vault record */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [record] = await db.select()
        .from(paymentVault)
        .where(and(eq(paymentVault.id, input.id), eq(paymentVault.tenantId, tenantId)));
      if (!record) throw new TRPCError({ code: "NOT_FOUND" });

      // Detach from Stripe (best-effort — don't fail if already detached)
      try {
        await stripe.paymentMethods.detach(record.stripePaymentMethodId);
      } catch (err: unknown) {
        console.warn("[PaymentVault] Stripe detach warning:", (err as Error)?.message);
      }

      await db.delete(paymentVault)
        .where(and(eq(paymentVault.id, input.id), eq(paymentVault.tenantId, tenantId)));

      return { success: true };
    }),

  /**
   * Charge a vaulted payment method off-session.
   * Creates a PaymentIntent and confirms it immediately.
   */
  chargeMethod: protectedProcedure
    .input(z.object({
      vaultId: z.number().int().positive(),
      amountCents: z.number().int().positive(),
      currency: z.enum(["usd", "cad"]).default("usd"),
      description: z.string().max(255).optional(),
      dealId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [record] = await db.select()
        .from(paymentVault)
        .where(and(eq(paymentVault.id, input.vaultId), eq(paymentVault.tenantId, tenantId)));
      if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Vault record not found" });

      const pi = await stripe.paymentIntents.create({
        amount: input.amountCents,
        currency: input.currency,
        customer: record.stripeCustomerId,
        payment_method: record.stripePaymentMethodId,
        off_session: true,
        confirm: true,
        description: input.description ?? `Payment for deal #${input.dealId ?? "N/A"}`,
        metadata: {
          tenantId: String(tenantId),
          dealId: String(input.dealId ?? ""),
          vaultId: String(input.vaultId),
        },
      });

      // Persist charge log record (webhook will update status on confirmation)
      await db.insert(vaultChargeLog).values({
        tenantId,
        vaultId: input.vaultId,
        dealId: input.dealId ?? null,
        stripePaymentIntentId: pi.id,
        amountCents: input.amountCents,
        currency: input.currency,
        status: pi.status === "succeeded" ? "succeeded" : "pending",
        description: input.description ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return {
        paymentIntentId: pi.id,
        status: pi.status,
        amountCents: pi.amount,
        currency: pi.currency,
      };
    }),

  // ─── Charge Log ────────────────────────────────────────────────────────────

  /**
   * List charge log entries for a vault record or entire tenant.
   */
  listChargeLogs: protectedProcedure
    .input(z.object({
      vaultId: z.number().int().positive().optional(),
      dealId: z.number().int().positive().optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const conditions = [eq(vaultChargeLog.tenantId, tenantId)];
      if (input.vaultId) conditions.push(eq(vaultChargeLog.vaultId, input.vaultId));
      if (input.dealId) conditions.push(eq(vaultChargeLog.dealId, input.dealId));

      const { and: drizzleAnd } = await import("drizzle-orm");
      const rows = await db
        .select()
        .from(vaultChargeLog)
        .where(drizzleAnd(...conditions))
        .orderBy(desc(vaultChargeLog.createdAt))
        .limit(input.limit);

      return rows;
    }),

  /**
   * Get aggregate charge stats for a vault record.
   */
  chargeStats: protectedProcedure
    .input(z.object({ vaultId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await db
        .select()
        .from(vaultChargeLog)
        .where(and(eq(vaultChargeLog.vaultId, input.vaultId), eq(vaultChargeLog.tenantId, tenantId)));

      const total = rows.length;
      const succeeded = rows.filter(r => r.status === "succeeded").length;
      const failed = rows.filter(r => r.status === "failed").length;
      const pending = rows.filter(r => r.status === "pending").length;
      const totalChargedCents = rows
        .filter(r => r.status === "succeeded")
        .reduce((sum, r) => sum + r.amountCents, 0);

      return { total, succeeded, failed, pending, totalChargedCents };
    }),

  // ─── Recurring Charge Schedules ────────────────────────────────────────────

  /** List all recurring charge schedules for a vault record. */
  listSchedules: protectedProcedure
    .input(z.object({ vaultId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      return db
        .select()
        .from(vaultChargeSchedule)
        .where(and(eq(vaultChargeSchedule.vaultId, input.vaultId), eq(vaultChargeSchedule.tenantId, tenantId)))
        .orderBy(desc(vaultChargeSchedule.createdAt));
    }),

  /** Create a new recurring charge schedule. */
  createSchedule: protectedProcedure
    .input(z.object({
      vaultId: z.number().int().positive(),
      frequency: z.enum(["weekly", "biweekly", "monthly", "quarterly", "annually"]),
      amountCents: z.number().int().positive(),
      currency: z.string().default("usd"),
      description: z.string().optional(),
      startDate: z.number(),
      endDate: z.number().optional(),
      dealId: z.number().int().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [vault] = await db.select().from(paymentVault)
        .where(and(eq(paymentVault.id, input.vaultId), eq(paymentVault.tenantId, tenantId))).limit(1);
      if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "Vault record not found" });
      const startDate = new Date(input.startDate);
      const endDate = input.endDate ? new Date(input.endDate) : null;
      const [result] = await db.insert(vaultChargeSchedule).values({
        tenantId,
        vaultId: input.vaultId,
        dealId: input.dealId ?? null,
        frequency: input.frequency,
        amountCents: input.amountCents,
        currency: input.currency,
        description: input.description ?? null,
        startDate,
        endDate: endDate ?? undefined,
        nextChargeAt: startDate,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      return { id: (result as any).insertId };
    }),

  /** Pause, resume, or cancel a recurring charge schedule. */
  updateScheduleStatus: protectedProcedure
    .input(z.object({
      scheduleId: z.number().int().positive(),
      status: z.enum(["active", "paused", "cancelled"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.update(vaultChargeSchedule)
        .set({ status: input.status, updatedAt: new Date() })
        .where(and(eq(vaultChargeSchedule.id, input.scheduleId), eq(vaultChargeSchedule.tenantId, tenantId)));
      return { success: true };
    }),

  /** Delete a recurring charge schedule. */
  deleteSchedule: protectedProcedure
    .input(z.object({ scheduleId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! as number;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.delete(vaultChargeSchedule)
        .where(and(eq(vaultChargeSchedule.id, input.scheduleId), eq(vaultChargeSchedule.tenantId, tenantId)));
      return { success: true };
    }),

  /**
   * Aggregate stats for the Schedules Dashboard tab.
   * Returns:
   *  - totalActiveSchedules: count of active schedules
   *  - scheduledRevenueThisMonthCents: sum of amountCents due in current calendar month
   *  - next7DayForecastCents: sum of amountCents due in next 7 days
   *  - failedLastRunCount: count of schedules whose lastChargeStatus = 'failed'
   *  - pausedCount: count of paused schedules
   */
  scheduleStats: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId! as number;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const next7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const allSchedules = await db
      .select({
        amountCents: vaultChargeSchedule.amountCents,
        nextChargeAt: vaultChargeSchedule.nextChargeAt,
        lastChargeStatus: vaultChargeSchedule.lastChargeStatus,
        status: vaultChargeSchedule.status,
      })
      .from(vaultChargeSchedule)
      .where(and(
        eq(vaultChargeSchedule.tenantId, tenantId),
        inArray(vaultChargeSchedule.status, ["active", "paused"]),
      ));

    let totalActiveSchedules = 0;
    let scheduledRevenueThisMonthCents = 0;
    let next7DayForecastCents = 0;
    let failedLastRunCount = 0;
    let pausedCount = 0;

    for (const s of allSchedules) {
      if (s.status === "active") {
        totalActiveSchedules++;
        const due = s.nextChargeAt ? new Date(s.nextChargeAt) : null;
        if (due && due >= monthStart && due <= monthEnd) {
          scheduledRevenueThisMonthCents += s.amountCents;
        }
        if (due && due >= now && due <= next7) {
          next7DayForecastCents += s.amountCents;
        }
      } else if (s.status === "paused") {
        pausedCount++;
      }
      if (s.lastChargeStatus === "failed") {
        failedLastRunCount++;
      }
    }

    return {
      totalActiveSchedules,
      scheduledRevenueThisMonthCents,
      next7DayForecastCents,
      failedLastRunCount,
      pausedCount,
    };
  }),
});
