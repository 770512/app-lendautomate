/**
 * NSF Router — Non-Sufficient Funds management
 *
 * Procedures:
 *  - listByLoan        List all NSF events for a loan
 *  - getById           Get a single NSF event with letters
 *  - waiveFee          Waive the NSF fee (admin/manager only)
 *  - scheduleRePresent Schedule a re-presentation attempt
 *  - markResolved      Mark NSF as resolved (payment received)
 *  - chargeOff         Charge off an unresolved NSF
 *  - getLoanNsfSummary Get NSF summary stats for a loan
 */

import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { nsfEvents, nsfLetters, loans, tenantSettings } from "../../drizzle/schema";
import { eq, and, desc, count } from "drizzle-orm";
import {
  transitionNsfStatus,
  canWaiveFee,
  scheduleRePresentation,
  canRePresent,
  calculateNsfFee,
  type NsfStatus,
} from "../services/nsfService";

// ── Helper: require tenant DB ─────────────────────────────────────────────────

async function requireDb(ctx: { user: { tenantId: number | null } }) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
  return db;
}

// ── Router ────────────────────────────────────────────────────────────────────

export const nsfRouter = router({
  /**
   * List all NSF events for a specific loan, newest first.
   */
  listByLoan: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      status: z.enum(["pending", "fee_assessed", "re_presented", "resolved", "waived", "charged_off"]).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const conditions = [
        eq(nsfEvents.loanId, input.loanId),
        eq(nsfEvents.tenantId, Number(ctx.user.tenantId!)),
      ];
      if (input.status) {
        conditions.push(eq(nsfEvents.status, input.status));
      }
      return db
        .select()
        .from(nsfEvents)
        .where(and(...conditions))
        .orderBy(desc(nsfEvents.occurredAt));
    }),

  /**
   * Get a single NSF event with its generated letters.
   */
  getById: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const [event] = await db
        .select()
        .from(nsfEvents)
        .where(and(eq(nsfEvents.id, input.id), eq(nsfEvents.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: "NSF event not found" });

      const letters = await db
        .select()
        .from(nsfLetters)
        .where(eq(nsfLetters.nsfEventId, input.id))
        .orderBy(desc(nsfLetters.generatedAt));

      return { event, letters };
    }),

  /**
   * Waive the NSF fee. Requires admin or manager role.
   */
  waiveFee: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      reason: z.string().min(1, "Reason is required"),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const [event] = await db
        .select()
        .from(nsfEvents)
        .where(and(eq(nsfEvents.id, input.id), eq(nsfEvents.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: "NSF event not found" });

      const waiveResult = canWaiveFee(event.status as NsfStatus, event.feeWaived, ctx.user.role);
      if (!waiveResult.allowed) {
        throw new TRPCError({ code: "FORBIDDEN", message: waiveResult.reason });
      }

      const newStatus = transitionNsfStatus(event.status as NsfStatus, "waive_fee");
      await db
        .update(nsfEvents)
        .set({
          feeWaived: true,
          feeWaivedBy: ctx.user.id,
          feeWaivedAt: new Date(),
          feeWaivedReason: input.reason,
          status: newStatus ?? event.status,
          updatedAt: new Date(),
        })
        .where(eq(nsfEvents.id, input.id));

      return { success: true };
    }),

  /**
   * Schedule a re-presentation attempt for a failed ACH payment.
   */
  scheduleRePresent: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const [event] = await db
        .select()
        .from(nsfEvents)
        .where(and(eq(nsfEvents.id, input.id), eq(nsfEvents.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: "NSF event not found" });

      const nextAttempt = (event.representAttempt ?? 0) + 1;
      if (!canRePresent(nextAttempt - 1)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Maximum re-presentation attempts reached" });
      }

      const newStatus = transitionNsfStatus(event.status as NsfStatus, "schedule_re_presentation");
      const rePresentAt = scheduleRePresentation(new Date(), nextAttempt as 1 | 2 | 3);

      await db
        .update(nsfEvents)
        .set({
          status: newStatus ?? event.status,
          representAttempt: nextAttempt,
          rePresentAt: rePresentAt ?? undefined,
          updatedAt: new Date(),
        })
        .where(eq(nsfEvents.id, input.id));

      return { success: true, rePresentAt };
    }),

  /**
   * Mark an NSF event as resolved (payment received manually or via re-presentation).
   */
  markResolved: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const [event] = await db
        .select()
        .from(nsfEvents)
        .where(and(eq(nsfEvents.id, input.id), eq(nsfEvents.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: "NSF event not found" });

      const newStatus = transitionNsfStatus(event.status as NsfStatus, "mark_resolved");
      if (!newStatus) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot resolve NSF in status: ${event.status}` });
      }

      await db
        .update(nsfEvents)
        .set({ status: newStatus, resolvedAt: new Date(), updatedAt: new Date() })
        .where(eq(nsfEvents.id, input.id));

      return { success: true };
    }),

  /**
   * Charge off an unresolved NSF event.
   */
  chargeOff: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const [event] = await db
        .select()
        .from(nsfEvents)
        .where(and(eq(nsfEvents.id, input.id), eq(nsfEvents.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: "NSF event not found" });

      const newStatus = transitionNsfStatus(event.status as NsfStatus, "charge_off");
      if (!newStatus) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot charge off NSF in status: ${event.status}` });
      }

      await db
        .update(nsfEvents)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(nsfEvents.id, input.id));

      return { success: true };
    }),

  /**
   * Get NSF summary stats for a loan (total events, total fees, open count).
   */
  getLoanNsfSummary: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb(ctx);
      const events = await db
        .select()
        .from(nsfEvents)
        .where(and(
          eq(nsfEvents.loanId, input.loanId),
          eq(nsfEvents.tenantId, Number(ctx.user.tenantId!)),
        ));

      const totalEvents = events.length;
      const openEvents = events.filter(e => !["resolved", "waived", "charged_off"].includes(e.status)).length;
      const totalFees = events.reduce((sum, e) => sum + (e.feeWaived ? 0 : parseFloat(e.feeAmount ?? "0")), 0);
      const currentYearEvents = events.filter(e => new Date(e.occurredAt).getFullYear() === new Date().getFullYear()).length;

      return { totalEvents, openEvents, totalFees, currentYearEvents };
    }),
});
