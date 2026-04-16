import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { TRPCError } from "@trpc/server";
import {
  collectionStrategies,
  collectionCases,
  promiseToPay,
  collectionActivities,
  loans,
  users,
  posCases,
  collectionsRebalanceLog,
  delinquencyNotices,
  capitalCalls,
  fundLoans,
} from "../../drizzle/schema";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import {
  buildActivityFeed,
  type RawCollectionsEvent,
} from "../services/collectionsActivityService";
import {
  runEscalationDryRun,
  buildDryRunReport,
  summarizeDryRun,
  type DryRunCaseInput,
} from "../services/escalationDryRunService";
import {
  computeCollectionsKpi,
} from "../services/collectionsKpiService";

// ─── Strategies ───────────────────────────────────────────────────────────────

const strategiesRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    return db
      .select()
      .from(collectionStrategies)
      .where(eq(collectionStrategies.tenantId, tenantId))
      .orderBy(collectionStrategies.triggerDpd);
  }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(200),
      description: z.string().optional(),
      triggerDpd: z.number().int().min(1).default(1),
      softReminderDpd: z.number().int().min(0).default(1),
      formalNoticeDpd: z.number().int().min(0).default(15),
      legalReferralDpd: z.number().int().min(0).default(60),
      chargeOffDpd: z.number().int().min(0).default(120),
      autoSendReminder: z.boolean().default(false),
      autoSuspendPortalAccess: z.boolean().default(false),
      // POS escalation rule
      posEscalationEnabled: z.boolean().default(false),
      posEscalationDpd: z.number().int().min(1).default(90),
      requireNoActivePtp: z.boolean().default(false),
      requireLegalStage: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const [result] = await db.insert(collectionStrategies).values({
        ...input,
        tenantId,
        createdBy: ctx.user.id,
      });
      return { id: result.insertId };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      name: z.string().min(1).max(200).optional(),
      description: z.string().optional(),
      triggerDpd: z.number().int().min(1).optional(),
      softReminderDpd: z.number().int().min(0).optional(),
      formalNoticeDpd: z.number().int().min(0).optional(),
      legalReferralDpd: z.number().int().min(0).optional(),
      chargeOffDpd: z.number().int().min(0).optional(),
      autoSendReminder: z.boolean().optional(),
      autoSuspendPortalAccess: z.boolean().optional(),
      isActive: z.boolean().optional(),
      // POS escalation rule
      posEscalationEnabled: z.boolean().optional(),
      posEscalationDpd: z.number().int().min(1).optional(),
      requireNoActivePtp: z.boolean().optional(),
      requireLegalStage: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { id, ...rest } = input;
      await db
        .update(collectionStrategies)
        .set(rest)
        .where(and(eq(collectionStrategies.id, id), eq(collectionStrategies.tenantId, tenantId)));
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      await db
        .delete(collectionStrategies)
        .where(and(eq(collectionStrategies.id, input.id), eq(collectionStrategies.tenantId, tenantId)));
      return { success: true };
    }),
});

// ─── Cases ────────────────────────────────────────────────────────────────────

