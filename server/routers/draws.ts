import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";
import { protectedProcedure, router } from "../_core/trpc";
import { notifyOwner } from "../_core/notification";
import { sendEmail } from "../_core/email";
import { getDb } from "../db";
import { loans, brokers, brokerDealSubmissions } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import {
  createDraw,
  getDrawById,
  listDrawsByLoan,
  updateDraw,
  getDrawStats,
  getNextDrawNumber,
} from "../constructionDraws.db";
import {
  getLoanById,
  createTransaction,
  createLedgerEntry,
  updateLoan,
} from "../servicing.db";

// ─── Construction product types that support draws ────────────────────────────
const CONSTRUCTION_PRODUCT_TYPES = ["construction", "rehab", "fix_and_flip", "bridge_construction"];

function parseDecimal(val: string | null | undefined): number {
  return parseFloat(val ?? "0") || 0;
}

function isConstructionLoan(productType: string | null | undefined): boolean {
  return CONSTRUCTION_PRODUCT_TYPES.includes(productType ?? "");
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const drawsRouter = router({

  // ── List draws + stats for a loan ──────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });
      const [draws, stats] = await Promise.all([
        listDrawsByLoan(input.loanId, tenantId),
        getDrawStats(input.loanId, tenantId),
      ]);
      return { draws, stats, isConstructionLoan: isConstructionLoan(loan.productType) };
    }),

  // ── Get stats only ─────────────────────────────────────────────────────────
  getStats: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return getDrawStats(input.loanId, tenantId);
    }),

  // ── Create a new draw request ───────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      requestedAmount: z.number().positive(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const loan = await getLoanById(input.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      // Validate construction loan
      if (!isConstructionLoan(loan.productType)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Draw requests are only available for construction/rehab loans" });
      }

      const stats = await getDrawStats(input.loanId, tenantId);

      // Validate holdback balance
      if (stats.holdbackBalance <= 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No holdback balance remaining" });
      }
      if (input.requestedAmount > stats.holdbackBalance) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Requested amount ($${input.requestedAmount.toFixed(2)}) exceeds remaining holdback ($${stats.holdbackBalance.toFixed(2)})`,
        });
      }

      // Validate draw count limit
      if (stats.maxDraws !== null && stats.drawCount >= stats.maxDraws) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Maximum number of draws (${stats.maxDraws}) already reached`,
        });
      }

      const drawNumber = await getNextDrawNumber(input.loanId, tenantId);
      const drawId = await createDraw({
        loanId: input.loanId,
        dealId: loan.dealId!,
        tenantId,
        drawNumber,
        requestedAmount: String(input.requestedAmount),
        status: "draft",
        requestedDate: new Date(),
        notes: input.notes ?? null,
      });

      // Notify owner
      await notifyOwner({
        title: "New Draw Request Created",
        content: `Draw #${drawNumber} for $${input.requestedAmount.toLocaleString()} created on loan ${loan.loanNumber}.`,
      });

      return { drawId, drawNumber };
    }),

  // ── Submit draw for review ──────────────────────────────────────────────────
  submitForReview: protectedProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (draw.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot submit a draw in '${draw.status}' status` });
      }
      await updateDraw(input.drawId, tenantId, { status: "submitted" });

      // Notify lender/admin
      await notifyOwner({
        title: "Draw Submitted for Review",
        content: `Draw #${draw.drawNumber} ($${parseDecimal(draw.requestedAmount).toLocaleString()}) has been submitted for review.`,
      });

      return { success: true };
    }),

  // ── Record inspection ───────────────────────────────────────────────────────
  updateInspection: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      inspectionDate: z.string().datetime(),
      inspectorName: z.string().max(200),
      inspectorReport: z.string().max(5000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (!["submitted", "under_review"].includes(draw.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot record inspection on a draw in '${draw.status}' status` });
      }
      await updateDraw(input.drawId, tenantId, {
        inspectionDate: new Date(input.inspectionDate),
        inspectorName: input.inspectorName,
        inspectorReport: input.inspectorReport ?? null,
        status: "under_review",
      });
      return { success: true };
    }),

  // ── Approve draw ────────────────────────────────────────────────────────────
  approve: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      approvedAmount: z.number().positive(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (!["submitted", "under_review"].includes(draw.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot approve a draw in '${draw.status}' status` });
      }
      const requested = parseDecimal(draw.requestedAmount);
      if (input.approvedAmount > requested) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Approved amount ($${input.approvedAmount.toFixed(2)}) cannot exceed requested amount ($${requested.toFixed(2)})`,
        });
      }
      await updateDraw(input.drawId, tenantId, {
        status: "approved",
        approvedAmount: String(input.approvedAmount),
        approvedBy: ctx.user.id,
        approvedDate: new Date(),
        notes: input.notes ?? draw.notes,
      });

      // Notify broker if deal has one
      const db = await getDb();
      if (db) {
        const loanRows = await db.select({ dealId: loans.dealId }).from(loans)
          .where(eq(loans.id, draw.loanId)).limit(1);
        const dealId = loanRows[0]?.dealId;
        if (dealId) {
          const subRows = await db.select({ brokerId: brokerDealSubmissions.brokerId }).from(brokerDealSubmissions)
            .where(eq(brokerDealSubmissions.dealId, dealId)).limit(1);
          const sub = subRows[0];
          if (sub?.brokerId) {
            const brokerRows = await db.select({ email: brokers.email, firstName: brokers.firstName }).from(brokers)
              .where(eq(brokers.id, sub.brokerId)).limit(1);
            const broker = brokerRows[0];
            if (broker?.email) {
              await sendEmail({
                to: broker.email,
                subject: `Draw #${draw.drawNumber} Approved`,
                html: `<p>Hi ${broker.firstName ?? ""},</p><p>Draw #${draw.drawNumber} for <strong>$${input.approvedAmount.toLocaleString()}</strong> has been approved and is ready for disbursement.</p>`,
              });
            }
          }
        }
      }

      return { success: true };
    }),

  // ── Disburse draw ───────────────────────────────────────────────────────────
  disburse: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      disbursedAmount: z.number().positive(),
      disbursementMethod: z.enum(["wire", "check", "ach", "internal"]),
      referenceNumber: z.string().max(100).optional(),
      disbursedDate: z.string().datetime(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (draw.status !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot disburse a draw in '${draw.status}' status — must be 'approved'` });
      }

      const loan = await getLoanById(draw.loanId, tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const approved = parseDecimal(draw.approvedAmount);
      if (input.disbursedAmount > approved) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Disbursed amount ($${input.disbursedAmount.toFixed(2)}) cannot exceed approved amount ($${approved.toFixed(2)})`,
        });
      }

      // Guard: holdback balance check (concurrent safety)
      const stats = await getDrawStats(draw.loanId, tenantId);
      if (input.disbursedAmount > stats.holdbackBalance) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Disbursed amount exceeds remaining holdback ($${stats.holdbackBalance.toFixed(2)})`,
        });
      }

      const disbursedDate = new Date(input.disbursedDate);

      // Post advance transaction to paymentTransactions
      const txId = await createTransaction({
        loanId: draw.loanId,
        tenantId,
        transactionType: "advance",
        amount: String(input.disbursedAmount),
        paymentDate: disbursedDate,
        effectiveDate: disbursedDate,
        paymentMethod: input.disbursementMethod === "ach" ? "ach" : input.disbursementMethod === "wire" ? "wire" : input.disbursementMethod === "check" ? "check" : "internal",
        referenceNumber: input.referenceNumber ?? null,
        notes: `Construction Draw #${draw.drawNumber}`,
        status: "posted",
      });

      // Post ledger entry
      const newBalance = parseDecimal(loan.currentPrincipal) + input.disbursedAmount;
      await createLedgerEntry({
        loanId: draw.loanId,
        tenantId,
        entryType: "advance",
        debit: String(input.disbursedAmount),
        credit: "0.00",
        runningBalance: String(newBalance),
        description: `Construction Draw #${draw.drawNumber} disbursed`,
        entryDate: disbursedDate,
      });

      // Update loan: currentPrincipal += disbursedAmount, holdbackBalance -= disbursedAmount
      const newHoldback = Math.max(0, stats.holdbackBalance - input.disbursedAmount);
      await updateLoan(draw.loanId, tenantId, {
        currentPrincipal: String(newBalance),
        holdbackBalance: String(newHoldback),
      });

      // Update draw record
      await updateDraw(input.drawId, tenantId, {
        status: "disbursed",
        disbursedAmount: String(input.disbursedAmount),
        disbursedDate,
        disbursementMethod: input.disbursementMethod,
        referenceNumber: input.referenceNumber ?? null,
        transactionId: txId,
      });

      // Notify borrower if email on file
      if (loan.borrowerEmail) {
        await sendEmail({
          to: loan.borrowerEmail,
          subject: `Construction Draw #${draw.drawNumber} Disbursed`,
          html: `<p>Hi ${loan.borrowerFirstName ?? ""},</p><p>Construction Draw #${draw.drawNumber} of <strong>$${input.disbursedAmount.toLocaleString()}</strong> has been disbursed to your account via ${input.disbursementMethod}.</p>`,
        });
      }

      await notifyOwner({
        title: "Draw Disbursed",
        content: `Draw #${draw.drawNumber} ($${input.disbursedAmount.toLocaleString()}) disbursed on loan ${loan.loanNumber}.`,
      });

      return { success: true, transactionId: txId };
    }),

  // ── Reject draw ─────────────────────────────────────────────────────────────
  reject: protectedProcedure
    .input(z.object({
      drawId: z.number().int().positive(),
      rejectionReason: z.string().max(2000),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const draw = await getDrawById(input.drawId, tenantId);
      if (!draw) throw new TRPCError({ code: "NOT_FOUND", message: "Draw not found" });
      if (!["submitted", "under_review", "approved"].includes(draw.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot reject a draw in '${draw.status}' status` });
      }
      await updateDraw(input.drawId, tenantId, {
        status: "rejected",
        rejectionReason: input.rejectionReason,
      });

      // Notify broker if deal has one
      const db = await getDb();
      if (db) {
        const loanRows = await db.select({ dealId: loans.dealId, loanNumber: loans.loanNumber }).from(loans)
          .where(eq(loans.id, draw.loanId)).limit(1);
        const loanRow = loanRows[0];
        if (loanRow?.dealId) {
          const subRows = await db.select({ brokerId: brokerDealSubmissions.brokerId }).from(brokerDealSubmissions)
            .where(eq(brokerDealSubmissions.dealId, loanRow.dealId)).limit(1);
          const sub = subRows[0];
          if (sub?.brokerId) {
            const brokerRows = await db.select({ email: brokers.email, firstName: brokers.firstName }).from(brokers)
              .where(eq(brokers.id, sub.brokerId)).limit(1);
            const broker = brokerRows[0];
            if (broker?.email) {
              await sendEmail({
                to: broker.email,
                subject: `Draw #${draw.drawNumber} Rejected — ${loanRow.loanNumber ?? ""}`,
                html: `<p>Hi ${broker.firstName ?? ""},</p><p>Draw #${draw.drawNumber} has been rejected.</p><p><strong>Reason:</strong> ${input.rejectionReason}</p>`,
              });
            }
          }
        }
      }

      await notifyOwner({
        title: "Draw Rejected",
        content: `Draw #${draw.drawNumber} has been rejected. Reason: ${input.rejectionReason}`,
      });

      return { success: true };
    }),
});
