/**
 * Feature 6: Power of Sale / Foreclosure Module — tRPC Router
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq, and, desc, inArray } from "drizzle-orm";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  posCases,
  posMilestones,
  posDocuments,
  loans,
} from "../../drizzle/schema";
import {
  validateStageTransition,
  calculateRedemptionDeadline,
  calculateNetRecovery,
  getJurisdictionDefaults,
  type PosStage,
} from "../services/posService";

const POS_STAGE_VALUES = [
  "notice_of_default",
  "demand_letter",
  "legal_filing",
  "court_proceedings",
  "sale_scheduled",
  "sold",
  "redeemed",
  "dismissed",
] as const;

export const posRouter = router({
  // ── List all POS cases for a tenant ───────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      stage: z.enum(POS_STAGE_VALUES).optional(),
      loanId: z.number().int().positive().optional(),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const rows = await db
        .select()
        .from(posCases)
        .where(and(
          eq(posCases.tenantId, tenantId),
          input.stage ? eq(posCases.stage, input.stage) : undefined,
          input.loanId ? eq(posCases.loanId, input.loanId) : undefined,
        ))
        .orderBy(desc(posCases.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return rows;
    }),

  // ── Get single POS case with milestones and documents ─────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const [posCase] = await db
        .select()
        .from(posCases)
        .where(and(eq(posCases.id, input.id), eq(posCases.tenantId, tenantId)));

      if (!posCase) throw new TRPCError({ code: "NOT_FOUND" });

      const milestones = await db
        .select()
        .from(posMilestones)
        .where(eq(posMilestones.caseId, input.id))
        .orderBy(desc(posMilestones.completedDate));

      const documents = await db
        .select()
        .from(posDocuments)
        .where(eq(posDocuments.caseId, input.id))
        .orderBy(desc(posDocuments.createdAt));

      return { ...posCase, milestones, documents };
    }),

  // ── Get jurisdiction defaults ──────────────────────────────────────────────
  getJurisdictionDefaults: protectedProcedure
    .input(z.object({
      jurisdiction: z.enum(["CA", "US"]),
      province: z.string().optional(),
    }))
    .query(({ input }) => {
      return getJurisdictionDefaults(input.jurisdiction, input.province);
    }),

  // ── Create a new POS case ─────────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      caseType: z.enum(["power_of_sale", "foreclosure", "deed_in_lieu"]).default("power_of_sale"),
      jurisdiction: z.enum(["CA", "US"]).default("CA"),
      province: z.string().optional(),
      state: z.string().optional(),
      noticeOfDefaultDate: z.string().optional(), // ISO date
      redemptionPeriodDays: z.number().int().min(1).default(35),
      assignedLawyerName: z.string().optional(),
      assignedLawyerEmail: z.string().email().optional(),
      assignedLawyerPhone: z.string().optional(),
      lawFirm: z.string().optional(),
      totalOutstanding: z.number().positive().optional(),
      estimatedRecovery: z.number().positive().optional(),
      notes: z.string().optional(),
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

      // Calculate redemption deadline
      let redemptionDeadline: string | undefined;
      if (input.noticeOfDefaultDate) {
        const deadline = calculateRedemptionDeadline(
          new Date(input.noticeOfDefaultDate),
          input.redemptionPeriodDays
        );
        redemptionDeadline = deadline.toISOString().split("T")[0];
      }

      const [result] = await db.insert(posCases).values({
        tenantId,
        loanId: input.loanId,
        caseType: input.caseType,
        stage: "notice_of_default",
        jurisdiction: input.jurisdiction,
        province: input.province ?? null,
        state: input.state ?? null,
        noticeOfDefaultDate: input.noticeOfDefaultDate ?? null,
        redemptionPeriodDays: input.redemptionPeriodDays,
        redemptionDeadline: redemptionDeadline ?? null,
        assignedLawyerName: input.assignedLawyerName ?? null,
        assignedLawyerEmail: input.assignedLawyerEmail ?? null,
        assignedLawyerPhone: input.assignedLawyerPhone ?? null,
        lawFirm: input.lawFirm ?? null,
        totalOutstanding: input.totalOutstanding ? String(input.totalOutstanding) : null,
        estimatedRecovery: input.estimatedRecovery ? String(input.estimatedRecovery) : null,
        notes: input.notes ?? null,
        createdBy: ctx.user.id,
      });

      const caseId = (result as any).insertId;

      // Update loan status to foreclosure
      await db.update(loans)
        .set({ status: "foreclosure", updatedAt: new Date() })
        .where(eq(loans.id, input.loanId));

      return { id: caseId };
    }),

  // ── Advance stage ─────────────────────────────────────────────────────────
  advanceStage: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      targetStage: z.enum(POS_STAGE_VALUES),
      notes: z.string().optional(),
      salePrice: z.number().positive().optional(),
      saleDate: z.string().optional(),
      legalCosts: z.number().min(0).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const [posCase] = await db
        .select()
        .from(posCases)
        .where(and(eq(posCases.id, input.id), eq(posCases.tenantId, tenantId)));

      if (!posCase) throw new TRPCError({ code: "NOT_FOUND" });

      const transition = validateStageTransition(
        posCase.stage as PosStage,
        input.targetStage as PosStage
      );

      if (!transition.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: transition.reason });
      }

      // Calculate net recovery if sale is being recorded
      let netRecovery: string | undefined;
      let outcome: string | undefined;

      if (input.targetStage === "sold" && input.salePrice) {
        const legalCosts = input.legalCosts ?? 0;
        const totalOutstanding = parseFloat(String(posCase.totalOutstanding ?? "0"));
        const recovery = calculateNetRecovery({
          salePrice: input.salePrice,
          legalCosts,
          totalOutstanding,
        });
        netRecovery = String(recovery.netRecovery);
        outcome = "sold";
      } else if (input.targetStage === "redeemed") {
        outcome = "redeemed";
      } else if (input.targetStage === "dismissed") {
        outcome = "dismissed";
      } else {
        outcome = "in_progress";
      }

      await db.update(posCases)
        .set({
          stage: input.targetStage,
          outcome: outcome ?? null,
          salePrice: input.salePrice ? String(input.salePrice) : undefined,
          saleDate: input.saleDate ?? undefined,
          legalCosts: input.legalCosts ? String(input.legalCosts) : undefined,
          netRecovery: netRecovery ?? undefined,
          notes: input.notes ? input.notes : posCase.notes,
          updatedAt: new Date(),
        })
        .where(eq(posCases.id, input.id));

      return { success: true, stage: input.targetStage };
    }),

  // ── Add milestone ─────────────────────────────────────────────────────────
  addMilestone: protectedProcedure
    .input(z.object({
      caseId: z.number().int().positive(),
      milestone: z.string().min(1).max(100),
      completedDate: z.string(), // ISO date
      notes: z.string().optional(),
      documentUrl: z.string().url().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;

      const [result] = await db.insert(posMilestones).values({
        tenantId,
        caseId: input.caseId,
        milestone: input.milestone,
        completedDate: input.completedDate,
        completedBy: ctx.user.id,
        notes: input.notes ?? null,
        documentUrl: input.documentUrl ?? null,
      });

      return { id: (result as any).insertId };
    }),

  // ── Summary stats ─────────────────────────────────────────────────────────
  summary: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId ?? ctx.user.id;

    const cases = await db
      .select()
      .from(posCases)
      .where(eq(posCases.tenantId, tenantId));

    const total = cases.length;
    const active = cases.filter(c => !["sold", "redeemed", "dismissed"].includes(c.stage)).length;
    const sold = cases.filter(c => c.stage === "sold").length;
    const redeemed = cases.filter(c => c.stage === "redeemed").length;
    const totalRecovered = cases
      .filter(c => c.netRecovery)
      .reduce((s, c) => s + parseFloat(String(c.netRecovery ?? "0")), 0);

    return { total, active, sold, redeemed, totalRecovered };
  }),
});