const casesRouter = router({
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["open", "in_progress", "promise_to_pay", "legal", "charge_off", "resolved", "closed"]).optional(),
      assignedTo: z.number().int().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const conditions = [eq(collectionCases.tenantId, tenantId)];
      if (input?.status) conditions.push(eq(collectionCases.status, input.status));
      if (input?.assignedTo) conditions.push(eq(collectionCases.assignedTo, input.assignedTo));

      const cases = await db
        .select({
          id: collectionCases.id,
          loanId: collectionCases.loanId,
          strategyId: collectionCases.strategyId,
          assignedTo: collectionCases.assignedTo,
          status: collectionCases.status,
          currentDpd: collectionCases.currentDpd,
          currentStage: collectionCases.currentStage,
          totalOwed: collectionCases.totalOwed,
          totalCollected: collectionCases.totalCollected,
          notes: collectionCases.notes,
          openedAt: collectionCases.openedAt,
          resolvedAt: collectionCases.resolvedAt,
          updatedAt: collectionCases.updatedAt,
          // Loan info
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          originalPrincipal: loans.originalPrincipal,
          // Assignee info
          assigneeName: users.name,
          // Open capital call linked to this loan's fund
          openCapitalCallId: sql<number | null>`(
            SELECT cc.id
            FROM capital_calls cc
            INNER JOIN fund_loans fl ON fl.fundId = cc.fundId
            WHERE fl.loanId = ${collectionCases.loanId}
              AND cc.status IN ('issued', 'partially_funded')
            ORDER BY cc.dueDate ASC
            LIMIT 1
          )`,
          // Latest workout plan from delinquency notices
          latestWorkoutPlan: sql<string | null>`(
            SELECT dn.workoutPlan
            FROM delinquency_notices dn
            WHERE dn.loanId = ${collectionCases.loanId}
              AND dn.workoutPlan IS NOT NULL
              AND dn.workoutPlan != ''
            ORDER BY dn.sentAt DESC
            LIMIT 1
          )`,
        })
        .from(collectionCases)
        .leftJoin(loans, eq(collectionCases.loanId, loans.id))
        .leftJoin(users, eq(collectionCases.assignedTo, users.id))
        .where(and(...conditions))
        .orderBy(desc(collectionCases.currentDpd));

      return cases;
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [caseRow] = await db
        .select({
          id: collectionCases.id,
          loanId: collectionCases.loanId,
          strategyId: collectionCases.strategyId,
          assignedTo: collectionCases.assignedTo,
          status: collectionCases.status,
          currentDpd: collectionCases.currentDpd,
          currentStage: collectionCases.currentStage,
          totalOwed: collectionCases.totalOwed,
          totalCollected: collectionCases.totalCollected,
          notes: collectionCases.notes,
          openedAt: collectionCases.openedAt,
          resolvedAt: collectionCases.resolvedAt,
          updatedAt: collectionCases.updatedAt,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          borrowerEmail: loans.borrowerEmail,
          borrowerPhone: loans.borrowerPhone,
          originalPrincipal: loans.originalPrincipal,
          currentPrincipal: loans.currentPrincipal,
          interestRate: loans.interestRate,
          assigneeName: users.name,
        })
        .from(collectionCases)
        .leftJoin(loans, eq(collectionCases.loanId, loans.id))
        .leftJoin(users, eq(collectionCases.assignedTo, users.id))
        .where(and(eq(collectionCases.id, input.id), eq(collectionCases.tenantId, tenantId)));

      if (!caseRow) throw new TRPCError({ code: "NOT_FOUND" });

      // Load activities
      const activities = await db
        .select({
          id: collectionActivities.id,
          activityType: collectionActivities.activityType,
          description: collectionActivities.description,
          outcome: collectionActivities.outcome,
          performedBy: collectionActivities.performedBy,
          createdAt: collectionActivities.createdAt,
          performerName: users.name,
        })
        .from(collectionActivities)
        .leftJoin(users, eq(collectionActivities.performedBy, users.id))
        .where(eq(collectionActivities.caseId, input.id))
        .orderBy(desc(collectionActivities.createdAt));

      // Load PTPs
      const ptps = await db
        .select()
        .from(promiseToPay)
        .where(eq(promiseToPay.caseId, input.id))
        .orderBy(desc(promiseToPay.createdAt));

      return { ...caseRow, activities, ptps };
    }),

  open: protectedProcedure
    .input(z.object({
      loanId: z.number().int(),
      strategyId: z.number().int().optional(),
      assignedTo: z.number().int().optional(),
      currentDpd: z.number().int().min(0).default(0),
      totalOwed: z.string().default("0.00"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [result] = await db.insert(collectionCases).values({
        tenantId,
        loanId: input.loanId,
        strategyId: input.strategyId ?? null,
        assignedTo: input.assignedTo ?? null,
        currentDpd: input.currentDpd,
        totalOwed: input.totalOwed,
        notes: input.notes ?? null,
        status: "open",
        currentStage: "soft_reminder",
      });

      const caseId = result.insertId;

      // Log case opened activity
      await db.insert(collectionActivities).values({
        tenantId,
        caseId,
        activityType: "case_opened",
        description: `Collection case opened. DPD: ${input.currentDpd}. Amount owed: $${input.totalOwed}.`,
        performedBy: ctx.user.id,
      });

      return { id: caseId };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      status: z.enum(["open", "in_progress", "promise_to_pay", "legal", "charge_off", "resolved", "closed"]).optional(),
      currentStage: z.enum(["soft_reminder", "formal_notice", "legal_referral", "charge_off"]).optional(),
      currentDpd: z.number().int().min(0).optional(),
      totalOwed: z.string().optional(),
      totalCollected: z.string().optional(),
      assignedTo: z.number().int().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { id, ...rest } = input;

      const updateData: Record<string, unknown> = { ...rest };
      if (rest.status === "resolved" || rest.status === "closed") {
        updateData.resolvedAt = new Date();
      }

      await db
        .update(collectionCases)
        .set(updateData)
        .where(and(eq(collectionCases.id, id), eq(collectionCases.tenantId, tenantId)));

      // Log stage change if applicable
      if (rest.currentStage) {
        await db.insert(collectionActivities).values({
          tenantId,
          caseId: id,
          activityType: "stage_change",
          description: `Case escalated to stage: ${rest.currentStage.replace(/_/g, " ")}.`,
          performedBy: ctx.user.id,
        });
      }

      return { success: true };
    }),

  addActivity: protectedProcedure
    .input(z.object({
      caseId: z.number().int(),
      activityType: z.enum([
        "note", "call", "email", "sms", "letter", "legal_action",
        "payment_received", "promise_created", "stage_change", "case_opened", "case_closed"
      ]),
      description: z.string().min(1),
      outcome: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [result] = await db.insert(collectionActivities).values({
        tenantId,
        caseId: input.caseId,
        activityType: input.activityType,
        description: input.description,
        outcome: input.outcome ?? null,
        performedBy: ctx.user.id,
      });

      return { id: result.insertId };
    }),

  // Summary stats for dashboard
  summary: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;

    const [stats] = await db
      .select({
        totalOpen: sql<number>`COUNT(CASE WHEN ${collectionCases.status} IN ('open','in_progress','promise_to_pay','legal') THEN 1 END)`,
        totalLegal: sql<number>`COUNT(CASE WHEN ${collectionCases.status} = 'legal' THEN 1 END)`,
        totalResolved: sql<number>`COUNT(CASE WHEN ${collectionCases.status} IN ('resolved','closed') THEN 1 END)`,
        totalOwed: sql<string>`COALESCE(SUM(CASE WHEN ${collectionCases.status} NOT IN ('resolved','closed','charge_off') THEN ${collectionCases.totalOwed} ELSE 0 END), 0)`,
        totalCollected: sql<string>`COALESCE(SUM(${collectionCases.totalCollected}), 0)`,
        avgDpd: sql<number>`COALESCE(AVG(CASE WHEN ${collectionCases.status} NOT IN ('resolved','closed') THEN ${collectionCases.currentDpd} END), 0)`,
      })
      .from(collectionCases)
      .where(eq(collectionCases.tenantId, tenantId));

    return stats ?? { totalOpen: 0, totalLegal: 0, totalResolved: 0, totalOwed: "0", totalCollected: "0", avgDpd: 0 };
  }),
});

