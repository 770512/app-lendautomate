/**
 * collectionsAgent.ts — Priority 5: Agentic Collections Agent Router
 *
 * tRPC procedures for:
 *  - Playbook CRUD (list, get, create, update, delete)
 *  - Agent log viewer (paginated, filterable)
 *  - Manual trigger (run agent for a specific case)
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
import { eq, and, desc, asc, gte, lte, inArray } from "drizzle-orm";
import { validatePlaybook, buildDefaultPlaybookSteps } from "../services/collectionsAgentService";
import type { PlaybookStep } from "../services/collectionsAgentService";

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
      steps: z.array(playbookStepSchema).min(1).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Verify ownership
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

  // ── Manual trigger ─────────────────────────────────────────────────────────

  triggerAgentForCase: protectedProcedure
    .input(z.object({ caseId: z.number().int(), playbookId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Load case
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

      const { selectNextAction, type: _t } = await import("../services/collectionsAgentService");
      const { executeAgentAction } = await import("../collections-agent-cron");

      const snapshot = {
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

      const agentPlaybook = {
        id: playbookRow.id,
        tenantId: playbookRow.tenantId,
        name: playbookRow.name,
        isActive: playbookRow.isActive,
        steps: (playbookRow.steps as any[]) ?? [],
      };

      const action = selectNextAction(snapshot, agentPlaybook);
      if (!action) {
        return { outcome: "skipped" as const, detail: "No step triggered at current DPD" };
      }

      // Override triggeredBy to manual
      const { outcome, detail } = await executeAgentAction(action, snapshot);

      // Write log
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
});
