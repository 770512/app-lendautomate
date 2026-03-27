/**
 * SMS Router — SMS Automation Sprint
 *
 * Procedures:
 *  sms.listByLoan   — paginated SMS delivery log for a loan
 *  sms.handleStop   — Twilio STOP webhook (public, no auth)
 *  sms.updateOptOut — manually toggle smsOptedOut on a loan
 */
import { z } from "zod";
import { eq, desc, and } from "drizzle-orm";
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { smsLog, loans } from "../../drizzle/schema";

export const smsRouter = router({
  /** Return the SMS delivery log for a specific loan (most recent first) */
  listByLoan: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select()
        .from(smsLog)
        .where(
          and(
            eq(smsLog.loanId, input.loanId),
            eq(smsLog.tenantId, ctx.user.tenantId as number)
          )
        )
        .orderBy(desc(smsLog.sentAt))
        .limit(200);
      return rows;
    }),

  /** Twilio STOP webhook — marks the loan as opted-out (no auth required) */
  handleStop: publicProcedure
    .input(
      z.object({
        From: z.string(),
        Body: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const keyword = input.Body.trim().toUpperCase();
      const stopKeywords = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"];
      if (!stopKeywords.includes(keyword)) {
        return { handled: false };
      }
      const db = await getDb();
      if (!db) return { handled: false };

      const matchingLoans = await db
        .select({ id: loans.id, tenantId: loans.tenantId })
        .from(loans)
        .where(eq(loans.borrowerPhone, input.From));

      for (const loan of matchingLoans) {
        await db
          .update(loans)
          .set({ smsOptedOut: true, smsOptedOutAt: new Date() })
          .where(eq(loans.id, loan.id));

        await db.insert(smsLog).values({
          tenantId: loan.tenantId ?? 0,
          loanId: loan.id,
          to: input.From,
          body: input.Body,
          status: "opted_out",
          twilioSid: null,
          errorMessage: null,
        });
      }
      return { handled: true, loansUpdated: matchingLoans.length };
    }),

  /** Manually toggle SMS opt-out for a loan */
  updateOptOut: protectedProcedure
    .input(z.object({ loanId: z.number(), optedOut: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { success: false };
      await db
        .update(loans)
        .set({
          smsOptedOut: input.optedOut,
          smsOptedOutAt: input.optedOut ? new Date() : null,
        })
        .where(
          and(
            eq(loans.id, input.loanId),
            eq(loans.tenantId, ctx.user.tenantId as number)
          )
        );
      return { success: true };
    }),
});