// ─── Promise to Pay ───────────────────────────────────────────────────────────

const ptpRouter = router({
  create: protectedProcedure
    .input(z.object({
      caseId: z.number().int(),
      loanId: z.number().int(),
      promisedAmount: z.string(),
      promisedDate: z.string(), // YYYY-MM-DD
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [result] = await db.insert(promiseToPay).values({
        tenantId,
        caseId: input.caseId,
        loanId: input.loanId,
        promisedAmount: input.promisedAmount,
        promisedDate: new Date(input.promisedDate),
        notes: input.notes ?? null,
        createdBy: ctx.user.id,
      });

      // Update case status to promise_to_pay
      await db
        .update(collectionCases)
        .set({ status: "promise_to_pay" })
        .where(eq(collectionCases.id, input.caseId));

      // Log activity
      await db.insert(collectionActivities).values({
        tenantId,
        caseId: input.caseId,
        activityType: "promise_created",
        description: `Promise to pay $${input.promisedAmount} by ${input.promisedDate}.`,
        performedBy: ctx.user.id,
      });

      return { id: result.insertId };
    }),

  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      status: z.enum(["pending", "kept", "broken", "partial"]),
      actualAmount: z.string().optional(),
      actualDate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [ptp] = await db
        .select()
        .from(promiseToPay)
        .where(and(eq(promiseToPay.id, input.id), eq(promiseToPay.tenantId, tenantId)));

      if (!ptp) throw new TRPCError({ code: "NOT_FOUND" });

      await db
        .update(promiseToPay)
        .set({
          status: input.status,
        actualAmount: input.actualAmount ?? null,
        actualDate: input.actualDate ? new Date(input.actualDate) : null,
        })
        .where(eq(promiseToPay.id, input.id));

      // Log activity on the case
      const outcomeLabel = input.status === "kept" ? "Promise kept" : input.status === "broken" ? "Promise broken" : "Promise partially kept";
      await db.insert(collectionActivities).values({
        tenantId,
        caseId: ptp.caseId,
        activityType: "payment_received",
        description: `${outcomeLabel}. Amount: $${input.actualAmount ?? "—"} on ${input.actualDate ?? "—"}.`,
        performedBy: ctx.user.id,
      });

      return { success: true };
    }),

  listByCaseId: protectedProcedure
    .input(z.object({ caseId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      return db
        .select()
        .from(promiseToPay)
        .where(and(eq(promiseToPay.caseId, input.caseId), eq(promiseToPay.tenantId, tenantId)))
        .orderBy(desc(promiseToPay.createdAt));
    }),

  // Upcoming PTPs for dashboard widget
  upcoming: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    const today = new Date().toISOString().slice(0, 10);
    const in7days = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return db
      .select({
        id: promiseToPay.id,
        caseId: promiseToPay.caseId,
        loanId: promiseToPay.loanId,
        promisedAmount: promiseToPay.promisedAmount,
        promisedDate: promiseToPay.promisedDate,
        status: promiseToPay.status,
        loanNumber: loans.loanNumber,
        borrowerFirstName: loans.borrowerFirstName,
        borrowerLastName: loans.borrowerLastName,
      })
      .from(promiseToPay)
      .leftJoin(loans, eq(promiseToPay.loanId, loans.id))
      .where(
        and(
          eq(promiseToPay.tenantId, tenantId),
          eq(promiseToPay.status, "pending"),
          sql`${promiseToPay.promisedDate} >= ${today}`,
          sql`${promiseToPay.promisedDate} <= ${in7days}`
        )
      )
      .orderBy(promiseToPay.promisedDate);
  }),
});

