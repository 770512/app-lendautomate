/**
 * Escrow / Impound Account Router
 * Sprints 234-243
 */
import { z } from "zod";
import { eq, desc, asc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  escrowAccount,
  escrowTransaction,
  escrowDisbursement,
} from "../../drizzle/schema";

export const escrowRouter = router({
  // Sprint 234: create — create a new escrow account for a loan
  create: protectedProcedure
    .input(
      z.object({
        loanId: z.number(),
        type: z.enum(["taxes", "insurance", "hoa", "other"]).default("taxes"),
        targetBalance: z.number().min(0).default(0),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 234: insert a new escrowAccount row for the given loan
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowAccount).values({
        loanId: input.loanId,
        tenantId,
        type: input.type,
        targetBalance: String(input.targetBalance),
        balance: "0.00",
        status: "active",
        notes: input.notes ?? null,
      });
      return { success: true };
    }),

  // Sprint 235: getByLoan — return all escrow accounts for a loan
  getByLoan: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 235: return all escrowAccount rows for the given loanId
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.loanId, input.loanId));
    }),

  // Sprint 236: deposit — add a deposit transaction to an escrow account
  deposit: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        amount: z.number().positive(),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 236: insert escrowTransaction of type 'deposit' and update balance
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowTransaction).values({
        escrowAccountId: input.escrowAccountId,
        tenantId,
        type: "deposit",
        amount: String(input.amount),
        description: input.description ?? null,
        transactionDate: new Date(),
      });
      // Update balance: balance += amount
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, input.escrowAccountId))
        .limit(1);
      if (account) {
        const newBalance = (parseFloat(account.balance) + input.amount).toFixed(2);
        await db
          .update(escrowAccount)
          .set({ balance: newBalance, updatedAt: new Date() })
          .where(eq(escrowAccount.id, input.escrowAccountId));
      }
      return { success: true };
    }),

  // Sprint 237: disburse — schedule a disbursement from an escrow account
  disburse: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        payee: z.string().min(1),
        amount: z.number().positive(),
        dueDate: z.string(), // ISO date string
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 237: insert escrowDisbursement with status 'pending'
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowDisbursement).values({
        escrowAccountId: input.escrowAccountId,
        tenantId,
        payee: input.payee,
        amount: String(input.amount),
        dueDate: new Date(input.dueDate),
        status: "pending",
        notes: input.notes ?? null,
      });
      return { success: true };
    }),

  // Sprint 238: markDisbursementPaid — mark a disbursement as paid and deduct from balance
  markDisbursementPaid: protectedProcedure
    .input(z.object({ disbursementId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 238: set status='paid', paidAt=now, deduct amount from escrow balance
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const [disb] = await db
        .select()
        .from(escrowDisbursement)
        .where(eq(escrowDisbursement.id, input.disbursementId))
        .limit(1);
      if (!disb) throw new Error("Disbursement not found");
      await db
        .update(escrowDisbursement)
        .set({ status: "paid", paidAt: new Date() })
        .where(eq(escrowDisbursement.id, input.disbursementId));
      // Insert disbursement transaction and deduct from balance
      await db.insert(escrowTransaction).values({
        escrowAccountId: disb.escrowAccountId,
        tenantId: disb.tenantId,
        type: "disbursement",
        amount: disb.amount,
        description: `Payment to ${disb.payee}`,
        transactionDate: new Date(),
      });
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, disb.escrowAccountId))
        .limit(1);
      if (account) {
        const newBalance = Math.max(
          0,
          parseFloat(account.balance) - parseFloat(disb.amount)
        ).toFixed(2);
        await db
          .update(escrowAccount)
          .set({ balance: newBalance, updatedAt: new Date() })
          .where(eq(escrowAccount.id, disb.escrowAccountId));
      }
      return { success: true };
    }),

  // Sprint 239: getTransactions — return all transactions for an escrow account
  getTransactions: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 239: return escrowTransaction rows ordered by transactionDate desc
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(escrowTransaction)
        .where(eq(escrowTransaction.escrowAccountId, input.escrowAccountId))
        .orderBy(desc(escrowTransaction.transactionDate));
    }),

  // Sprint 240: getDisbursements — return all disbursements for an escrow account
  getDisbursements: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 240: return escrowDisbursement rows ordered by dueDate asc
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(escrowDisbursement)
        .where(eq(escrowDisbursement.escrowAccountId, input.escrowAccountId))
        .orderBy(asc(escrowDisbursement.dueDate));
    }),

  // Sprint 241: checkShortfall — compare balance to targetBalance
  checkShortfall: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 241: return { hasShortfall, shortfallAmount } comparing balance to targetBalance
      const db = await getDb();
      if (!db) return { hasShortfall: false, shortfallAmount: 0 };
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, input.escrowAccountId))
        .limit(1);
      if (!account) return { hasShortfall: false, shortfallAmount: 0 };
      const balance = parseFloat(account.balance);
      const target = parseFloat(account.targetBalance);
      const shortfallAmount = Math.max(0, target - balance);
      return { hasShortfall: shortfallAmount > 0, shortfallAmount };
    }),

  // Sprint 242: adjust — add an adjustment transaction to an escrow account
  adjust: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        amount: z.number(), // can be negative
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 242: insert escrowTransaction of type 'adjustment' and update balance
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowTransaction).values({
        escrowAccountId: input.escrowAccountId,
        tenantId,
        type: "adjustment",
        amount: String(Math.abs(input.amount)),
        description: input.description ?? null,
        transactionDate: new Date(),
      });
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, input.escrowAccountId))
        .limit(1);
      if (account) {
        const newBalance = (parseFloat(account.balance) + input.amount).toFixed(2);
        await db
          .update(escrowAccount)
          .set({ balance: newBalance, updatedAt: new Date() })
          .where(eq(escrowAccount.id, input.escrowAccountId));
      }
      return { success: true };
    }),

  // Sprint 243: close — set status='closed' on an escrow account
  close: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 243: set status='closed' on the escrowAccount
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db
        .update(escrowAccount)
        .set({ status: "closed", updatedAt: new Date() })
        .where(eq(escrowAccount.id, input.escrowAccountId));
      return { success: true };
    }),
});
