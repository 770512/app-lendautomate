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
  trancheCapitalCalls,
  trancheCapitalCallResponses,
  loans,
  borrowerActivityLog,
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
import {
  buildInvestorReceipt,
  groupPaymentsByInvestor,
  type InvestorPaymentShare,
} from "../services/trancheNotificationService";
import {
  buildBulkCapitalCallRecords,
  validateBulkCallInput,
  summarizeBulkCallResult,
} from "../services/bulkCapitalCallService";
import { sendEmail } from "../_core/email";
import {
  detectCapitalCallTrigger,
  computeCapitalCallSummary,
  validateCapitalCallResponse,
} from "../services/capitalCallService";
import {
  buildCapitalCallNotices,
} from "../services/capitalCallEmailService";
import {
  buildBulkReminderNotices,
} from "../services/capitalCallBulkReminderService";

const PAYMENT_TYPE_VALUES = ["interest_only", "amortizing", "bullet"] as const;

export const tranchesRouter = router({
  // ── List tranches for a loan ───────────────────────────────────────────────
  listByLoan: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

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

      // ── Dispatch waterfall email receipts to each investor ─────────────────────
      try {
        // Fetch investor details for all tranches in this loan
        const investorRows = await db
          .select()
          .from(trancheInvestors)
          .where(eq(trancheInvestors.tenantId, tenantId));

        // Fetch loan details for loan number
        const [loanRow] = await db.select().from(loans).where(eq(loans.id, input.loanId));
        const loanNumber = (loanRow as any)?.loanNumber ?? `LN-${input.loanId}`;

        // Build shares for each investor-tranche combination
        const shares: InvestorPaymentShare[] = [];
        for (let i = 0; i < tranches.length; i++) {
          const tranche = tranches[i];
          const dist = waterfall.distributions[i];
          if (!dist || dist.amount === 0) continue;

          const investors = investorRows.filter(inv => inv.trancheId === tranche.id);
          const totalFunded = investors.reduce((s, inv) => s + parseFloat(String(inv.allocationAmount ?? "0")), 0);

          for (const inv of investors) {
            if (!inv.investorEmail) continue;
            const funded = parseFloat(String(inv.allocationAmount ?? "0"));
            const ratio = totalFunded > 0 ? funded / totalFunded : 0;
            shares.push({
              investorId: inv.investorId ?? inv.id,
              investorName: inv.investorName ?? "Investor",
              investorEmail: inv.investorEmail,
              trancheId: tranche.id,
              trancheName: tranche.trancheLabel,
              loanId: input.loanId,
              loanNumber,
              fundedAmount: funded,
              principalShare: 0, // interest_only tranche
              interestShare: dist.amount * ratio,
              totalShare: dist.amount * ratio,
              paymentDate: input.paymentDate,
              tenantName: (ctx.user as any).tenantName ?? "Your Lender",
            });
          }
        }

        const groups = groupPaymentsByInvestor(shares);
        for (const [, investorShares] of groups) {
          for (const share of investorShares) {
            const receipt = buildInvestorReceipt(share);
            void sendEmail({ to: receipt.to, subject: receipt.subject, html: receipt.html });
          }
        }
      } catch (err) {
        console.error(`[Tranches] Failed to send payment notifications:`, err);
      }

      // Write activity log entry for the borrower portal
      const fmtAmount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(input.totalPaymentAmount);
      await db.insert(borrowerActivityLog).values({
        loanId: input.loanId,
        tenantId,
        eventType: "payment_recorded",
        description: `A payment of ${fmtAmount} was recorded on your loan`,
      }).catch(() => {/* non-critical */});

      return { ids: insertedIds, waterfall };
    }),

  // ── Capital Calls: detect under-funded tranches ──────────────────────────
  detectCapitalCalls: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive().optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const conditions: any[] = [eq(loanTranches.tenantId, tenantId)];
      if (input.loanId) conditions.push(eq(loanTranches.loanId, input.loanId));
      const tranches = await db.select().from(loanTranches).where(and(...conditions));
      // Fetch funded amounts from tranche_investors for each tranche
      const investorRows = tranches.length > 0
        ? await db.select().from(trancheInvestors).where(eq(trancheInvestors.tenantId, tenantId))
        : [];
      return tranches
        .map(t => {
          const investors = investorRows.filter(i => i.trancheId === t.id);
          const funded = investors.reduce((s, i) => s + Number(i.allocationAmount ?? 0), 0);
          const committed = Number(t.principalAmount);
          return {
            tranche: t,
            funded,
            committed,
            trigger: detectCapitalCallTrigger({
              trancheId: t.id, loanId: t.loanId, tenantId,
              committedAmount: committed,
              fundedAmount: funded,
              investorCount: investors.length,
            }),
          };
        })
        .filter(r => r.trigger.shouldTrigger)
        .map(r => ({
          trancheId: r.tranche.id, loanId: r.tranche.loanId,
          trancheName: r.tranche.trancheLabel,
          shortfall: r.trigger.shortfall,
          committed: r.committed,
          funded: r.funded,
        }));
    }),

  // ── Capital Calls: list for a tranche / loan ──────────────────────────────
  listCapitalCalls: protectedProcedure
    .input(z.object({
      trancheId: z.number().int().positive().optional(),
      loanId: z.number().int().positive().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const conditions: any[] = [eq(trancheCapitalCalls.tenantId, tenantId)];
      if (input.trancheId) conditions.push(eq(trancheCapitalCalls.trancheId, input.trancheId));
      if (input.loanId) conditions.push(eq(trancheCapitalCalls.loanId, input.loanId));
      return db.select().from(trancheCapitalCalls).where(and(...conditions)).orderBy(desc(trancheCapitalCalls.issuedAt));
    }),

  // ── Capital Calls: create ─────────────────────────────────────────────────
  createCapitalCall: protectedProcedure
    .input(z.object({
      trancheId: z.number().int().positive(),
      loanId: z.number().int().positive(),
      amountCalled: z.number().positive(),
      dueDate: z.string(),
      notes: z.string().optional(),
      /** Frontend origin (window.location.origin) used to build the investor portal deep-link */
      origin: z.string().url().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const ts = Date.now().toString(36).toUpperCase();
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      const referenceCode = `CC-${input.trancheId}-${ts}-${rand}`;
      const [result] = await db.insert(trancheCapitalCalls).values({
        tenantId, trancheId: input.trancheId, loanId: input.loanId,
        referenceCode, amountCalled: String(input.amountCalled),
        status: "pending", dueDate: input.dueDate,
        issuedBy: ctx.user.id, issuedAt: Date.now(),
        notes: input.notes ?? null,
      });
      const callId = (result as any).insertId;

      // ── Dispatch capital call notices to tranche investors ──────────────────
      try {
        const investors = await db
          .select()
          .from(trancheInvestors)
          .where(
            and(
              eq(trancheInvestors.trancheId, input.trancheId),
              eq(trancheInvestors.tenantId, tenantId)
            )
          );
        const [loanRow] = await db
          .select()
          .from(loans)
          .where(eq(loans.id, input.loanId));
        const loanNumber = (loanRow as any)?.loanNumber ?? `LN-${input.loanId}`;
        const [trancheRow] = await db
          .select()
          .from(loanTranches)
          .where(eq(loanTranches.id, input.trancheId));
        const trancheName = trancheRow?.trancheLabel ?? `Tranche #${input.trancheId}`;
        const notices = buildCapitalCallNotices(
          investors,
          {
            trancheName,
            loanNumber,
            referenceCode,
            amountCalled: input.amountCalled,
            dueDate: input.dueDate,
            notes: input.notes ?? null,
            tenantName: (ctx.user as any).tenantName ?? "Your Lender",
          },
          input.origin ?? null,
          callId ?? null
        );
        for (const notice of notices) {
          void sendEmail({ to: notice.to, subject: notice.subject, html: notice.html });
        }
        console.log(`[CapitalCall] Dispatched ${notices.length} investor notice(s) for call ${referenceCode}`);
      } catch (err) {
        console.error(`[CapitalCall] Failed to send investor notices:`, err);
      }

      return { id: callId, referenceCode };
    }),

  // ── Capital Calls: get responses ──────────────────────────────────────────
  getCapitalCallResponses: protectedProcedure
    .input(z.object({ capitalCallId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      return db.select().from(trancheCapitalCallResponses)
        .where(and(eq(trancheCapitalCallResponses.capitalCallId, input.capitalCallId), eq(trancheCapitalCallResponses.tenantId, tenantId)))
        .orderBy(asc(trancheCapitalCallResponses.createdAt));
    }),

  // ── Capital Calls: record investor response ───────────────────────────────
  recordCapitalCallResponse: protectedProcedure
    .input(z.object({
      capitalCallId: z.number().int().positive(),
      investorId: z.number().int().positive(),
      decision: z.enum(["accepted", "declined", "partial"]),
      amountCommitted: z.number().min(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [callRow] = await db.select().from(trancheCapitalCalls)
        .where(and(eq(trancheCapitalCalls.id, input.capitalCallId), eq(trancheCapitalCalls.tenantId, tenantId)));
      if (!callRow) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call not found" });
      const validation = validateCapitalCallResponse({
        decision: input.decision, amountCommitted: input.amountCommitted,
        calledAmount: Number(callRow.amountCalled),
      });
      if (!validation.valid) throw new TRPCError({ code: "BAD_REQUEST", message: validation.errors.join("; ") });
      const existing = await db.select().from(trancheCapitalCallResponses)
        .where(and(eq(trancheCapitalCallResponses.capitalCallId, input.capitalCallId), eq(trancheCapitalCallResponses.investorId, input.investorId)));
      if (existing.length > 0) {
        await db.update(trancheCapitalCallResponses)
          .set({ decision: input.decision, amountCommitted: String(input.amountCommitted), respondedAt: Date.now(), notes: input.notes ?? null })
          .where(eq(trancheCapitalCallResponses.id, existing[0]!.id));
      } else {
        await db.insert(trancheCapitalCallResponses).values({
          tenantId, capitalCallId: input.capitalCallId, investorId: input.investorId,
          decision: input.decision, amountCommitted: String(input.amountCommitted),
          respondedAt: Date.now(), notes: input.notes ?? null,
        });
      }
      const allResponses = await db.select().from(trancheCapitalCallResponses)
        .where(eq(trancheCapitalCallResponses.capitalCallId, input.capitalCallId));
      const summary = computeCapitalCallSummary(Number(callRow.amountCalled),
        allResponses.map(r => ({ investorId: r.investorId, decision: r.decision as any, amountCommitted: Number(r.amountCommitted) })));
      await db.update(trancheCapitalCalls)
        .set({ status: summary.status === "unfunded" ? "pending" : summary.status, totalCommitted: String(summary.totalCommitted), shortfallRemaining: String(summary.shortfallRemaining) })
        .where(eq(trancheCapitalCalls.id, input.capitalCallId));
      return { success: true, summary };
    }),

  // ── Capital Calls: send bulk reminder to non-responding investors ──────────
  sendBulkReminder: protectedProcedure
    .input(z.object({
      capitalCallId: z.number().int().positive(),
      /** Frontend origin for deep-link CTA in reminder emails */
      origin: z.string().url().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Fetch the capital call
      const [call] = await db.select().from(trancheCapitalCalls)
        .where(and(eq(trancheCapitalCalls.id, input.capitalCallId), eq(trancheCapitalCalls.tenantId, tenantId)));
      if (!call) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call not found" });

      // Fetch all investors in the tranche
      const investors = await db.select().from(trancheInvestors)
        .where(and(eq(trancheInvestors.trancheId, call.trancheId), eq(trancheInvestors.tenantId, tenantId)));

      // Fetch who has already responded
      const responses = await db.select({ investorId: trancheCapitalCallResponses.investorId })
        .from(trancheCapitalCallResponses)
        .where(eq(trancheCapitalCallResponses.capitalCallId, input.capitalCallId));
      const respondedIds = new Set(responses.map(r => r.investorId));

      // Fetch supporting data for email
      const [loanRow] = await db.select().from(loans).where(eq(loans.id, call.loanId));
      const [trancheRow] = await db.select().from(loanTranches).where(eq(loanTranches.id, call.trancheId));

      const notices = buildBulkReminderNotices({
        investors: investors.map(i => ({
          id: i.id,
          investorName: i.investorName,
          investorEmail: i.investorEmail ?? null,
        })),
        respondedInvestorIds: respondedIds,
        shared: {
          trancheName: trancheRow?.trancheLabel ?? `Tranche #${call.trancheId}`,
          loanNumber: (loanRow as any)?.loanNumber ?? `LN-${call.loanId}`,
          referenceCode: call.referenceCode,
          amountCalled: Number(call.amountCalled),
          dueDate: call.dueDate ?? "",
          notes: call.notes ?? null,
          tenantName: (ctx.user as any).tenantName ?? "Your Lender",
        },
        portalBaseUrl: input.origin ?? null,
        callId: input.capitalCallId,
      });

      for (const notice of notices) {
        void sendEmail({ to: notice.to, subject: notice.subject, html: notice.html });
      }

      // Record the reminder timestamp on the call
      await db.update(trancheCapitalCalls)
        .set({ lastRemindedAt: Date.now() })
        .where(eq(trancheCapitalCalls.id, input.capitalCallId));

      return { sent: notices.length, skipped: investors.length - notices.length };
    }),

  // ── Bulk Capital Call Issuance ─────────────────────────────────────────────
  bulkIssueCapitalCalls: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      amountCalled: z.number().positive(),
      dueDate: z.string().min(1),
      notes: z.string().optional(),
      origin: z.string().url().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Fetch all tranches for this loan
      const tranches = await db
        .select({
          id: loanTranches.id,
          trancheLabel: loanTranches.trancheLabel,
          status: loanTranches.status,
          loanId: loanTranches.loanId,
          tenantId: loanTranches.tenantId,
        })
        .from(loanTranches)
        .where(and(eq(loanTranches.loanId, input.loanId), eq(loanTranches.tenantId, tenantId)));

      const validation = validateBulkCallInput(tranches, {
        loanId: input.loanId,
        tenantId,
        issuedBy: ctx.user.id,
        amountCalled: input.amountCalled,
        dueDate: input.dueDate,
        notes: input.notes,
      });
      if (!validation.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.error });
      }

      const records = buildBulkCapitalCallRecords(tranches, {
        loanId: input.loanId,
        tenantId,
        issuedBy: ctx.user.id,
        amountCalled: input.amountCalled,
        dueDate: input.dueDate,
        notes: input.notes,
      });

      // Insert all records
      const insertedIds: number[] = [];
      for (const record of records) {
        const [result] = await db.insert(trancheCapitalCalls).values({
          tenantId: record.tenantId,
          trancheId: record.trancheId,
          loanId: record.loanId,
          referenceCode: record.referenceCode,
          amountCalled: record.amountCalled,
          status: record.status,
          dueDate: record.dueDate,
          issuedBy: record.issuedBy,
          issuedAt: record.issuedAt,
          notes: record.notes ?? null,
        });
        const callId = (result as any).insertId;
        insertedIds.push(callId);

        // Dispatch investor notices for this tranche
        try {
          const investors = await db
            .select()
            .from(trancheInvestors)
            .where(and(eq(trancheInvestors.trancheId, record.trancheId), eq(trancheInvestors.tenantId, tenantId)));
          const [loanRow] = await db.select().from(loans).where(eq(loans.id, input.loanId));
          const loanNumber = (loanRow as any)?.loanNumber ?? `LN-${input.loanId}`;
          const notices = buildCapitalCallNotices(
            investors,
            {
              trancheName: record.trancheLabel,
              loanNumber,
              referenceCode: record.referenceCode,
              amountCalled: input.amountCalled,
              dueDate: input.dueDate,
              notes: input.notes ?? null,
              tenantName: (ctx.user as any).tenantName ?? "Your Lender",
            },
            input.origin ?? null,
            callId ?? null
          );
          for (const notice of notices) {
            void sendEmail({ to: notice.to, subject: notice.subject, html: notice.html });
          }
        } catch (err) {
          console.error(`[BulkCapitalCall] Failed to send notices for tranche ${record.trancheId}:`, err);
        }
      }

      const summary = summarizeBulkCallResult(records, tranches.length);
      return { ...summary, callIds: insertedIds };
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
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      return db
        .select()
        .from(tranchePayments)
        .where(and(eq(tranchePayments.loanId, input.loanId), eq(tranchePayments.tenantId, tenantId)))
        .orderBy(desc(tranchePayments.paymentDate))
        .limit(input.limit);
    }),
});