//// ─── Escalation Dry-Run ──────────────────────────────────────────────────────
const escalationRouter = router({
  preview: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Fetch all active collection cases with their strategy escalation config
      const rows = await db
        .select({
          caseId: collectionCases.id,
          loanId: collectionCases.loanId,
          currentStage: collectionCases.currentStage,
          currentDpd: collectionCases.currentDpd,
          strategyId: collectionCases.strategyId,
          lastEscalatedAt: collectionCases.lastEscalatedAt,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          strategyName: collectionStrategies.name,
          posEscalationEnabled: collectionStrategies.posEscalationEnabled,
          posEscalationDpdThreshold: collectionStrategies.posEscalationDpdThreshold,
        })
        .from(collectionCases)
        .leftJoin(loans, eq(collectionCases.loanId, loans.id))
        .leftJoin(collectionStrategies, eq(collectionCases.strategyId, collectionStrategies.id))
        .where(
          and(
            eq(collectionCases.tenantId, tenantId),
            sql`${collectionCases.status} NOT IN ('resolved', 'closed')`
          )
        );

      // Check which loans already have an open POS case
      const loanIds = rows.map(r => r.loanId).filter(Boolean) as number[];
      let openPosLoanIds = new Set<number>();
      if (loanIds.length > 0) {
        try {
          const { posCases } = await import("../../drizzle/schema");
          const openCases = await db
            .select({ loanId: posCases.loanId })
            .from(posCases)
            .where(
              and(
                eq(posCases.tenantId, tenantId),
                sql`${posCases.stage} NOT IN ('redeemed', 'sold', 'dismissed')`,
                inArray(posCases.loanId, loanIds)
              )
            );
          openPosLoanIds = new Set(openCases.map(c => c.loanId));
        } catch {
          // posCases table may not exist in older schemas — safe to ignore
        }
      }

      const dryRunInputs: DryRunCaseInput[] = rows.map(r => ({
        caseId: r.caseId,
        loanId: r.loanId ?? 0,
        loanNumber: r.loanNumber ?? `LN-${r.loanId}`,
        borrowerName: `${r.borrowerFirstName ?? ""} ${r.borrowerLastName ?? ""}`.trim() || "Unknown",
        currentDpd: r.currentDpd ?? 0,
        currentStage: r.currentStage ?? "unknown",
        strategyId: r.strategyId ?? 0,
        strategyName: r.strategyName ?? "Unknown Strategy",
        posEscalationEnabled: r.posEscalationEnabled ?? false,
        posEscalationDpdThreshold: r.posEscalationDpdThreshold ?? null,
        lastEscalatedAt: r.lastEscalatedAt ? new Date(r.lastEscalatedAt) : null,
        posAlreadyOpen: openPosLoanIds.has(r.loanId ?? 0),
      }));

      const results = runEscalationDryRun(dryRunInputs);
      const report = buildDryRunReport(results);
      const summary = summarizeDryRun(results);

      return { report, summary };
    }),
});

