/**
 * Feature 7: A/B-Piece (Tranche) Loan Support — tRPC Router
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq, and, asc, desc } from "drizzle-orm";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  loanTranches,
  trancheInvestors,
  tranchePayments,
  loans,
} from "../../drizzle/schema";
import {
  validateTrancheStructure,
  distributePaymentWaterfall,
  calculateTrancheInterest,
  validateInvestorAllocations,
  checkLtvCap,
  summarizeTranches,
  type TrancheDef,
} from "../services/trancheService";

const PAYMENT_TYPE_VALUES = ["interest_only", "amortizing", "bullet"] as const;

export const tranchesRouter = router({
  // ── List tranches for a loan ───────────────────────────────────────────────
  listByLoan: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const tranches = await db
        .select()
        .from(loanTranches)
        .where(and(eq(loanTranches.loanId, input.loanId), eq(loanTranches.tenantId, tenantId)))
        .orderBy(asc(loanTranches.priority));

      // Attach investors to each tranche
      const trancheIds = tranches.map(t => t.id);
      const investors = trancheIds.length > 0
        ? await db
            .select()
            .from(trancheInvestors)
            .where(eq(trancheInvestors.tenantId, tenantId))
        : [];

      return tranches.map(t => ({
        ...t,
        investors: investors.filter(i => i.trancheId === t.id),
      }));
    }),

  // ── Get tranche summary for a loan ────────────────────────────────────────
  summary: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const tranches = await db
        .select()
        .from(loanTranches)
        .where(and(eq(loanTranches.loanId, input.loanId), eq(loanTranches.tenantId, tenantId)))
        .orderBy(asc(loanTranches.priority));

      if (tranches.length === 0) return null;

      const trancheDefs: TrancheDef[] = tranches.map(t => ({
        label: t.trancheLabel,
        priority: t.priority,
        principalAmount: parseFloat(String(t.principalAmount)),
        interestRate: parseFloat(String(t.interestRate)),
        paymentType: t.paymentType as TrancheDef["paymentType"],
        ltvCap: t.ltvCap ? parseFloat(String(t.ltvCap)) : null,
      }));

      return summarizeTranches(trancheDefs);
    }),

  // ── Preview waterfall distribution ────────────────────────────────────────
  previewWaterfall: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      paymentAmount: z.number().positive(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const tranches = await db
        .select()
        .from(loanTranches)
        .where(and(eq(loanTranches.loanId, input.loanId), eq(loanTranches.tenantId, tenantId)))
        .orderBy(asc(loanTranches.priority));

      if (tranches.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No tranches found for this loan" });
      }

      const trancheDefs: TrancheDef[] = tranches.map(t => ({
        label: t.trancheLabel,
        priority: t.priority,
        principalAmount: parseFloat(String(t.principalAmount)),
        interestRate: parseFloat(String(t.interestRate)),
        paymentType: t.paymentType as TrancheDef["paymentType"],
      }));

      return distributePaymentWaterfall(input.paymentAmount, trancheDefs);
    }),

  // ── Create tranche structure for a loan ───────────────────────────────────
  createStructure: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      tranches: z.array(z.object({
        trancheLabel: z.string().min(1).max(10),
        priority: z.number().int().min(1),
        principalAmount: z.number().positive(),
        interestRate: z.number().min(0).max(100),
        paymentType: z.enum(PAYMENT_TYPE_VALUES).default("interest_only"),
        ltvCap: z.number().min(0).max(100).optional(),
        notes: z.string().optional(),
      })).min(1).max(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      // Verify loan exists
      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));

      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      // Validate tranche structure
      const trancheDefs: TrancheDef[] = input.tranches.map(t => ({
        label: t.trancheLabel,
        priority: t.priority,
        principalAmount: t.principalAmount,
        interestRate: t.interestRate,
        paymentType: t.paymentType,
        ltvCap: t.ltvCap ?? null,
      }));

      const validation = validateTrancheStructure(trancheDefs);
      if (!validation.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.reason });
      }

      // Insert all tranches
      const insertedIds: number[] = [];
      for (const t of input.tranches) {
        const [result] = await db.insert(loanTranches).values({
          tenantId,
          loanId: input.loanId,
          trancheLabel: t.trancheLabel,
          priority: t.priority,
          principalAmount: String(t.principalAmount),
          interestRate: String(t.interestRate),
          paymentType: t.paymentType,
          ltvCap: t.ltvCap ? String(t.ltvCap) : null,
          notes: t.notes ?? null,
          createdBy: ctx.user.id,
        });
        insertedIds.push((result as any).insertId);
      }

      return { ids: insertedIds, count: insertedIds.length };
    }),

  // ── Add investor to tranche ────────────────────────────────────────────────
  addInvestor: protectedProcedure
    .input(z.object({
      trancheId: z.number().int().positive(),
      investorName: z.string().min(1).max(255),
      investorEmail: z.string().email().optional(),
      allocationPct: z.number().min(0.01).max(100),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const [tranche] = await db
        .select()
        .from(loanTranches)
        .where(and(eq(loanTranches.id, input.trancheId), eq(loanTranches.tenantId, tenantId)));

      if (!tranche) throw new TRPCError({ code: "NOT_FOUND" });

      // Check existing allocations won't exceed 100%
      const existing = await db
        .select()
        .from(trancheInvestors)
        .where(and(eq(trancheInvestors.trancheId, input.trancheId), eq(trancheInvestors.status, "active")));

      const existingTotal = existing.reduce((s, i) => s + parseFloat(String(i.allocationPct)), 0);
      if (existingTotal + input.allocationPct > 100.01) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Adding ${input.allocationPct}% would exceed 100% (current: ${existingTotal.toFixed(2)}%)`,
        });
      }

      const tranchePrincipal = parseFloat(String(tranche.principalAmount));
      const allocationAmount = (input.allocationPct / 100) * tranchePrincipal;

      const [result] = await db.insert(trancheInvestors).values({
        tenantId,
        trancheId: input.trancheId,
        investorName: input.investorName,
        investorEmail: input.investorEmail ?? null,
        allocationPct: String(input.allocationPct),
        allocationAmount: String(allocationAmount),
      });

      return { id: (result as any).insertId };
    }),

  // ── Record tranche payment ─────────────────────────────────────────────────
  recordPayment: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      paymentDate: z.string(),
      totalPaymentAmount: z.number().positive(),
      paymentType: z.enum(["regular", "partial_paydown", "payoff"]).default("regular"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const tranches = await db
        .select()
        .from(loanTranches)
        .where(and(eq(loanTranches.loanId, input.loanId), eq(loanTranches.tenantId, tenantId)))
        .orderBy(asc(loanTranches.priority));

      if (tranches.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No tranches found for this loan" });
      }

      const trancheDefs: TrancheDef[] = tranches.map(t => ({
        label: t.trancheLabel,
        priority: t.priority,
        principalAmount: parseFloat(String(t.principalAmount)),
        interestRate: parseFloat(String(t.interestRate)),
        paymentType: t.paymentType as TrancheDef["paymentType"],
      }));

      const waterfall = distributePaymentWaterfall(input.totalPaymentAmount, trancheDefs);

      // Record payment for each tranche
      const insertedIds: number[] = [];
      for (let i = 0; i < tranches.length; i++) {
        const tranche = tranches[i];
        const dist = waterfall.distributions[i];
        if (!dist || dist.amount === 0) continue;

        const [result] = await db.insert(tranchePayments).values({
          tenantId,
          loanId: input.loanId,
          trancheId: tranche.id,
          paymentDate: input.paymentDate,
          totalPaymentAmount: String(input.totalPaymentAmount),
          trancheAmount: String(dist.amount),
          interestPortion: String(dist.amount), // for interest_only, all goes to interest
          principalPortion: "0.00",
          paymentType: input.paymentType,
          notes: input.notes ?? null,
        });
        insertedIds.push((result as any).insertId);
      }

      return { ids: insertedIds, waterfall };
    }),

  // ── List payment history for a loan ───────────────────────────────────────
  listPayments: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      limit: z.number().min(1).max(100).default(50),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      return db
        .select()
        .from(tranchePayments)
        .where(and(eq(tranchePayments.loanId, input.loanId), eq(tranchePayments.tenantId, tenantId)))
        .orderBy(desc(tranchePayments.paymentDate))
        .limit(input.limit);
    }),
});
