/**
 * collectionsAgent.ts — Priority 5: Agentic Collections Agent Router
 *
 * tRPC procedures for:
 *  - Playbook CRUD (list, get, create, update, delete) with splitPercent A/B support
 *  - Agent log viewer (paginated, filterable)
 *  - Manual trigger (run agent for a specific case)
 *  - runAgentNow: dry-run or live execution across all open cases
 *  - getAgentLogForCase: mini-timeline for a specific case
 *  - skipCase / clearSkip: collector override to exclude a case from agent runs
 *  - getRunHistory: paginated run summary for the dashboard
 *  - getRunStats30d: 30-day aggregated stats for the dashboard card
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb, requireDb } from "../db";
import { sendEmail } from "../_core/email";
import {
  collectionsAgentPlaybooks,
  collectionsAgentLog,
  collectionsAgentRunSummary,
  collectionCases,
  loans,
  users,
} from "../../drizzle/schema";
import { eq, and, desc, gte, lte, inArray, sql, between } from "drizzle-orm";
import { getTenantSettings } from "../db";
import {
  validatePlaybook,
  validateSplitPercents,
  buildDefaultPlaybookSteps,
  selectNextActionsWithCooldown,
  selectNextAction,
  runAgentPipeline,
  computeRunStats,
  isCaseSkipped,
} from "../services/collectionsAgentService";
import type {
  PlaybookStep,
  CollectionCaseSnapshot,
  AgentPlaybook,
  PriorExecution,
  AgentAction,
} from "../services/collectionsAgentService";

// ── Zod schemas ───────────────────────────────────────────────────────────────

const playbookStepSchema = z.object({
  stepIndex: z.number().int().min(1),
  triggerDpd: z.number().int().min(0),
  action: z.enum(["send_sms", "send_email", "change_status", "escalate", "create_ptp_reminder", "flag_legal"]),
  smsTemplate: z.string().optional(),
  emailSubject: z.string().optional(),
  emailBody: z.string().optional(),
  newStatus: z.string().optional(),
  escalateTo: z.string().optional(),
  notes: z.string().optional(),
});

// ── Shared helpers ────────────────────────────────────────────────────────────

async function loadOpenCasesForTenant(db: any, tenantId: number): Promise<CollectionCaseSnapshot[]> {
  const rows = await db
    .select({
      id: collectionCases.id,
      tenantId: collectionCases.tenantId,
      loanId: collectionCases.loanId,
      currentDpd: collectionCases.currentDpd,
      status: collectionCases.status,
      currentStage: collectionCases.currentStage,
      totalOwed: collectionCases.totalOwed,
      agentSkipUntil: collectionCases.agentSkipUntil,
      agentSkipReason: collectionCases.agentSkipReason,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      loanNumber: loans.loanNumber,
      borrowerPhone: loans.borrowerPhone,
      borrowerEmail: loans.borrowerEmail,
    })
    .from(collectionCases)
    .leftJoin(loans, eq(collectionCases.loanId, loans.id))
    .where(
      and(
        eq(collectionCases.tenantId, tenantId),
        inArray(collectionCases.status, ["open", "in_progress", "pending_legal"])
      )
    );

  return rows.map((r: any) => ({
    id: r.id,
    tenantId: r.tenantId,
    loanId: r.loanId,
    currentDpd: r.currentDpd,
    status: r.status,
    currentStage: r.currentStage,
    agentSkipUntil: r.agentSkipUntil ? new Date(r.agentSkipUntil) : null,
    agentSkipReason: r.agentSkipReason ?? null,
    borrowerName: r.borrowerFirstName && r.borrowerLastName
      ? `${r.borrowerFirstName} ${r.borrowerLastName}`
      : (r.borrowerFirstName ?? null),
    loanNumber: r.loanNumber ?? null,
    borrowerPhone: r.borrowerPhone ?? null,
    borrowerEmail: r.borrowerEmail ?? null,
    totalOwed: r.totalOwed ? parseFloat(String(r.totalOwed)) : undefined,
  }));
}

async function loadRecentExecutions(db: any, tenantId: number, caseIds: number[]): Promise<PriorExecution[]> {
  if (caseIds.length === 0) return [];
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // last 7 days
  const rows = await db
    .select({
      caseId: collectionsAgentLog.caseId,
      stepIndex: collectionsAgentLog.stepIndex,
      executedAt: collectionsAgentLog.executedAt,
    })
    .from(collectionsAgentLog)
    .where(
      and(
        eq(collectionsAgentLog.tenantId, tenantId),
        inArray(collectionsAgentLog.caseId, caseIds),
        gte(collectionsAgentLog.executedAt, cutoff)
      )
    );
  return rows.map((r: any) => ({
    caseId: r.caseId,
    stepIndex: r.stepIndex ?? 0,
    executedAt: new Date(r.executedAt),
  }));
}

async function loadActivePlaybooks(db: any, tenantId: number): Promise<AgentPlaybook[]> {
  const rows = await db
    .select()
    .from(collectionsAgentPlaybooks)
    .where(
      and(
        eq(collectionsAgentPlaybooks.tenantId, tenantId),
        eq(collectionsAgentPlaybooks.isActive, true)
      )
    );
  return rows.map((r: any) => ({
    id: r.id,
    tenantId: r.tenantId,
    name: r.name,
    isActive: r.isActive,
    cooldownHours: r.cooldownHours ?? 24,
    splitPercent: r.splitPercent ?? 100,
    steps: (r.steps as PlaybookStep[]) ?? [],
  }));
}

// ── Router ────────────────────────────────────────────────────────────────────

export const collectionsAgentRouter = router({
  // ── Playbook CRUD ──────────────────────────────────────────────────────────

  listPlaybooks: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    return db
      .select()
      .from(collectionsAgentPlaybooks)
      .where(eq(collectionsAgentPlaybooks.tenantId, tenantId))
      .orderBy(desc(collectionsAgentPlaybooks.createdAt));
  }),

  getPlaybook: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [playbook] = await db
        .select()
        .from(collectionsAgentPlaybooks)
        .where(
          and(
            eq(collectionsAgentPlaybooks.id, input.id),
            eq(collectionsAgentPlaybooks.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!playbook) throw new TRPCError({ code: "NOT_FOUND" });
      return playbook;
    }),

  createPlaybook: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(120),
      description: z.string().optional(),
      isActive: z.boolean().default(true),
      cooldownHours: z.number().int().min(1).max(168).default(24),
      splitPercent: z.number().int().min(0).max(100).default(100),
      steps: z.array(playbookStepSchema).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const errors = validatePlaybook(input.steps as PlaybookStep[]);
      if (errors.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: errors.join("; ") });
      }

      const [result] = await db.insert(collectionsAgentPlaybooks).values({
        tenantId,
        name: input.name,
        description: input.description ?? null,
        isActive: input.isActive,
        cooldownHours: input.cooldownHours,
        splitPercent: input.splitPercent,
        steps: input.steps,
        createdBy: ctx.user.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      return { id: (result as any).insertId };
    }),

  updatePlaybook: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      name: z.string().min(1).max(120).optional(),
      description: z.string().optional().nullable(),
      isActive: z.boolean().optional(),
      cooldownHours: z.number().int().min(1).max(168).optional(),
      splitPercent: z.number().int().min(0).max(100).optional(),
      steps: z.array(playbookStepSchema).min(1).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [existing] = await db
        .select({ id: collectionsAgentPlaybooks.id })
        .from(collectionsAgentPlaybooks)
        .where(
          and(
            eq(collectionsAgentPlaybooks.id, input.id),
            eq(collectionsAgentPlaybooks.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      if (input.steps) {
        const errors = validatePlaybook(input.steps as PlaybookStep[]);
        if (errors.length > 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: errors.join("; ") });
        }
      }

      const updateFields: Record<string, any> = { updatedAt: new Date() };
      if (input.name !== undefined) updateFields.name = input.name;
      if (input.description !== undefined) updateFields.description = input.description;
      if (input.isActive !== undefined) updateFields.isActive = input.isActive;
      if (input.cooldownHours !== undefined) updateFields.cooldownHours = input.cooldownHours;
      if (input.splitPercent !== undefined) updateFields.splitPercent = input.splitPercent;
      if (input.steps !== undefined) updateFields.steps = input.steps;

      await db
        .update(collectionsAgentPlaybooks)
        .set(updateFields)
        .where(eq(collectionsAgentPlaybooks.id, input.id));
      return { success: true };
    }),

  deletePlaybook: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [existing] = await db
        .select({ id: collectionsAgentPlaybooks.id })
        .from(collectionsAgentPlaybooks)
        .where(
          and(
            eq(collectionsAgentPlaybooks.id, input.id),
            eq(collectionsAgentPlaybooks.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      await db
        .delete(collectionsAgentPlaybooks)
        .where(eq(collectionsAgentPlaybooks.id, input.id));
      return { success: true };
    }),

  getDefaultSteps: protectedProcedure.query(() => {
    return buildDefaultPlaybookSteps();
  }),

  // ── Skip Case override ─────────────────────────────────────────────────────

  /**
   * Set agentSkipUntil on a case so the agent ignores it until that date.
   * Typically used when a collector is already in active negotiation.
   */
  skipCase: protectedProcedure
    .input(z.object({
      caseId: z.number().int(),
      skipUntil: z.string().datetime({ message: "skipUntil must be a valid ISO datetime" }),
      reason: z.string().max(255).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [existing] = await db
        .select({ id: collectionCases.id, loanId: collectionCases.loanId })
        .from(collectionCases)
        .where(
          and(
            eq(collectionCases.id, input.caseId),
            eq(collectionCases.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });

      const skipUntilDate = new Date(input.skipUntil);
      if (skipUntilDate <= new Date()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "skipUntil must be in the future" });
      }
      const durationHours = Math.round((skipUntilDate.getTime() - Date.now()) / 3600000);
      const actorName = (ctx.user as any).name ?? (ctx.user as any).email ?? `user#${ctx.user.id}`;

      await db
        .update(collectionCases)
        .set({
          agentSkipUntil: skipUntilDate,
          agentSkipReason: input.reason ?? null,
          updatedAt: new Date(),
        })
        .where(eq(collectionCases.id, input.caseId));

      // Audit trail — log skip_override set event
      await db.insert(collectionsAgentLog).values({
        tenantId,
        caseId: input.caseId,
        loanId: existing.loanId,
        action: "skip_override",
        outcome: "success",
        detail: `Skip SET by ${actorName} for ${durationHours}h until ${skipUntilDate.toISOString()}${input.reason ? `. Reason: ${input.reason}` : ""}.`,
        triggeredBy: "manual",
        executedAt: new Date(),
      });

      return { success: true, skipUntil: skipUntilDate };
    }),

  /**
   * Clear the agentSkipUntil override on a case so the agent resumes processing it.
   */
  clearSkip: protectedProcedure
    .input(z.object({ caseId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [existing] = await db
        .select({ id: collectionCases.id, loanId: collectionCases.loanId })
        .from(collectionCases)
        .where(
          and(
            eq(collectionCases.id, input.caseId),
            eq(collectionCases.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });

      const actorName = (ctx.user as any).name ?? (ctx.user as any).email ?? `user#${ctx.user.id}`;

      await db
        .update(collectionCases)
        .set({
          agentSkipUntil: null,
          agentSkipReason: null,
          updatedAt: new Date(),
        })
        .where(eq(collectionCases.id, input.caseId));

      // Audit trail — log skip_override clear event
      await db.insert(collectionsAgentLog).values({
        tenantId,
        caseId: input.caseId,
        loanId: existing.loanId,
        action: "skip_override",
        outcome: "success",
        detail: `Skip CLEARED by ${actorName}. Agent will resume processing this case on next run.`,
        triggeredBy: "manual",
        executedAt: new Date(),
      });

      return { success: true };
    }),

  // ── Agent Log Viewer ───────────────────────────────────────────────────────

  listAgentLog: protectedProcedure
    .input(z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(25),
      caseId: z.number().int().optional(),
      loanId: z.number().int().optional(),
      action: z.string().optional(),
      outcome: z.enum(["success", "skipped", "failed"]).optional(),
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const conditions = [eq(collectionsAgentLog.tenantId, tenantId)];
      if (input.caseId) conditions.push(eq(collectionsAgentLog.caseId, input.caseId));
      if (input.loanId) conditions.push(eq(collectionsAgentLog.loanId, input.loanId));
      if (input.outcome) conditions.push(eq(collectionsAgentLog.outcome, input.outcome));
      if (input.fromDate) conditions.push(gte(collectionsAgentLog.executedAt, new Date(input.fromDate)));
      if (input.toDate) conditions.push(lte(collectionsAgentLog.executedAt, new Date(input.toDate)));

      const offset = (input.page - 1) * input.pageSize;
      const rows = await db
        .select({
          id: collectionsAgentLog.id,
          caseId: collectionsAgentLog.caseId,
          loanId: collectionsAgentLog.loanId,
          playbookId: collectionsAgentLog.playbookId,
          stepIndex: collectionsAgentLog.stepIndex,
          action: collectionsAgentLog.action,
          outcome: collectionsAgentLog.outcome,
          detail: collectionsAgentLog.detail,
          dpdAtExecution: collectionsAgentLog.dpdAtExecution,
          messageBody: collectionsAgentLog.messageBody,
          escalatedTo: collectionsAgentLog.escalatedTo,
          triggeredBy: collectionsAgentLog.triggeredBy,
          executedAt: collectionsAgentLog.executedAt,
          loanNumber: loans.loanNumber,
        })
        .from(collectionsAgentLog)
        .leftJoin(loans, eq(collectionsAgentLog.loanId, loans.id))
        .where(and(...conditions))
        .orderBy(desc(collectionsAgentLog.executedAt))
        .limit(input.pageSize)
        .offset(offset);

      return { rows, page: input.page, pageSize: input.pageSize };
    }),

  /**
   * getAgentLogForCase — mini-timeline for a specific case.
   * Used by the case detail drawer to show agent actions inline.
   */
  getAgentLogForCase: protectedProcedure
    .input(z.object({
      caseId: z.number().int(),
      limit: z.number().int().min(1).max(50).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await db
        .select({
          id: collectionsAgentLog.id,
          caseId: collectionsAgentLog.caseId,
          loanId: collectionsAgentLog.loanId,
          playbookId: collectionsAgentLog.playbookId,
          stepIndex: collectionsAgentLog.stepIndex,
          action: collectionsAgentLog.action,
          outcome: collectionsAgentLog.outcome,
          detail: collectionsAgentLog.detail,
          dpdAtExecution: collectionsAgentLog.dpdAtExecution,
          messageBody: collectionsAgentLog.messageBody,
          escalatedTo: collectionsAgentLog.escalatedTo,
          triggeredBy: collectionsAgentLog.triggeredBy,
          executedAt: collectionsAgentLog.executedAt,
        })
        .from(collectionsAgentLog)
        .where(
          and(
            eq(collectionsAgentLog.tenantId, tenantId),
            eq(collectionsAgentLog.caseId, input.caseId)
          )
        )
        .orderBy(desc(collectionsAgentLog.executedAt))
        .limit(input.limit);

      return rows;
    }),

  // ── Run History Dashboard ──────────────────────────────────────────────────

  /**
   * getRunHistory — paginated list of agent run summaries.
   */
  getRunHistory: protectedProcedure
    .input(z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(50).default(10),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const offset = (input.page - 1) * input.pageSize;
      const rows = await db
        .select({
          id: collectionsAgentRunSummary.id,
          triggeredBy: collectionsAgentRunSummary.triggeredBy,
          playbookId: collectionsAgentRunSummary.playbookId,
          casesEvaluated: collectionsAgentRunSummary.casesEvaluated,
          casesSkippedCooldown: collectionsAgentRunSummary.casesSkippedCooldown,
          casesSkippedOverride: collectionsAgentRunSummary.casesSkippedOverride,
          casesSkippedNoDpd: collectionsAgentRunSummary.casesSkippedNoDpd,
          actionsSuccess: collectionsAgentRunSummary.actionsSuccess,
          actionsFailed: collectionsAgentRunSummary.actionsFailed,
          smsSent: collectionsAgentRunSummary.smsSent,
          emailsSent: collectionsAgentRunSummary.emailsSent,
          durationMs: collectionsAgentRunSummary.durationMs,
          startedAt: collectionsAgentRunSummary.startedAt,
          completedAt: collectionsAgentRunSummary.completedAt,
          playbookName: collectionsAgentPlaybooks.name,
        })
        .from(collectionsAgentRunSummary)
        .leftJoin(
          collectionsAgentPlaybooks,
          eq(collectionsAgentRunSummary.playbookId, collectionsAgentPlaybooks.id)
        )
        .where(eq(collectionsAgentRunSummary.tenantId, tenantId))
        .orderBy(desc(collectionsAgentRunSummary.startedAt))
        .limit(input.pageSize)
        .offset(offset);

      return { rows, page: input.page, pageSize: input.pageSize };
    }),

  /**
   * getRunStats30d — aggregated stats for the last 30 days.
   * Used by the dashboard summary card.
   *
   * Cost estimation:
   *   - SMS: $0.0079 per message (Twilio standard)
   *   - Email: $0.001 per message (Resend standard)
   */
  getRunStats30d: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const rows = await db
      .select({
        actionsSuccess: collectionsAgentRunSummary.actionsSuccess,
        actionsFailed: collectionsAgentRunSummary.actionsFailed,
        casesSkippedCooldown: collectionsAgentRunSummary.casesSkippedCooldown,
        casesSkippedOverride: collectionsAgentRunSummary.casesSkippedOverride,
        smsSent: collectionsAgentRunSummary.smsSent,
        emailsSent: collectionsAgentRunSummary.emailsSent,
        startedAt: collectionsAgentRunSummary.startedAt,
      })
      .from(collectionsAgentRunSummary)
      .where(
        and(
          eq(collectionsAgentRunSummary.tenantId, tenantId),
          gte(collectionsAgentRunSummary.startedAt, cutoff)
        )
      )
      .orderBy(desc(collectionsAgentRunSummary.startedAt));

    const totalRuns = rows.length;
    const lastRunAt = rows[0]?.startedAt ?? null;

    let totalSuccess = 0;
    let totalFailed = 0;
    let totalSkippedCooldown = 0;
    let totalSkippedOverride = 0;
    let totalSms = 0;
    let totalEmails = 0;

    for (const r of rows) {
      totalSuccess += r.actionsSuccess ?? 0;
      totalFailed += r.actionsFailed ?? 0;
      totalSkippedCooldown += r.casesSkippedCooldown ?? 0;
      totalSkippedOverride += r.casesSkippedOverride ?? 0;
      totalSms += r.smsSent ?? 0;
      totalEmails += r.emailsSent ?? 0;
    }

    // Cost estimation using tenant-configurable rates
    const settings = await getTenantSettings(tenantId);
    const smsRateCents = parseFloat(String(settings?.agentSmsRateCents ?? "0.7500"));
    const emailRateCents = parseFloat(String(settings?.agentEmailRateCents ?? "0.1000"));
    const estimatedCostCents = totalSms * smsRateCents + totalEmails * emailRateCents;
    const estimatedCostUsd = estimatedCostCents / 100;
    return {
      totalRuns,
      lastRunAt,
      totalSuccess,
      totalFailed,
      totalSkippedCooldown,
      totalSkippedOverride,
      totalSms,
      totalEmails,
      estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
      smsRateCents,
      emailRateCents,
    };
  }),

  // ── Manual trigger ─────────────────────────────────────────────────────────

  triggerAgentForCase: protectedProcedure
    .input(z.object({ caseId: z.number().int(), playbookId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [caseRow] = await db
        .select({
          id: collectionCases.id,
          tenantId: collectionCases.tenantId,
          loanId: collectionCases.loanId,
          currentDpd: collectionCases.currentDpd,
          status: collectionCases.status,
          currentStage: collectionCases.currentStage,
          totalOwed: collectionCases.totalOwed,
          agentSkipUntil: collectionCases.agentSkipUntil,
          agentSkipReason: collectionCases.agentSkipReason,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          loanNumber: loans.loanNumber,
          borrowerPhone: loans.borrowerPhone,
          borrowerEmail: loans.borrowerEmail,
        })
        .from(collectionCases)
        .leftJoin(loans, eq(collectionCases.loanId, loans.id))
        .where(
          and(
            eq(collectionCases.id, input.caseId),
            eq(collectionCases.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!caseRow) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });

      const [playbookRow] = await db
        .select()
        .from(collectionsAgentPlaybooks)
        .where(
          and(
            eq(collectionsAgentPlaybooks.id, input.playbookId),
            eq(collectionsAgentPlaybooks.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!playbookRow) throw new TRPCError({ code: "NOT_FOUND", message: "Playbook not found" });

      const { executeAgentAction } = await import("../collections-agent-cron");

      const snapshot: CollectionCaseSnapshot = {
        id: caseRow.id,
        tenantId: caseRow.tenantId,
        loanId: caseRow.loanId,
        currentDpd: caseRow.currentDpd,
        status: caseRow.status,
        currentStage: caseRow.currentStage,
        agentSkipUntil: caseRow.agentSkipUntil ? new Date(caseRow.agentSkipUntil) : null,
        agentSkipReason: caseRow.agentSkipReason ?? null,
        borrowerName: caseRow.borrowerFirstName && caseRow.borrowerLastName
          ? `${caseRow.borrowerFirstName} ${caseRow.borrowerLastName}`
          : (caseRow.borrowerFirstName ?? null),
        loanNumber: caseRow.loanNumber ?? null,
        borrowerPhone: caseRow.borrowerPhone ?? null,
        borrowerEmail: caseRow.borrowerEmail ?? null,
        totalOwed: caseRow.totalOwed ? parseFloat(String(caseRow.totalOwed)) : undefined,
      };

      // Check skip override
      if (isCaseSkipped(snapshot)) {
        return {
          outcome: "skipped" as const,
          detail: `Case is skipped until ${snapshot.agentSkipUntil?.toISOString()}. Reason: ${snapshot.agentSkipReason ?? "none"}`,
        };
      }

      const agentPlaybook: AgentPlaybook = {
        id: playbookRow.id,
        tenantId: playbookRow.tenantId,
        name: playbookRow.name,
        isActive: playbookRow.isActive,
        cooldownHours: playbookRow.cooldownHours ?? 24,
        splitPercent: playbookRow.splitPercent ?? 100,
        steps: (playbookRow.steps as any[]) ?? [],
      };

      const action = selectNextAction(snapshot, agentPlaybook);
      if (!action) {
        return { outcome: "skipped" as const, detail: "No step triggered at current DPD" };
      }

      const { outcome, detail } = await executeAgentAction(action, snapshot);

      await db.insert(collectionsAgentLog).values({
        tenantId,
        caseId: action.caseId,
        loanId: action.loanId,
        playbookId: action.playbookId,
        stepIndex: action.stepIndex,
        action: action.action,
        outcome,
        detail: detail ?? null,
        dpdAtExecution: action.dpdAtExecution,
        messageBody: action.messageBody ?? null,
        escalatedTo: action.escalatedTo ?? null,
        triggeredBy: "manual",
        executedAt: new Date(),
      });

      return { outcome, detail };
    }),

  /**
   * runAgentNow — bulk dry-run or live execution across all open cases.
   * Uses the full pipeline: skip override + A/B playbook assignment + cooldown.
   * dryRun=true returns a preview of what actions WOULD be taken without executing.
   * dryRun=false executes and logs all actions, then writes a run summary.
   */
  runAgentNow: protectedProcedure
    .input(z.object({
      dryRun: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const startedAt = new Date();

      // Load all active playbooks (A/B aware)
      const playbooks = await loadActivePlaybooks(db, tenantId);
      if (playbooks.length === 0) {
        return {
          dryRun: input.dryRun,
          totalCases: 0,
          actionsPlanned: 0,
          actionsSkipped: 0,
          skippedBreakdown: { cooldown: 0, override: 0, noDpd: 0 },
          preview: [],
        };
      }

      // Load all open cases (includes agentSkipUntil)
      const cases = await loadOpenCasesForTenant(db, tenantId);
      if (cases.length === 0) {
        return {
          dryRun: input.dryRun,
          totalCases: 0,
          actionsPlanned: 0,
          actionsSkipped: 0,
          skippedBreakdown: { cooldown: 0, override: 0, noDpd: 0 },
          preview: [],
        };
      }

      // Load prior executions for cooldown check
      const caseIds = cases.map(c => c.id);
      const priorExecutions = await loadRecentExecutions(db, tenantId, caseIds);

      // Run full pipeline
      const now = new Date();
      const pipelineResult = runAgentPipeline(cases, playbooks, priorExecutions, now);
      const { actions, skipped } = pipelineResult;

      const skippedBreakdown = {
        cooldown: skipped.filter(s => s.reason === "cooldown").length,
        override: skipped.filter(s => s.reason === "override").length,
        noDpd: skipped.filter(s => s.reason === "no_dpd_match" || s.reason === "inactive_status").length,
      };

      if (input.dryRun) {
        const preview = actions.map(a => ({
          caseId: a.caseId,
          loanId: a.loanId,
          stepIndex: a.stepIndex,
          action: a.action,
          dpdAtExecution: a.dpdAtExecution,
          messageBody: a.messageBody,
          emailSubject: a.emailSubject,
          escalatedTo: a.escalatedTo,
          newStatus: a.newStatus,
          notes: a.notes,
        }));
        return {
          dryRun: true,
          totalCases: cases.length,
          actionsPlanned: actions.length,
          actionsSkipped: skipped.length,
          skippedBreakdown,
          preview,
        };
      }

      // Live execution
      const { executeAgentAction } = await import("../collections-agent-cron");
      const caseMap = new Map(cases.map(c => [c.id, c]));
      const outcomes: Array<{ action: AgentAction; outcome: "success" | "failed" }> = [];

      for (const action of actions) {
        const snapshot = caseMap.get(action.caseId)!;
        const { outcome, detail } = await executeAgentAction(action, snapshot);
        const finalOutcome = outcome === "success" ? "success" : "failed";
        outcomes.push({ action, outcome: finalOutcome });

        await db.insert(collectionsAgentLog).values({
          tenantId,
          caseId: action.caseId,
          loanId: action.loanId,
          playbookId: action.playbookId,
          stepIndex: action.stepIndex,
          action: action.action,
          outcome,
          detail: detail ?? null,
          dpdAtExecution: action.dpdAtExecution,
          messageBody: action.messageBody ?? null,
          escalatedTo: action.escalatedTo ?? null,
          triggeredBy: "manual_bulk",
          executedAt: new Date(),
        });
      }

      // Write run summary
      const completedAt = new Date();
       const stats = computeRunStats(pipelineResult, outcomes);
      // Fetch cost rates from tenant settings
      const settings = await getTenantSettings(tenantId);
      const smsRate = parseFloat(String(settings?.agentSmsRateCents ?? "0.7500"));
      const emailRate = parseFloat(String(settings?.agentEmailRateCents ?? "0.1000"));
      const estimatedCostCents = (stats.smsSent * smsRate) + (stats.emailsSent * emailRate);
      await db.insert(collectionsAgentRunSummary).values({
        tenantId,
        triggeredBy: "manual_bulk",
        triggeredByUserId: ctx.user.id,
        casesEvaluated: stats.casesEvaluated,
        casesSkippedCooldown: stats.casesSkippedCooldown,
        casesSkippedOverride: stats.casesSkippedOverride,
        casesSkippedNoDpd: stats.casesSkippedNoDpd,
        actionsSuccess: stats.actionsSuccess,
        actionsFailed: stats.actionsFailed,
        smsSent: stats.smsSent,
        emailsSent: stats.emailsSent,
        durationMs: completedAt.getTime() - startedAt.getTime(),
        estimatedCostCents: estimatedCostCents.toFixed(4),
        smsRateCentsSnapshot: smsRate.toFixed(4),
        emailRateCentsSnapshot: emailRate.toFixed(4),
        startedAt,
        completedAt,
      });
      return {
        dryRun: false,
        totalCases: cases.length,
        actionsPlanned: actions.length,
        actionsSkipped: skipped.length,
        skippedBreakdown,
        successCount: stats.actionsSuccess,
        failCount: stats.actionsFailed,
        estimatedCostCents,
        preview: [],
      };
    }),

  /**
   * getRunStats30dWithCost — 30-day aggregated stats including cost estimation.
   * Returns KPI totals and per-run cost breakdown.
   */
  getRunStats30dWithCost: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await requireDb();
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const rows = await db
      .select()
      .from(collectionsAgentRunSummary)
      .where(and(
        eq(collectionsAgentRunSummary.tenantId, tenantId),
        gte(collectionsAgentRunSummary.startedAt, since)
      ))
      .orderBy(desc(collectionsAgentRunSummary.startedAt))
      .limit(200);
    const settings = await getTenantSettings(tenantId);
    const smsRate = parseFloat(String(settings?.agentSmsRateCents ?? "0.7500"));
    const emailRate = parseFloat(String(settings?.agentEmailRateCents ?? "0.1000"));
    const totalSmsSent = rows.reduce((s, r) => s + (r.smsSent ?? 0), 0);
    const totalEmailsSent = rows.reduce((s, r) => s + (r.emailsSent ?? 0), 0);
    const totalCostCents = rows.reduce((s, r) => s + parseFloat(String(r.estimatedCostCents ?? 0)), 0);
    const totalActionsSuccess = rows.reduce((s, r) => s + (r.actionsSuccess ?? 0), 0);
    const totalCasesEvaluated = rows.reduce((s, r) => s + (r.casesEvaluated ?? 0), 0);
    return {
      totalRuns: rows.length,
      totalCasesEvaluated,
      totalActionsSuccess,
      totalSmsSent,
      totalEmailsSent,
      totalCostCents,
      totalCostDollars: totalCostCents / 100,
      smsRateCents: smsRate,
      emailRateCents: emailRate,
      recentRuns: rows.slice(0, 10).map(r => ({
        id: r.id,
        triggeredBy: r.triggeredBy,
        casesEvaluated: r.casesEvaluated,
        actionsSuccess: r.actionsSuccess,
        smsSent: r.smsSent,
        emailsSent: r.emailsSent,
        estimatedCostCents: parseFloat(String(r.estimatedCostCents ?? 0)),
        estimatedCostDollars: parseFloat(String(r.estimatedCostCents ?? 0)) / 100,
        durationMs: r.durationMs,
        startedAt: r.startedAt,
        completedAt: r.completedAt,
      })),
    };
  }),

  /**
   * getAgentCostRates — fetch current cost rates from tenant settings.
   */
  getAgentCostRates: protectedProcedure.query(async ({ ctx }) => {
    const settings = await getTenantSettings(ctx.user.tenantId!);
    return {
      smsRateCents: parseFloat(String(settings?.agentSmsRateCents ?? "0.7500")),
      emailRateCents: parseFloat(String(settings?.agentEmailRateCents ?? "0.1000")),
    };
  }),

  /**
   * updateAgentCostRates — update SMS/email cost rates in tenant settings.
   */
  updateAgentCostRates: protectedProcedure
    .input(z.object({
      smsRateCents: z.number().min(0).max(100),
      emailRateCents: z.number().min(0).max(100),
    }))
    .mutation(async ({ ctx, input }) => {
      const { updateTenantSettings } = await import("../db");
      await updateTenantSettings(ctx.user.tenantId!, {
        agentSmsRateCents: input.smsRateCents.toFixed(4),
        agentEmailRateCents: input.emailRateCents.toFixed(4),
      });
      return { success: true };
    }),

  /**
   * declareAbWinner — compare recovery rates between two active playbooks
   * over a date range and set the winner to 100% split, loser to 0%.
   *
   * Recovery rate = (actionsSuccess / casesEvaluated) per playbook.
   */
  declareAbWinner: protectedProcedure
    .input(z.object({
      playbookAId: z.number().int().positive(),
      playbookBId: z.number().int().positive(),
      sinceTs: z.number().optional(), // Unix ms, defaults to 30 days ago
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      const since = input.sinceTs
        ? new Date(input.sinceTs)
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      // Fetch run summaries for both playbooks
      const runsA = await db
        .select()
        .from(collectionsAgentRunSummary)
        .where(and(
          eq(collectionsAgentRunSummary.tenantId, tenantId),
          eq(collectionsAgentRunSummary.playbookId, input.playbookAId),
          gte(collectionsAgentRunSummary.startedAt, since)
        ));
      const runsB = await db
        .select()
        .from(collectionsAgentRunSummary)
        .where(and(
          eq(collectionsAgentRunSummary.tenantId, tenantId),
          eq(collectionsAgentRunSummary.playbookId, input.playbookBId),
          gte(collectionsAgentRunSummary.startedAt, since)
        ));
      const calcRate = (runs: typeof runsA) => {
        const totalCases = runs.reduce((s, r) => s + (r.casesEvaluated ?? 0), 0);
        const totalSuccess = runs.reduce((s, r) => s + (r.actionsSuccess ?? 0), 0);
        return totalCases > 0 ? totalSuccess / totalCases : 0;
      };
      const rateA = calcRate(runsA);
      const rateB = calcRate(runsB);
      const winnerId = rateA >= rateB ? input.playbookAId : input.playbookBId;
      const loserId = winnerId === input.playbookAId ? input.playbookBId : input.playbookAId;
      // Verify both playbooks belong to this tenant
      const [pbA] = await db.select().from(collectionsAgentPlaybooks)
        .where(and(eq(collectionsAgentPlaybooks.id, input.playbookAId), eq(collectionsAgentPlaybooks.tenantId, tenantId))).limit(1);
      const [pbB] = await db.select().from(collectionsAgentPlaybooks)
        .where(and(eq(collectionsAgentPlaybooks.id, input.playbookBId), eq(collectionsAgentPlaybooks.tenantId, tenantId))).limit(1);
      if (!pbA || !pbB) throw new TRPCError({ code: "NOT_FOUND", message: "One or both playbooks not found" });
      // Set winner to 100%, loser to 0%
      await db.update(collectionsAgentPlaybooks)
        .set({ splitPercent: 100, updatedAt: new Date() })
        .where(eq(collectionsAgentPlaybooks.id, winnerId));
      await db.update(collectionsAgentPlaybooks)
        .set({ splitPercent: 0, updatedAt: new Date() })
        .where(eq(collectionsAgentPlaybooks.id, loserId));

      // ── A/B winner email notification ────────────────────────────────────────
      const winnerName = winnerId === input.playbookAId ? pbA.name : pbB.name;
      const loserName = loserId === input.playbookAId ? pbA.name : pbB.name;
      const winnerRate = (Math.max(rateA, rateB) * 100).toFixed(1);
      const loserRate = (Math.min(rateA, rateB) * 100).toFixed(1);
      const totalRuns = runsA.length + runsB.length;
      const sinceLabel = since.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      try {
        const adminUsers = await db
          .select({ email: users.email, name: users.name })
          .from(users)
          .where(and(
            eq(users.tenantId, tenantId),
            sql`${users.role} IN ('admin', 'super_admin')`
          ));
        const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>A/B Winner Declared</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.1);">
      <tr><td style="background:#1e3a5f;padding:28px 32px;">
        <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">🏆 A/B Test Winner Declared</h1>
        <p style="margin:4px 0 0;color:#93c5fd;font-size:14px;">Collections Agent Playbook Test</p>
      </td></tr>
      <tr><td style="padding:24px 32px 0;">
        <p style="margin:0;color:#374151;font-size:15px;">A winner has been declared for your A/B playbook test.</p>
      </td></tr>
      <tr><td style="padding:20px 32px 0;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="48%" style="background:#f0fdf4;border-radius:6px;padding:16px;vertical-align:top;">
              <p style="margin:0;color:#16a34a;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">🏆 Winner</p>
              <p style="margin:4px 0 0;color:#111827;font-size:20px;font-weight:700;">${winnerName}</p>
              <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">${winnerRate}% recovery rate</p>
              <p style="margin:4px 0 0;color:#16a34a;font-size:13px;font-weight:600;">Now set to 100% split</p>
            </td>
            <td width="4%"></td>
            <td width="48%" style="background:#fef2f2;border-radius:6px;padding:16px;vertical-align:top;">
              <p style="margin:0;color:#dc2626;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">Runner-up</p>
              <p style="margin:4px 0 0;color:#111827;font-size:20px;font-weight:700;">${loserName}</p>
              <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">${loserRate}% recovery rate</p>
              <p style="margin:4px 0 0;color:#dc2626;font-size:13px;font-weight:600;">Set to 0% split</p>
            </td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:20px 32px;">
        <p style="margin:0;color:#6b7280;font-size:13px;">Analysis period: since ${sinceLabel} · ${totalRuns} total run(s) analyzed.</p>
        <p style="margin:8px 0 0;color:#6b7280;font-size:13px;">The winning playbook will now receive 100% of new case assignments. You can adjust the split at any time in the AI Agent → Playbooks tab.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
        for (const admin of adminUsers) {
          if (!admin.email) continue;
          await sendEmail({
            to: admin.email,
            subject: `[LendAutomate] A/B Winner Declared: ${winnerName}`,
            html,
          });
        }
      } catch (emailErr) {
        // Non-fatal — log but don't block the mutation response
        console.error("[collectionsAgent] Failed to send A/B winner email:", emailErr);
      }
      // ── End A/B winner email ─────────────────────────────────────────────────

      return {
        winnerId,
        loserId,
        rateA,
        rateB,
        winnerName,
        loserName,
        runsAnalyzed: runsA.length + runsB.length,
        sinceTs: since.getTime(),
      };
    }),
  /**
   * getAbComparison — preview the A/B comparison stats without declaring a winner.
   */
  getAbComparison: protectedProcedure
    .input(z.object({
      playbookAId: z.number().int().positive(),
      playbookBId: z.number().int().positive(),
      sinceTs: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      const since = input.sinceTs
        ? new Date(input.sinceTs)
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const fetchRuns = async (playbookId: number) => {
        return db.select().from(collectionsAgentRunSummary).where(and(
          eq(collectionsAgentRunSummary.tenantId, tenantId),
          eq(collectionsAgentRunSummary.playbookId, playbookId),
          gte(collectionsAgentRunSummary.startedAt, since)
        ));
      };
      const [runsA, runsB, pbA, pbB] = await Promise.all([
        fetchRuns(input.playbookAId),
        fetchRuns(input.playbookBId),
        db.select().from(collectionsAgentPlaybooks).where(and(eq(collectionsAgentPlaybooks.id, input.playbookAId), eq(collectionsAgentPlaybooks.tenantId, tenantId))).limit(1),
        db.select().from(collectionsAgentPlaybooks).where(and(eq(collectionsAgentPlaybooks.id, input.playbookBId), eq(collectionsAgentPlaybooks.tenantId, tenantId))).limit(1),
      ]);
      const calcStats = (runs: typeof runsA) => ({
        runs: runs.length,
        casesEvaluated: runs.reduce((s, r) => s + (r.casesEvaluated ?? 0), 0),
        actionsSuccess: runs.reduce((s, r) => s + (r.actionsSuccess ?? 0), 0),
        smsSent: runs.reduce((s, r) => s + (r.smsSent ?? 0), 0),
        emailsSent: runs.reduce((s, r) => s + (r.emailsSent ?? 0), 0),
        recoveryRate: (() => { const c = runs.reduce((s, r) => s + (r.casesEvaluated ?? 0), 0); const a = runs.reduce((s, r) => s + (r.actionsSuccess ?? 0), 0); return c > 0 ? a / c : 0; })(),
      });
      const minCasesA = pbA[0]?.minCasesForDecision ?? 50;
      const minCasesB = pbB[0]?.minCasesForDecision ?? 50;
      const casesEvalA = runsA.reduce((s: number, r: any) => s + (r.casesEvaluated ?? 0), 0);
      const casesEvalB = runsB.reduce((s: number, r: any) => s + (r.casesEvaluated ?? 0), 0);
      return {
        playbookA: { id: input.playbookAId, name: pbA[0]?.name ?? "Unknown", splitPercent: pbA[0]?.splitPercent ?? 0, minCasesForDecision: minCasesA, ...calcStats(runsA) },
        playbookB: { id: input.playbookBId, name: pbB[0]?.name ?? "Unknown", splitPercent: pbB[0]?.splitPercent ?? 0, minCasesForDecision: minCasesB, ...calcStats(runsB) },
        statisticallyReady: casesEvalA >= minCasesA && casesEvalB >= minCasesB,
        sinceTs: since.getTime(),
      };
    }),

  /**
   * bulkSkipCases — set agentSkipUntil on multiple cases at once.
   * Used by the Collections list bulk action.
   */
  bulkSkipCases: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number().int().positive()).min(1).max(500),
      hours: z.number().int().min(1).max(720).default(24),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      const skipUntil = new Date(Date.now() + input.hours * 60 * 60 * 1000);
      const actorName = (ctx.user as any).name ?? (ctx.user as any).email ?? `user#${ctx.user.id}`;

      // Fetch loanIds for audit log
      const caseRows = await db
        .select({ id: collectionCases.id, loanId: collectionCases.loanId })
        .from(collectionCases)
        .where(and(
          inArray(collectionCases.id, input.caseIds),
          eq(collectionCases.tenantId, tenantId)
        ));

      await db.update(collectionCases)
        .set({ agentSkipUntil: skipUntil, updatedAt: new Date() })
        .where(and(
          inArray(collectionCases.id, input.caseIds),
          eq(collectionCases.tenantId, tenantId)
        ));

      // Audit trail — one log entry per case
      if (caseRows.length > 0) {
        await db.insert(collectionsAgentLog).values(
          caseRows.map((c: any) => ({
            tenantId,
            caseId: c.id,
            loanId: c.loanId,
            action: "skip_override",
            outcome: "success" as const,
            detail: `Bulk skip SET by ${actorName} for ${input.hours}h until ${skipUntil.toISOString()}.`,
            triggeredBy: "manual" as const,
            executedAt: new Date(),
          }))
        );
      }

      return { success: true, count: caseRows.length, skipUntil: skipUntil.getTime() };
    }),

  /**
   * resubscribeCostReport — clear the costReportEmailOptOut flag so the tenant
   * admin starts receiving the monthly cost report email again.
   */
  resubscribeCostReport: protectedProcedure
    .mutation(async ({ ctx }) => {
      const { updateTenantSettings } = await import("../db");
      await updateTenantSettings(ctx.user.tenantId!, {
        costReportEmailOptOut: false,
      });
      return { success: true };
    }),

  /**
   * bulkSkipCasesWithReason — set agentSkipUntil + optional reason on multiple
   * cases at once. Extends bulkSkipCases with a reason field for the audit trail.
   */
  bulkSkipCasesWithReason: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number().int().positive()).min(1).max(500),
      hours: z.number().int().min(1).max(720).default(24),
      reason: z.string().max(255).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      const skipUntil = new Date(Date.now() + input.hours * 60 * 60 * 1000);
      const actorName = (ctx.user as any).name ?? (ctx.user as any).email ?? `user#${ctx.user.id}`;
      const caseRows = await db
        .select({ id: collectionCases.id, loanId: collectionCases.loanId })
        .from(collectionCases)
        .where(and(
          inArray(collectionCases.id, input.caseIds),
          eq(collectionCases.tenantId, tenantId)
        ));
      await db.update(collectionCases)
        .set({ agentSkipUntil: skipUntil, agentSkipReason: input.reason ?? null, updatedAt: new Date() })
        .where(and(
          inArray(collectionCases.id, input.caseIds),
          eq(collectionCases.tenantId, tenantId)
        ));
      if (caseRows.length > 0) {
        await db.insert(collectionsAgentLog).values(
          caseRows.map((c: any) => ({
            tenantId,
            caseId: c.id,
            loanId: c.loanId,
            action: "skip_override",
            outcome: "success" as const,
            detail: `Bulk skip SET by ${actorName} for ${input.hours}h until ${skipUntil.toISOString()}${input.reason ? `. Reason: ${input.reason}` : ""}.`,
            triggeredBy: "manual" as const,
            executedAt: new Date(),
          }))
        );
      }
      return { success: true, count: caseRows.length, skipUntil: skipUntil.getTime() };
    }),

  /**
   * sendTestWinnerEmail — fire a preview A/B winner email to the current user's
   * email address without committing any split changes.
   */
  sendTestWinnerEmail: protectedProcedure
    .input(z.object({
      playbookAId: z.number().int().positive(),
      playbookBId: z.number().int().positive(),
      sinceTs: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      const since = input.sinceTs
        ? new Date(input.sinceTs)
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [pbA, pbB] = await Promise.all([
        db.select().from(collectionsAgentPlaybooks).where(and(eq(collectionsAgentPlaybooks.id, input.playbookAId), eq(collectionsAgentPlaybooks.tenantId, tenantId))).limit(1),
        db.select().from(collectionsAgentPlaybooks).where(and(eq(collectionsAgentPlaybooks.id, input.playbookBId), eq(collectionsAgentPlaybooks.tenantId, tenantId))).limit(1),
      ]);
      if (!pbA[0] || !pbB[0]) throw new TRPCError({ code: "NOT_FOUND", message: "One or both playbooks not found" });
      const fetchRuns = async (playbookId: number) =>
        db.select().from(collectionsAgentRunSummary).where(and(
          eq(collectionsAgentRunSummary.tenantId, tenantId),
          eq(collectionsAgentRunSummary.playbookId, playbookId),
          gte(collectionsAgentRunSummary.startedAt, since)
        ));
      const [runsA, runsB] = await Promise.all([fetchRuns(input.playbookAId), fetchRuns(input.playbookBId)]);
      const calcRate = (runs: any[]) => {
        const c = runs.reduce((s: number, r: any) => s + (r.casesEvaluated ?? 0), 0);
        const a = runs.reduce((s: number, r: any) => s + (r.actionsSuccess ?? 0), 0);
        return c > 0 ? (a / c) * 100 : 0;
      };
      const rateA = calcRate(runsA);
      const rateB = calcRate(runsB);
      const [winner, loser] = rateA >= rateB ? [pbA[0], pbB[0]] : [pbB[0], pbA[0]];
      const winnerRate = (rateA >= rateB ? rateA : rateB).toFixed(1);
      const loserRate = (rateA >= rateB ? rateB : rateA).toFixed(1);
      const diff = (parseFloat(winnerRate) - parseFloat(loserRate)).toFixed(1);
      const sinceLabel = since.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const totalRuns = runsA.length + runsB.length;
      const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f9fafb;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px;">
  <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">
    <tr><td style="background:#7c3aed;padding:24px 32px;">
      <p style="margin:0;color:#fff;font-size:20px;font-weight:700;">[TEST PREVIEW] A/B Winner Declared</p>
      <p style="margin:4px 0 0;color:#ddd6fe;font-size:13px;">This is a test preview — no changes have been made.</p>
    </td></tr>
    <tr><td style="padding:24px 32px;">
      <table width="100%" cellpadding="0" cellspacing="0"><tr>
        <td width="48%" style="background:#f0fdf4;border-radius:6px;padding:16px;vertical-align:top;">
          <p style="margin:0;color:#16a34a;font-size:12px;font-weight:600;text-transform:uppercase;">Winner</p>
          <p style="margin:4px 0 0;color:#111827;font-size:20px;font-weight:700;">${winner.name}</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">${winnerRate}% recovery rate</p>
        </td>
        <td width="4%"></td>
        <td width="48%" style="background:#fef2f2;border-radius:6px;padding:16px;vertical-align:top;">
          <p style="margin:0;color:#dc2626;font-size:12px;font-weight:600;text-transform:uppercase;">Runner-up</p>
          <p style="margin:4px 0 0;color:#111827;font-size:20px;font-weight:700;">${loser.name}</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">${loserRate}% recovery rate</p>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:0 32px 24px;">
      <p style="margin:0;color:#6b7280;font-size:13px;">Improvement: +${diff}% · Analysis since ${sinceLabel} · ${totalRuns} run(s).</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
      const recipientEmail = (ctx.user as any).email;
      if (!recipientEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No email address on your account" });
      await sendEmail({
        to: recipientEmail,
        subject: `[TEST] A/B Winner Preview: ${winner.name} vs ${loser.name}`,
        html,
      });
      return { success: true, sentTo: recipientEmail };
    }),
});