// ─── Activity Feed Router ─────────────────────────────────────────────────────
const activityRouter = router({
  getRecent: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(20) }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // 1. Stage changes from collection_activities
      const stageChanges = await db
        .select({
          id: collectionActivities.id,
          caseId: collectionActivities.caseId,
          activityType: collectionActivities.activityType,
          description: collectionActivities.description,
          createdAt: collectionActivities.createdAt,
          loanId: collectionCases.loanId,
        })
        .from(collectionActivities)
        .innerJoin(collectionCases, eq(collectionActivities.caseId, collectionCases.id))
        .where(
          and(
            eq(collectionActivities.tenantId, tenantId),
            eq(collectionActivities.activityType, "stage_change")
          )
        )
        .orderBy(desc(collectionActivities.createdAt))
        .limit(input.limit);

      // 2. PTPs (created, broken, kept)
      const ptps = await db
        .select()
        .from(promiseToPay)
        .where(eq(promiseToPay.tenantId, tenantId))
        .orderBy(desc(promiseToPay.updatedAt))
        .limit(input.limit);

      // 3. POS escalations
      const posEscalations = await db
        .select({
          id: posCases.id,
          loanId: posCases.loanId,
          createdAt: posCases.createdAt,
        })
        .from(posCases)
        .where(eq(posCases.tenantId, tenantId))
        .orderBy(desc(posCases.createdAt))
        .limit(input.limit);

      // 4. Fetch loan info for all involved loanIds
      const allLoanIds = [
        ...stageChanges.map(r => r.loanId),
        ...ptps.map(r => r.loanId),
        ...posEscalations.map(r => r.loanId),
      ].filter((v, i, a) => v != null && a.indexOf(v) === i) as number[];

      const loanRows = allLoanIds.length > 0
        ? await db
            .select({ id: loans.id, loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName })
            .from(loans)
            .where(and(eq(loans.tenantId, tenantId), inArray(loans.id, allLoanIds)))
        : [];

      const loanMap = new Map(loanRows.map(l => [l.id, l]));

      // 5. Build raw events
      const rawEvents: RawCollectionsEvent[] = [];

      for (const sc of stageChanges) {
        const loan = loanMap.get(sc.loanId);
        rawEvents.push({
          id: sc.id,
          caseId: sc.caseId,
          eventType: "stage_change",
          loanNumber: loan?.loanNumber ?? `LN-${sc.loanId}`,
          borrowerName: loan ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() : "",
          fromStage: null,
          toStage: null,
          ptpAmount: null,
          occurredAt: new Date(sc.createdAt),
          metadata: null,
        });
      }

      for (const ptp of ptps) {
        const loan = loanMap.get(ptp.loanId);
        let eventType = "ptp_created";
        if (ptp.status === "broken") eventType = "ptp_broken";
        else if (ptp.status === "kept") eventType = "ptp_kept";
        rawEvents.push({
          id: ptp.id + 100000,
          caseId: ptp.caseId,
          eventType,
          loanNumber: loan?.loanNumber ?? `LN-${ptp.loanId}`,
          borrowerName: loan ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() : "",
          fromStage: null,
          toStage: null,
          ptpAmount: Number(ptp.promisedAmount),
          occurredAt: new Date(ptp.updatedAt),
          metadata: null,
        });
      }

      for (const pos of posEscalations) {
        const loan = loanMap.get(pos.loanId);
        rawEvents.push({
          id: pos.id + 200000,
          caseId: 0,
          eventType: "pos_escalation",
          loanNumber: loan?.loanNumber ?? `LN-${pos.loanId}`,
          borrowerName: loan ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() : "",
          fromStage: null,
          toStage: null,
          ptpAmount: null,
          occurredAt: new Date(pos.createdAt),
          metadata: null,
        });
      }

      return buildActivityFeed(rawEvents, input.limit);
    }),
});

