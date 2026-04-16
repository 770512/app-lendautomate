/**
 * Feature 5: Partial Paydown with Automated Distribution — tRPC Router
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq, and, desc } from "drizzle-orm";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  partialPaydowns,
  partialPaydownDistributions,
  loans,
  syndicationParticipants,
} from "../../drizzle/schema";
import {
  allocatePaydown,
  calculateProRataDistributions,
  calculateWaterfallDistributions,
  validatePartialPaydown,
  computeNewPrincipalBalance,
  type InvestorPosition,
  type WaterfallTier,
} from "../services/partialPaydownService";

export const partialPaydownsRouter = router({
  // ── List paydowns for a loan ───────────────────────────────────────────────
  listByLoan: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const rows = await db
        .select()
        .from(partialPaydowns)
        .where(and(eq(partialPaydowns.loanId, input.loanId), eq(partialPaydowns.tenantId, tenantId)))
        .orderBy(desc(partialPaydowns.paydownDate));

      return rows;
    }),

  // ── Get single paydown with distributions ─────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [paydown] = await db
        .select()
        .from(partialPaydowns)
        .where(and(eq(partialPaydowns.id, input.id), eq(partialPaydowns.tenantId, tenantId)));

      if (!paydown) throw new TRPCError({ code: "NOT_FOUND" });

      const distributions = await db
        .select()
        .from(partialPaydownDistributions)
        .where(eq(partialPaydownDistributions.paydownId, input.id));

      return { ...paydown, distributions };
    }),

  // ── Preview distribution before committing ────────────────────────────────
  preview: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      paydownAmount: z.number().positive(),
      outstandingInterest: z.number().min(0).default(0),
      outstandingFees: z.number().min(0).default(0),
      allocationOrder: z.enum(["interest_fees_principal", "principal_first"]).default("interest_fees_principal"),
      distributionMethod: z.enum(["pro_rata", "waterfall"]).default("pro_rata"),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Load loan to get current principal balance
      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));

      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const currentBalance = parseFloat(String(loan.principalBalance ?? "0"));

      const validation = validatePartialPaydown({
        paydownAmount: input.paydownAmount,
        currentPrincipalBalance: currentBalance,
        paydownDate: new Date(),
      });
      if (!validation.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.reason });
      }

      // Allocate
      const allocation = allocatePaydown({
        paydownAmount: input.paydownAmount,
        outstandingInterest: input.outstandingInterest,
        outstandingFees: input.outstandingFees,
        allocationOrder: input.allocationOrder,
      });

      const newPrincipalBalance = computeNewPrincipalBalance(currentBalance, allocation.principalReduction);

      // Load syndication participants for this loan
      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.loanId, input.loanId),
          eq(syndicationParticipants.tenantId, tenantId)
        ));

      let distributions: ReturnType<typeof calculateProRataDistributions> = [];

      if (participants.length > 0) {
        const totalParticipation = participants.reduce((s, p) => s + parseFloat(String(p.participationPct ?? "0")), 0);

        if (input.distributionMethod === "pro_rata") {
          const investorPositions: InvestorPosition[] = participants.map(p => ({
            investorName: p.lenderName ?? "Unknown",
            positionBalance: parseFloat(String(p.commitmentAmount ?? "0")),
            participationPct: totalParticipation > 0
              ? (parseFloat(String(p.participationPct ?? "0")) / totalParticipation) * 100
              : 0,
            syndicationParticipantId: p.id,
          }));
          distributions = calculateProRataDistributions({
            principalReduction: allocation.principalReduction,
            interestApplied: allocation.interestApplied,
            investors: investorPositions,
          });
        } else {
          // Waterfall: treat participants as tiers ordered by their position
          const tiers: WaterfallTier[] = participants.map(p => ({
            tierName: p.lenderName ?? "Unknown",
            investorName: p.lenderName ?? "Unknown",
            maxAmount: parseFloat(String(p.commitmentAmount ?? "0")),
            positionBalance: parseFloat(String(p.commitmentAmount ?? "0")),
            syndicationParticipantId: p.id,
          }));
          distributions = calculateWaterfallDistributions({
            principalReduction: allocation.principalReduction,
            tiers,
          });
        }
      }

      return {
        allocation,
        newPrincipalBalance,
        distributions,
        participantCount: participants.length,
      };
    }),

  // ── Create and process a paydown ──────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      paydownAmount: z.number().positive(),
      outstandingInterest: z.number().min(0).default(0),
      outstandingFees: z.number().min(0).default(0),
      allocationOrder: z.enum(["interest_fees_principal", "principal_first"]).default("interest_fees_principal"),
      distributionMethod: z.enum(["pro_rata", "waterfall"]).default("pro_rata"),
      paydownDate: z.string(), // ISO date
      source: z.enum(["manual", "ach", "wire"]).default("manual"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Load loan
      const [loan] = await db
        .select()
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));

      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found" });

      const currentBalance = parseFloat(String(loan.principalBalance ?? "0"));

      const validation = validatePartialPaydown({
        paydownAmount: input.paydownAmount,
        currentPrincipalBalance: currentBalance,
        paydownDate: new Date(input.paydownDate),
      });
      if (!validation.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.reason });
      }

      // Allocate
      const allocation = allocatePaydown({
        paydownAmount: input.paydownAmount,
        outstandingInterest: input.outstandingInterest,
        outstandingFees: input.outstandingFees,
        allocationOrder: input.allocationOrder,
      });

      const newPrincipalBalance = computeNewPrincipalBalance(currentBalance, allocation.principalReduction);

      // Insert paydown record
      const [result] = await db.insert(partialPaydowns).values({
        tenantId,
        loanId: input.loanId,
        paydownAmount: String(input.paydownAmount),
        principalReduction: String(allocation.principalReduction),
        interestApplied: String(allocation.interestApplied),
        feesApplied: String(allocation.feesApplied),
        newPrincipalBalance: String(newPrincipalBalance),
        paydownDate: input.paydownDate,
        source: input.source,
        status: "processing",
        distributionMethod: input.distributionMethod,
        notes: input.notes ?? null,
        createdBy: ctx.user.id,
      });

      const paydownId = (result as any).insertId;

      // Load participants and create distributions
      const participants = await db
        .select()
        .from(syndicationParticipants)
        .where(and(
          eq(syndicationParticipants.loanId, input.loanId),
          eq(syndicationParticipants.tenantId, tenantId)
        ));

      if (participants.length > 0) {
        const totalParticipation = participants.reduce((s, p) => s + parseFloat(String(p.participationPct ?? "0")), 0);
        let distLines: ReturnType<typeof calculateProRataDistributions> = [];

        if (input.distributionMethod === "pro_rata") {
          const investorPositions: InvestorPosition[] = participants.map(p => ({
            investorName: p.lenderName ?? "Unknown",
            positionBalance: parseFloat(String(p.commitmentAmount ?? "0")),
            participationPct: totalParticipation > 0
              ? (parseFloat(String(p.participationPct ?? "0")) / totalParticipation) * 100
              : 0,
            syndicationParticipantId: p.id,
          }));
          distLines = calculateProRataDistributions({
            principalReduction: allocation.principalReduction,
            interestApplied: allocation.interestApplied,
            investors: investorPositions,
          });
        } else {
          const tiers: WaterfallTier[] = participants.map(p => ({
            tierName: p.lenderName ?? "Unknown",
            investorName: p.lenderName ?? "Unknown",
            maxAmount: parseFloat(String(p.commitmentAmount ?? "0")),
            positionBalance: parseFloat(String(p.commitmentAmount ?? "0")),
          }));
          distLines = calculateWaterfallDistributions({
            principalReduction: allocation.principalReduction,
            tiers,
          });
        }

        // Bulk insert distributions
        for (const line of distLines) {
          await db.insert(partialPaydownDistributions).values({
            tenantId,
            paydownId,
            investorName: line.investorName,
            investorId: line.investorId ?? null,
            syndicationParticipantId: line.syndicationParticipantId ?? null,
            participationPct: String(line.participationPct),
            distributionAmount: String(line.distributionAmount),
            principalReturn: String(line.principalReturn),
            interestReturn: String(line.interestReturn),
            newPositionBalance: String(line.newPositionBalance),
            status: "pending",
          });
        }
      }

      // Update loan principal balance
      await db.update(loans)
        .set({ principalBalance: String(newPrincipalBalance), updatedAt: new Date() })
        .where(eq(loans.id, input.loanId));

      // Mark paydown as completed
      await db.update(partialPaydowns)
        .set({ status: "completed", distributedAt: new Date() })
        .where(eq(partialPaydowns.id, paydownId));

      return { id: paydownId, newPrincipalBalance };
    }),

  // ── Mark a distribution line as paid ─────────────────────────────────────
  markDistributionPaid: protectedProcedure
    .input(z.object({ distributionId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      await db.update(partialPaydownDistributions)
        .set({ status: "paid", paidAt: new Date() })
        .where(and(
          eq(partialPaydownDistributions.id, input.distributionId),
          eq(partialPaydownDistributions.tenantId, tenantId)
        ));

      return { success: true };
    }),
});
