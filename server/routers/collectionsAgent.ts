/**
 * collectionsAgent.ts — Priority 5: Agentic Collections Agent Router
 *
 * tRPC procedures for:
 *  - Playbook CRUD (list, get, create, update, delete)
 *  - Agent log viewer (paginated, filterable)
 *  - Manual trigger (run agent for a specific case)
 *  - runAgentNow: dry-run or live execution across all open cases
 *  - getAgentLogForCase: mini-timeline for a specific case
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import {
  collectionsAgentPlaybooks,
  collectionsAgentLog,
  collectionCases,
  loans,
} from "../../drizzle/schema";
import { eq, and, desc, gte, lte, inArray } from "drizzle-orm";
import {
  validatePlaybook,
  buildDefaultPlaybookSteps,
  selectNextActionsWithCooldown,
  selectNextAction,
} from "../services/collectionsAgentService";
import type { PlaybookStep, CollectionCaseSnapshot, AgentPlaybook, PriorExecution } from "../services/collectionsAgentService";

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

// ── Router ────────────────────────────────────────────────────────────────────

export const collectionsAgentRouter = router({
  // ── Playbook CRUD ──────────────────────────────────────────────────────────

  listPlaybooks: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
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
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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
      steps: z.array(playbookStepSchema).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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
      steps: z.array(playbookStepSchema).min(1).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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

  // ── Manual trigger ─────────────────────────────────────────────────────────

  triggerAgentForCase: protectedProcedure
    .input(z.object({ caseId: z.number().int(), playbookId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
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
        borrowerName: caseRow.borrowerFirstName && caseRow.borrowerLastName
          ? `${caseRow.borrowerFirstName} ${caseRow.borrowerLastName}`
          : (caseRow.borrowerFirstName ?? null),
        loanNumber: caseRow.loanNumber ?? null,
        borrowerPhone: caseRow.borrowerPhone ?? null,
        borrowerEmail: caseRow.borrowerEmail ?? null,
        totalOwed: caseRow.totalOwed ? parseFloat(String(caseRow.totalOwed)) : undefined,
      };

      const agentPlaybook: AgentPlaybook = {
        id: playbookRow.id,
        tenantId: playbookRow.tenantId,
        name: playbookRow.name,
        isActive: playbookRow.isActive,
        cooldownHours: playbookRow.cooldownHours ?? 24,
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
   * dryRun=true returns a preview of what actions WOULD be taken without executing.
   * dryRun=false executes and logs all actions.
   */
  runAgentNow: protectedProcedure
    .input(z.object({
      playbookId: z.number().int(),
      dryRun: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Load playbook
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

      const agentPlaybook: AgentPlaybook = {
        id: playbookRow.id,
        tenantId: playbookRow.tenantId,
        name: playbookRow.name,
        isActive: playbookRow.isActive,
        cooldownHours: playbookRow.cooldownHours ?? 24,
        steps: (playbookRow.steps as any[]) ?? [],
      };

      // Load all open cases
      const cases = await loadOpenCasesForTenant(db, tenantId);
      if (cases.length === 0) {
        return { dryRun: input.dryRun, totalCases: 0, actionsPlanned: 0, actionsSkipped: 0, preview: [] };
      }

      // Load prior executions for cooldown check
      const caseIds = cases.map(c => c.id);
      const priorExecutions = await loadRecentExecutions(db, tenantId, caseIds);

      // Compute candidate actions with cooldown filtering
      const now = new Date();
      const actions = selectNextActionsWithCooldown(cases, agentPlaybook, priorExecutions, now);
      const skippedCount = cases.length - actions.length;

      if (input.dryRun) {
        // Return preview without executing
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
          actionsSkipped: skippedCount,
          preview,
        };
      }

      // Live execution
      const { executeAgentAction } = await import("../collections-agent-cron");
      const caseMap = new Map(cases.map(c => [c.id, c]));
      let successCount = 0;
      let failCount = 0;

      for (const action of actions) {
        const snapshot = caseMap.get(action.caseId)!;
        const { outcome, detail } = await executeAgentAction(action, snapshot);
        if (outcome === "success") successCount++;
        else failCount++;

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

      return {
        dryRun: false,
        totalCases: cases.length,
        actionsPlanned: actions.length,
        actionsSkipped: skippedCount,
        successCount,
        failCount,
        preview: [],
      };
    }),
});