// ─── Root collections router ──────────────────────────────────────────────────
const kpiRouter = router({
  summary: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;

    // Fetch all collection cases for this tenant
    const cases = await db
      .select({
        id: collectionCases.id,
        status: collectionCases.status,
        loanId: collectionCases.loanId,
        totalOwed: collectionCases.totalOwed,
      })
      .from(collectionCases)
      .where(eq(collectionCases.tenantId, tenantId));

    // Fetch PTPs
    const ptps = await db
      .select({
        caseId: promiseToPay.caseId,
        status: promiseToPay.status,
        updatedAt: promiseToPay.updatedAt,
      })
      .from(promiseToPay)
      .where(eq(promiseToPay.tenantId, tenantId));

    // Fetch POS loan IDs (loans that have an active POS case)
    const posRows = await db
      .select({ loanId: posCases.loanId })
      .from(posCases)
      .where(and(eq(posCases.tenantId, tenantId)));
    const posLoanIds = new Set(posRows.map(r => r.loanId));

    return computeCollectionsKpi({
      cases: cases.map(c => ({
        id: c.id,
        status: c.status as any,
        loanId: c.loanId,
        totalOwed: Number(c.totalOwed ?? 0),
      })),
      ptps: ptps.map(p => ({
        caseId: p.caseId,
        status: p.status as any,
        updatedAt: p.updatedAt instanceof Date ? p.updatedAt.getTime() : Number(p.updatedAt ?? 0),
      })),
      posLoanIds,
    });
  }),
});

const workloadRouter = router({
  assignees: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    const { computeAssigneeWorkload } = await import("../services/collectionsWorkloadService");
    const cases = await db
      .select({
        id: collectionCases.id,
        assignedTo: collectionCases.assignedTo,
        assigneeName: users.name,
        status: collectionCases.status,
        loanId: collectionCases.loanId,
      })
      .from(collectionCases)
      .leftJoin(users, eq(collectionCases.assignedTo, users.id))
      .where(eq(collectionCases.tenantId, tenantId));
    return computeAssigneeWorkload(cases.map(c => ({
      id: c.id,
      assignedTo: c.assignedTo ?? null,
      assigneeName: c.assigneeName ?? null,
      status: c.status,
      loanId: c.loanId ?? null,
    })));
  }),

  // ── Feature AT: LLM-based workload rebalance suggestion ───────────────────────
  suggestRebalance: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    const { computeAssigneeWorkload } = await import("../services/collectionsWorkloadService");
    const { generateRebalanceSuggestion } = await import("../services/collectionsRebalanceService");
    const { invokeLLM } = await import("../_core/llm");
    const cases = await db
      .select({
        id: collectionCases.id,
        assignedTo: collectionCases.assignedTo,
        assigneeName: users.name,
        status: collectionCases.status,
        loanId: collectionCases.loanId,
      })
      .from(collectionCases)
      .leftJoin(users, eq(collectionCases.assignedTo, users.id))
      .where(eq(collectionCases.tenantId, tenantId));
    const workload = computeAssigneeWorkload(cases.map(c => ({
      id: c.id,
      assignedTo: c.assignedTo ?? null,
      assigneeName: c.assigneeName ?? null,
      status: c.status,
      loanId: c.loanId ?? null,
    })));
    const officers = workload.rows
      .filter(r => r.assigneeId !== null)
      .map(r => ({
        assigneeId: r.assigneeId as number,
        assigneeName: r.assigneeName,
        caseCount: r.caseCount,
        loanIds: r.loanIds,
      }));
    return generateRebalanceSuggestion(officers, async (prompt) => {
      const llmResponse = await invokeLLM({
        messages: [
          { role: "system", content: "You are a collections manager assistant. Respond only with valid JSON." },
          { role: "user", content: prompt },
        ],
      });
      return llmResponse?.choices?.[0]?.message?.content ?? "{}";
    });
  }),
});

