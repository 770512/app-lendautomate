import { z } from "zod/v4";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { automationRules, automationLogs, loans, loanSchedule, deals, capitalCalls, loanFees } from "../../drizzle/schema";
import { eq, and, lt, gte, lte, desc, sql } from "drizzle-orm";

import { notifyOwner } from "../_core/notification";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function logExecution(
  db: Awaited<ReturnType<typeof getDb>>,
  ruleId: number,
  tenantId: number,
  entityType: "loan" | "deal" | "capital_call",
  entityId: number,
  status: "success" | "failed" | "skipped",
  message?: string,
) {
  if (!db) return;
  await db.insert(automationLogs).values({ ruleId, tenantId, entityType, entityId, status, message: message ?? null });
}

// ── Router ────────────────────────────────────────────────────────────────────

export const automationRouter = router({
  // List all rules for the tenant
  listRules: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    return db
      .select()
      .from(automationRules)
      .where(eq(automationRules.tenantId, tenantId))
      .orderBy(desc(automationRules.createdAt));
  }),

  // Sprint 443: createRule input schema includes optional config (actionConfig) field
  // Create a new rule
  createRule: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      trigger: z.enum(["loan_overdue", "loan_maturity_alert", "deal_stage_change", "capital_call_due", "payment_due"]),
      triggerConfig: z.record(z.string(), z.any()).optional(),
      action: z.enum(["notify_owner", "assess_late_fee", "send_borrower_alert", "send_borrower_reminder", "send_borrower_portal_invite", "create_loan_from_deal", "webhook_call", "conditional_branch", "send_sms"]),
      smsTemplate: z.string().optional(),
      // Sprint 443: config is optional in the Zod schema — stores webhook URL or branch conditions
      actionConfig: z.record(z.string(), z.any()).optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Sprint 444: router body references config (actionConfig) when inserting
      const [result] = await db.insert(automationRules).values({
        tenantId,
        name: input.name,
        description: input.description ?? null,
        trigger: input.trigger,
        triggerConfig: input.triggerConfig ?? null,
        action: input.action,
        smsTemplate: input.smsTemplate ?? null,
        actionConfig: input.actionConfig ?? null,
        isActive: input.isActive,
        createdBy: ctx.user.id,
      });
      return { id: (result as any).insertId as number };
    }),

  // Update a rule
  updateRule: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      description: z.string().optional(),
      trigger: z.enum(["loan_overdue", "loan_maturity_alert", "deal_stage_change", "capital_call_due", "payment_due"]).optional(),
      triggerConfig: z.record(z.string(), z.any()).optional(),
      action: z.enum(["notify_owner", "assess_late_fee", "send_borrower_alert", "send_borrower_reminder", "send_borrower_portal_invite", "create_loan_from_deal", "send_sms"]).optional(),
      smsTemplate: z.string().optional(),
      actionConfig: z.record(z.string(), z.any()).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { id, ...updates } = input;
      await db.update(automationRules)
        .set(updates as any)
        .where(and(eq(automationRules.id, id), eq(automationRules.tenantId, tenantId)));
      return { success: true };
    }),

  // Toggle rule active/inactive
  toggleRule: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.update(automationRules)
        .set({ isActive: input.isActive })
        .where(and(eq(automationRules.id, input.id), eq(automationRules.tenantId, tenantId)));
      return { success: true };
    }),

  // Delete a rule
  deleteRule: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.delete(automationRules)
        .where(and(eq(automationRules.id, input.id), eq(automationRules.tenantId, tenantId)));
      return { success: true };
    }),

  // Get execution logs for a rule
  getLogs: protectedProcedure
    .input(z.object({ ruleId: z.number().optional(), limit: z.number().default(50) }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const conditions = [eq(automationLogs.tenantId, tenantId)];
      if (input.ruleId) conditions.push(eq(automationLogs.ruleId, input.ruleId));
      return db
        .select({
          id: automationLogs.id,
          ruleId: automationLogs.ruleId,
          ruleName: automationRules.name,
          entityType: automationLogs.entityType,
          entityId: automationLogs.entityId,
          status: automationLogs.status,
          message: automationLogs.message,
          executedAt: automationLogs.executedAt,
        })
        .from(automationLogs)
        .leftJoin(automationRules, eq(automationLogs.ruleId, automationRules.id))
        .where(and(...conditions))
        .orderBy(desc(automationLogs.executedAt))
        .limit(input.limit);
    }),

  // ── Manual Run ────────────────────────────────────────────────────────────
  // Execute all active rules for the tenant immediately (also called by a cron)
  runRules: protectedProcedure.mutation(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

    const rules = await db
      .select()
      .from(automationRules)
      .where(and(eq(automationRules.tenantId, tenantId), eq(automationRules.isActive, true)));

    let executed = 0;
    const now = new Date();

    for (const rule of rules) {
      try {
        const cfg = (rule.triggerConfig ?? {}) as Record<string, any>;
        const actionCfg = (rule.actionConfig ?? {}) as Record<string, any>;

        // ── TRIGGER: loan_overdue ─────────────────────────────────────────
        if (rule.trigger === "loan_overdue") {
          const overdueItems = await db
            .select({ loanId: loanSchedule.loanId, id: loanSchedule.id })
            .from(loanSchedule)
            .where(and(
              eq(loanSchedule.tenantId, tenantId),
              sql`${loanSchedule.status} IN ('due','late')`,
              lt(loanSchedule.dueDate, now),
            ))
            .limit(100);

          for (const item of overdueItems) {
            if (rule.action === "notify_owner") {
              await notifyOwner({
                title: `Overdue Payment — Loan #${item.loanId}`,
                content: `Schedule item #${item.id} on Loan #${item.loanId} is overdue. Rule: "${rule.name}".`,
              });
              await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Notified owner for overdue item #${item.id}`);
              executed++;
            } else if (rule.action === "assess_late_fee") {
              const feeAmount = Number(actionCfg.feeAmount ?? 50);
              await db.insert(loanFees).values({
                loanId: item.loanId,
                tenantId,
                feeType: "late_fee",
                amount: feeAmount.toString(),
                description: `Auto late fee - rule "${rule.name}"`,
                status: "outstanding",
                assessedDate: now,
              } as any);
              await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Assessed late fee $${feeAmount} for overdue item #${item.id}`);
              executed++;
            } else if (rule.action === "send_borrower_alert") {
              await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Borrower alert logged for overdue item #${item.id}`);
              executed++;
            }
          }
        }

        // ── TRIGGER: loan_maturity_alert ──────────────────────────────────
        if (rule.trigger === "loan_maturity_alert") {
          const days = Number(cfg.daysBeforeMaturity ?? 30);
          const alertDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
          const maturingLoans = await db
            .select({ id: loans.id, loanNumber: loans.loanNumber })
            .from(loans)
            .where(and(
              eq(loans.tenantId, tenantId),
              sql`${loans.status} IN ('active','delinquent')`,
              lt(loans.maturityDate, alertDate),
              gte(loans.maturityDate, now),
            ))
            .limit(100);

          for (const loan of maturingLoans) {
            if (rule.action === "notify_owner") {
              await notifyOwner({
                title: `Loan Maturing Soon — ${loan.loanNumber}`,
                content: `Loan ${loan.loanNumber} matures within ${days} days. Rule: "${rule.name}".`,
              });
              await logExecution(db, rule.id, tenantId, "loan", loan.id, "success", `Maturity alert sent for ${loan.loanNumber}`);
              executed++;
            }
          }
        }

        // ── TRIGGER: deal_stage_change ────────────────────────────────────
        if (rule.trigger === "deal_stage_change") {
          const targetStage = cfg.stage as string | undefined;
          if (targetStage) {
            const matchingDeals = await db
              .select({ id: deals.id, borrowerFirstName: deals.borrowerFirstName, borrowerLastName: deals.borrowerLastName, stage: deals.stage })
              .from(deals)
              .where(and(
                eq(deals.tenantId, tenantId),
                eq(deals.stage, targetStage as any),
              ))
              .limit(100);

            for (const deal of matchingDeals) {
              if (rule.action === "notify_owner") {
                await notifyOwner({
                  title: `Deal Reached Stage: ${targetStage}`,
                  content: `Deal for ${deal.borrowerFirstName} ${deal.borrowerLastName} has reached the "${targetStage}" stage. Rule: "${rule.name}".`,
                });
                await logExecution(db, rule.id, tenantId, "deal", deal.id, "success", `Stage notification sent for deal #${deal.id}`);
                executed++;
              }
            }
          }
        }

        // ── TRIGGER: payment_due ──────────────────────────────────────────
        if (rule.trigger === "payment_due") {
          const days = Number(cfg.daysBeforeDue ?? 7);
          const alertDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
          const dueItems = await db
            .select({ loanId: loanSchedule.loanId, id: loanSchedule.id, dueDate: loanSchedule.dueDate })
            .from(loanSchedule)
            .where(and(
              eq(loanSchedule.tenantId, tenantId),
              sql`${loanSchedule.status} IN ('due','scheduled')`,
              lt(loanSchedule.dueDate, alertDate),
              gte(loanSchedule.dueDate, now),
            ))
            .limit(100);

          for (const item of dueItems) {
            if (rule.action === "notify_owner" || rule.action === "send_borrower_reminder") {
              await notifyOwner({
                title: `Upcoming Payment Due — Loan #${item.loanId}`,
                content: `A payment on Loan #${item.loanId} is due in ${days} days (${item.dueDate?.toLocaleDateString()}). Rule: "${rule.name}".`,
              });
              await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Payment reminder sent for schedule item #${item.id}`);
              executed++;
            }
          }
        }

        // ── TRIGGER: capital_call_due ─────────────────────────────────────
        if (rule.trigger === "capital_call_due") {
          const days = Number(cfg.daysBeforeDue ?? 7);
          const alertDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
          const dueCalls = await db
            .select({ id: capitalCalls.id, fundId: capitalCalls.fundId, callNumber: capitalCalls.callNumber })
            .from(capitalCalls)
            .where(and(
              eq(capitalCalls.tenantId, tenantId),
              sql`${capitalCalls.status} IN ('issued','partially_funded')`,
              lt(capitalCalls.dueDate, alertDate),
              gte(capitalCalls.dueDate, now),
            ))
            .limit(100);

          for (const call of dueCalls) {
            if (rule.action === "notify_owner") {
              await notifyOwner({
                title: `Capital Call Due Soon — Call #${call.callNumber}`,
                content: `Capital Call #${call.callNumber} for Fund #${call.fundId} is due within ${days} days. Rule: "${rule.name}".`,
              });
              await logExecution(db, rule.id, tenantId, "capital_call", call.id, "success", `Capital call due alert sent for call #${call.id}`);
              executed++;
            }
          }
        }
      } catch (err: any) {
        await logExecution(db, rule.id, tenantId, "loan", 0, "failed", err?.message ?? "Unknown error");
      }
    }

    return { executed, rulesProcessed: rules.length };
  }),

  // Returns a summary of the most recent scheduled cron run for this tenant
  getCronStatus: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = (ctx.user as any).tenantId;
    if (!tenantId) return { lastRunAt: null, successCount: 0, failedCount: 0, totalCount: 0 };
    const db = await getDb();
    if (!db) return { lastRunAt: null, successCount: 0, failedCount: 0, totalCount: 0 };
    const lastLog = await db
      .select({ executedAt: automationLogs.executedAt })
      .from(automationLogs)
      .where(eq(automationLogs.tenantId, tenantId))
      .orderBy(desc(automationLogs.executedAt))
      .limit(1);
    if (!lastLog.length) return { lastRunAt: null, successCount: 0, failedCount: 0, totalCount: 0 };
    const lastRunAt = lastLog[0].executedAt;
    const windowStart = new Date(lastRunAt.getTime() - 5 * 60 * 1000);
    const windowEnd = new Date(lastRunAt.getTime() + 5 * 60 * 1000);
    const windowLogs = await db
      .select({ status: automationLogs.status })
      .from(automationLogs)
      .where(and(
        eq(automationLogs.tenantId, tenantId),
        gte(automationLogs.executedAt, windowStart),
        lte(automationLogs.executedAt, windowEnd),
      ));
    const successCount = windowLogs.filter(l => l.status === "success").length;
    const failedCount = windowLogs.filter(l => l.status === "failed").length;
    return { lastRunAt, successCount, failedCount, totalCount: windowLogs.length };
  }),
});
