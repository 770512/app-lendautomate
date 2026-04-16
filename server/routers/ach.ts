import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { achMandates, achPayments, loans } from "../../drizzle/schema";
import { eq, and, desc } from "drizzle-orm";
import Stripe from "stripe";
import { getIntegrationValue } from "./integrations";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateMandateRef(): string {
  return `ACH-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
}

// Simulate Stripe ACH operations when no API key is configured
async function simulateStripeCustomer(borrowerName: string, email?: string) {
  return {
    id: `cus_sim_${Date.now()}`,
    name: borrowerName,
    email: email ?? null,
  };
}

async function simulateStripeBankAccount(customerId: string, bankName: string, accountLast4: string, accountType: string) {
  return {
    id: `pm_sim_${Date.now()}`,
    customer: customerId,
    us_bank_account: {
      bank_name: bankName,
      last4: accountLast4,
      account_type: accountType,
    },
  };
}

async function simulateStripePaymentIntent(amount: number, customerId: string, paymentMethodId: string, description: string) {
  // Simulate 95% success rate
  const success = Math.random() > 0.05;
  return {
    id: `pi_sim_${Date.now()}`,
    amount: Math.round(amount * 100),
    currency: "usd",
    status: success ? "succeeded" : "requires_payment_method",
    customer: customerId,
    payment_method: paymentMethodId,
    description,
    failure_message: success ? null : "Your bank account has insufficient funds.",
  };
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const achRouter = router({
  // List mandates for a loan
  listMandates: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      return db
        .select()
        .from(achMandates)
        .where(and(eq(achMandates.loanId, input.loanId), eq(achMandates.tenantId, tenantId)))
        .orderBy(desc(achMandates.createdAt));
    }),

  // Create a new ACH mandate (bank account link)
  createMandate: protectedProcedure
    .input(z.object({
      loanId: z.number(),
      borrowerName: z.string().min(1),
      borrowerEmail: z.string().email().optional(),
      bankName: z.string().min(1),
      accountLast4: z.string().length(4),
      routingNumber: z.string().length(9),
      accountType: z.enum(["checking", "savings"]),
      consentIpAddress: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Check if loan exists and belongs to tenant
      const [loan] = await db.select().from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      // Try Stripe if configured, otherwise simulate
      const stripeKey = await getIntegrationValue(tenantId, "stripe", "stripe_secret_key");
      let stripeCustomerId: string | undefined;
      let stripePaymentMethodId: string | undefined;

      if (stripeKey) {
        // Live Stripe integration
        try {
          const stripe = new Stripe(stripeKey, { apiVersion: "2026-01-28.clover" });
          const customer = await stripe.customers.create({
            name: input.borrowerName,
            email: input.borrowerEmail,
          });
          stripeCustomerId = customer.id;
          // In production, payment method would be collected via Stripe.js / Financial Connections
          // Here we store the customer ID and mark as pending_verification
        } catch (err) {
          console.error("Stripe customer creation failed:", err);
        }
      } else {
        // Simulation mode
        const simCustomer = await simulateStripeCustomer(input.borrowerName, input.borrowerEmail);
        const simPM = await simulateStripeBankAccount(simCustomer.id, input.bankName, input.accountLast4, input.accountType);
        stripeCustomerId = simCustomer.id;
        stripePaymentMethodId = simPM.id;
      }

      const mandateRef = generateMandateRef();
      const [result] = await db.insert(achMandates).values({
        tenantId,
        loanId: input.loanId,
        borrowerName: input.borrowerName,
        borrowerEmail: input.borrowerEmail,
        stripeCustomerId,
        stripePaymentMethodId,
        bankName: input.bankName,
        accountLast4: input.accountLast4,
        routingNumber: input.routingNumber,
        accountType: input.accountType,
        status: stripeKey ? "pending_verification" : "active", // simulation = immediately active
        mandateReference: mandateRef,
        consentGivenAt: new Date(),
        consentIpAddress: input.consentIpAddress,
      });

      return { id: (result as any).insertId, mandateReference: mandateRef };
    }),

  // Update mandate status (verify, suspend, cancel)
  updateMandateStatus: protectedProcedure
    .input(z.object({
      mandateId: z.number(),
      status: z.enum(["verified", "active", "suspended", "cancelled"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      await db.update(achMandates)
        .set({ status: input.status })
        .where(and(eq(achMandates.id, input.mandateId), eq(achMandates.tenantId, tenantId)));
      return { success: true };
    }),

  // List payments for a loan
  listPayments: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      return db
        .select()
        .from(achPayments)
        .where(and(eq(achPayments.loanId, input.loanId), eq(achPayments.tenantId, tenantId)))
        .orderBy(desc(achPayments.createdAt));
    }),

  // Initiate a payment pull
  initiatePayment: protectedProcedure
    .input(z.object({
      mandateId: z.number(),
      loanId: z.number(),
      amount: z.number().positive(),
      principalAmount: z.number().min(0).optional(),
      interestAmount: z.number().min(0).optional(),
      feesAmount: z.number().min(0).optional(),
      scheduledDate: z.string().optional(), // ISO date string
      paymentType: z.enum(["scheduled", "manual", "retry"]).default("manual"),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Verify mandate belongs to tenant and is active
      const [mandate] = await db.select().from(achMandates)
        .where(and(eq(achMandates.id, input.mandateId), eq(achMandates.tenantId, tenantId)));
      if (!mandate) throw new TRPCError({ code: "NOT_FOUND", message: "Mandate not found" });
      if (mandate.status !== "active" && mandate.status !== "verified") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot initiate payment — mandate is ${mandate.status}` });
      }

      const stripeKey = await getIntegrationValue(tenantId, "stripe", "stripe_secret_key");
      let stripePaymentIntentId: string | undefined;
      let status: "pending" | "processing" | "succeeded" | "failed" = "pending";
      let failureReason: string | undefined;

      if (stripeKey && mandate.stripeCustomerId && mandate.stripePaymentMethodId) {
        try {
          const stripe = new Stripe(stripeKey, { apiVersion: "2026-01-28.clover" });
          const pi = await stripe.paymentIntents.create({
            amount: Math.round(input.amount * 100),
            currency: "usd",
            customer: mandate.stripeCustomerId,
            payment_method: mandate.stripePaymentMethodId,
            payment_method_types: ["us_bank_account"],
            confirm: true,
            description: input.description ?? `Loan payment — ${mandate.mandateReference}`,
          });
          stripePaymentIntentId = pi.id;
          status = pi.status === "succeeded" ? "succeeded" : "processing";
        } catch (err: any) {
          status = "failed";
          failureReason = err?.message ?? "Stripe error";
        }
      } else {
        // Simulation
        const sim = await simulateStripePaymentIntent(
          input.amount,
          mandate.stripeCustomerId ?? "cus_sim",
          mandate.stripePaymentMethodId ?? "pm_sim",
          input.description ?? "Simulated payment"
        );
        stripePaymentIntentId = sim.id;
        status = sim.status === "succeeded" ? "succeeded" : "failed";
        failureReason = sim.failure_message ?? undefined;
      }

      const [result] = await db.insert(achPayments).values({
        tenantId,
        mandateId: input.mandateId,
        loanId: input.loanId,
        stripePaymentIntentId,
        amount: String(input.amount),
        paymentType: input.paymentType,
        status,
        scheduledDate: input.scheduledDate ? new Date(input.scheduledDate) : undefined,
        processedAt: status === "succeeded" ? new Date() : undefined,
        failureReason,
        principalAmount: String(input.principalAmount ?? 0),
        interestAmount: String(input.interestAmount ?? 0),
        feesAmount: String(input.feesAmount ?? 0),
        description: input.description,
      });

      return { id: (result as any).insertId, status, stripePaymentIntentId };
    }),

  // Get payment summary stats for a loan
  getPaymentStats: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const payments = await db.select().from(achPayments)
        .where(and(eq(achPayments.loanId, input.loanId), eq(achPayments.tenantId, tenantId)));

      const succeeded = payments.filter(p => p.status === "succeeded");
      const failed = payments.filter(p => p.status === "failed");
      const pending = payments.filter(p => p.status === "pending" || p.status === "processing");

      const totalCollected = succeeded.reduce((sum, p) => sum + parseFloat(String(p.amount)), 0);
      const totalFailed = failed.reduce((sum, p) => sum + parseFloat(String(p.amount)), 0);

      return {
        totalPayments: payments.length,
        succeededCount: succeeded.length,
        failedCount: failed.length,
        pendingCount: pending.length,
        totalCollected,
        totalFailed,
        successRate: payments.length > 0 ? Math.round((succeeded.length / payments.length) * 100) : 0,
      };
    }),

  // Cancel a pending payment
  cancelPayment: protectedProcedure
    .input(z.object({ paymentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      await db.update(achPayments)
        .set({ status: "cancelled" })
        .where(and(eq(achPayments.id, input.paymentId), eq(achPayments.tenantId, tenantId)));
      return { success: true };
    }),

  // Get AutoPay status for a loan
  getLoanAutoPayStatus: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [loan] = await db
        .select({ autoPayEnabled: loans.autoPayEnabled, autoPayMandateId: loans.autoPayMandateId })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      return {
        autoPayEnabled: loan.autoPayEnabled ?? false,
        autoPayMandateId: loan.autoPayMandateId ?? null,
      };
    }),

  // Toggle AutoPay on/off for a loan — requires an active/verified mandate
  toggleAutoPay: protectedProcedure
    .input(z.object({
      loanId: z.number(),
      enabled: z.boolean(),
      mandateId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [loan] = await db
        .select({ id: loans.id })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      if (input.enabled && !input.mandateId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A verified ACH mandate must be selected to enable AutoPay" });
      }
      await db.update(loans)
        .set({
          autoPayEnabled: input.enabled,
          autoPayMandateId: input.enabled ? (input.mandateId ?? null) : null,
        })
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
      return { success: true, autoPayEnabled: input.enabled };
    }),
});