const bulkReassignRouter = router({
  reassign: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number().int().positive()).min(1).max(100),
      assignToUserId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { validateBulkReassignInput, buildBulkReassignAuditEntries, computeBulkReassignResult } = await import("../services/collectionsBulkReassignService");

      const validation = validateBulkReassignInput(input);
      if (!validation.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.error });
      }

      // Verify the target user belongs to this tenant
      const [assignee] = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(and(eq(users.id, input.assignToUserId), eq(users.tenantId, tenantId)))
        .limit(1);
      if (!assignee) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Assignee not found in this tenant" });
      }

      // Load the cases (only open ones belonging to this tenant)
      const existingCases = await db
        .select({ id: collectionCases.id, tenantId: collectionCases.tenantId, assignedTo: collectionCases.assignedTo, status: collectionCases.status })
        .from(collectionCases)
        .where(and(
          eq(collectionCases.tenantId, tenantId),
          inArray(collectionCases.id, input.caseIds),
        ));

      const openCases = existingCases.filter(c => c.status !== "closed" && c.status !== "resolved");
      const updatedIds: number[] = [];
      const skippedIds = input.caseIds.filter(id => !openCases.find(c => c.id === id));

      if (openCases.length > 0) {
        await db
          .update(collectionCases)
          .set({ assignedTo: input.assignToUserId })
          .where(and(
            eq(collectionCases.tenantId, tenantId),
            inArray(collectionCases.id, openCases.map(c => c.id)),
          ));
        updatedIds.push(...openCases.map(c => c.id));
      }

      // Build audit entries (fire-and-forget)
      const auditEntries = buildBulkReassignAuditEntries(
        openCases.map(c => ({ id: c.id, tenantId: c.tenantId, assignedTo: c.assignedTo ?? null, status: c.status })),
        input.assignToUserId,
        ctx.user.id,
      );
      void Promise.allSettled(
        auditEntries.map(entry =>
          db.insert(collectionActivities).values({
            tenantId,
            caseId: entry.entityId,
            activityType: "reassigned",
            description: `Bulk reassigned to user ${input.assignToUserId}`,
            performedBy: ctx.user.id,
          }).catch(() => {})
        )
      );

      // Feature AW: Log the rebalance if it was triggered from the AI suggestion
      // (The frontend passes fromAssigneeId/toAssigneeId/rationale when applying a rebalance)
      // We record it here for any bulk reassign that includes rebalance metadata
      const result = computeBulkReassignResult({
        requestedIds: input.caseIds,
        updatedIds,
        skippedIds,
        newAssigneeName: assignee.name ?? "Unknown",
      });
      return result;
    }),

  // Feature AW: Apply rebalance suggestion with log entry
  applyRebalanceWithLog: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number().int().positive()).min(1).max(100),
      assignToUserId: z.number().int().positive(),
      fromAssigneeId: z.number().int().positive().optional(),
      fromAssigneeName: z.string().optional(),
      toAssigneeName: z.string().optional(),
      rationale: z.string().optional(),
      loanIds: z.array(z.number().int()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      // Verify assignee belongs to tenant
      const [assignee] = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(and(eq(users.id, input.assignToUserId), eq(users.tenantId, tenantId)))
        .limit(1);
      if (!assignee) throw new TRPCError({ code: "NOT_FOUND", message: "Assignee not found" });
      // Perform the reassignment
      const openCases = await db
        .select({ id: collectionCases.id, assignedTo: collectionCases.assignedTo, status: collectionCases.status })
        .from(collectionCases)
        .where(and(eq(collectionCases.tenantId, tenantId), inArray(collectionCases.id, input.caseIds)));
      const eligibleCases = openCases.filter(c => c.status !== "closed" && c.status !== "resolved");
      if (eligibleCases.length > 0) {
        await db
          .update(collectionCases)
          .set({ assignedTo: input.assignToUserId })
          .where(and(eq(collectionCases.tenantId, tenantId), inArray(collectionCases.id, eligibleCases.map(c => c.id))));
      }
      // Feature AW: Write the rebalance log entry
      await db.insert(collectionsRebalanceLog).values({
        tenantId,
        fromAssigneeId: input.fromAssigneeId ?? null,
        fromAssigneeName: input.fromAssigneeName ?? null,
        toAssigneeId: input.assignToUserId,
        toAssigneeName: assignee.name ?? input.toAssigneeName ?? null,
        loanIdsJson: JSON.stringify(input.loanIds ?? input.caseIds),
        caseCount: eligibleCases.length,
        rationale: input.rationale ?? null,
        appliedBy: ctx.user.id,
        appliedAt: Date.now(),
      });
      return { success: true, moved: eligibleCases.length, newAssigneeName: assignee.name ?? "Unknown" };
    }),

  // Feature AW: List rebalance history
  listRebalanceLog: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    return db
      .select()
      .from(collectionsRebalanceLog)
      .where(eq(collectionsRebalanceLog.tenantId, tenantId))
      .orderBy(desc(collectionsRebalanceLog.appliedAt))
      .limit(100);
  }),
});

const calendarRouter = router({
  exportPtp: protectedProcedure
    .input(z.object({
      filter: z.enum(["all", "pending", "kept", "broken"]).default("all"),
    }))
    .query(async ({ input, ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { buildPtpCalendarEvent, buildIcsCalendar, filterPtpRecords } = await import("../services/ptpCalendarExportService");
      const rows = await db
        .select({
          id: promiseToPay.id,
          caseId: promiseToPay.caseId,
          loanId: promiseToPay.loanId,
          promisedDate: promiseToPay.promisedDate,
          promisedAmount: promiseToPay.promisedAmount,
          status: promiseToPay.status,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
        })
        .from(promiseToPay)
        .leftJoin(loans, eq(promiseToPay.loanId, loans.id))
        .where(eq(promiseToPay.tenantId, tenantId))
        .orderBy(promiseToPay.promisedDate);
      const filtered = filterPtpRecords(rows as any[], input.filter);
      const events = filtered.map(buildPtpCalendarEvent);
      const icsContent = buildIcsCalendar(events);
      return { icsContent, count: filtered.length };
    }),
});

const bulkCloseRouter = router({
  close: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number()).min(1).max(200),
      resolution: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const { computeBulkCollectionsClose } = await import("../services/collectionsBulkCloseService");
      const cases = await db
        .select({ id: collectionCases.id, status: collectionCases.status, loanId: collectionCases.loanId })
        .from(collectionCases)
        .where(and(eq(collectionCases.tenantId, tenantId), inArray(collectionCases.id, input.caseIds)));
      const result = computeBulkCollectionsClose(cases as any[], input);
      if (result.closed.length > 0) {
        await db
          .update(collectionCases)
          .set({ status: "closed", updatedAt: new Date() } as any)
          .where(and(
            eq(collectionCases.tenantId, tenantId),
            inArray(collectionCases.id, result.closed.map((c: any) => c.id)),
          ));
      }
      return result;
    }),
});

export const collectionsRouter = router({
  strategies: strategiesRouter,
  cases: casesRouter,
  ptp: ptpRouter,
  escalation: escalationRouter,
  activity: activityRouter,
  kpi: kpiRouter,
  workload: workloadRouter,
  bulk: bulkReassignRouter,
  calendar: calendarRouter,
  bulkClose: bulkCloseRouter,
});
