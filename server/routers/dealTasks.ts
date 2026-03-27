/**
 * Deal Tasks Router
 *
 * Procedures:
 *  - tasks.getDealTasks   — List all tasks for a deal (with assignee info)
 *  - tasks.createDealTask — Create a task manually or from automation
 *  - tasks.updateDealTask — Update status, priority, assignee, due date
 *  - tasks.deleteDealTask — Soft-delete (set status to cancelled)
 */

import { z } from "zod";
import { eq, and, desc, asc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { dealTasks, deals, users } from "../../drizzle/schema";
import { TRPCError } from "@trpc/server";

export const dealTasksRouter = router({
  // ── List tasks for a deal ────────────────────────────────────────────────
  getDealTasks: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const tenantId = (ctx.user as any).tenantId;

      // Verify deal belongs to tenant
      const [deal] = await db
        .select({ id: deals.id })
        .from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)))
        .limit(1);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const rows = await db
        .select({
          id: dealTasks.id,
          dealId: dealTasks.dealId,
          title: dealTasks.title,
          description: dealTasks.description,
          status: dealTasks.status,
          priority: dealTasks.priority,
          dueDate: dealTasks.dueDate,
          completedAt: dealTasks.completedAt,
          source: dealTasks.source,
          screeningId: dealTasks.screeningId,
          createdAt: dealTasks.createdAt,
          updatedAt: dealTasks.updatedAt,
          assignedTo: dealTasks.assignedTo,
          createdBy: dealTasks.createdBy,
          assigneeName: users.name,
          assigneeEmail: users.email,
        })
        .from(dealTasks)
        .leftJoin(users, eq(users.id, dealTasks.assignedTo))
        .where(and(eq(dealTasks.dealId, input.dealId), eq(dealTasks.tenantId, tenantId)))
        .orderBy(
          asc(dealTasks.status),          // pending first
          desc(dealTasks.priority),        // critical > high > medium > low
          asc(dealTasks.dueDate)
        );

      return rows;
    }),

  // ── Create a task ────────────────────────────────────────────────────────
  createDealTask: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      title: z.string().min(1).max(255),
      description: z.string().optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      assignedTo: z.number().int().positive().optional(),
      dueDate: z.date().optional(),
      source: z.enum(["manual", "automation", "screening"]).default("manual"),
      screeningId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      // Verify deal belongs to tenant
      const [deal] = await db
        .select({ id: deals.id })
        .from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)))
        .limit(1);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      const [result] = await db.insert(dealTasks).values({
        dealId: input.dealId,
        tenantId,
        title: input.title,
        description: input.description ?? null,
        status: "pending",
        priority: input.priority,
        assignedTo: input.assignedTo ?? null,
        createdBy: userId,
        dueDate: input.dueDate ?? null,
        source: input.source,
        screeningId: input.screeningId ?? null,
      });

      return { id: (result as any).insertId, success: true };
    }),

  // ── Update a task ────────────────────────────────────────────────────────
  updateDealTask: protectedProcedure
    .input(z.object({
      taskId: z.number().int().positive(),
      title: z.string().min(1).max(255).optional(),
      description: z.string().optional(),
      status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
      assignedTo: z.number().int().positive().nullable().optional(),
      dueDate: z.date().nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const tenantId = (ctx.user as any).tenantId;

      const [task] = await db
        .select({ id: dealTasks.id })
        .from(dealTasks)
        .where(and(eq(dealTasks.id, input.taskId), eq(dealTasks.tenantId, tenantId)))
        .limit(1);
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });

      const updates: Record<string, unknown> = {};
      if (input.title !== undefined) updates.title = input.title;
      if (input.description !== undefined) updates.description = input.description;
      if (input.priority !== undefined) updates.priority = input.priority;
      if (input.assignedTo !== undefined) updates.assignedTo = input.assignedTo;
      if (input.dueDate !== undefined) updates.dueDate = input.dueDate;
      if (input.status !== undefined) {
        updates.status = input.status;
        if (input.status === "completed") updates.completedAt = new Date();
        if (input.status !== "completed") updates.completedAt = null;
      }

      if (Object.keys(updates).length > 0) {
        await db
          .update(dealTasks)
          .set(updates as any)
          .where(eq(dealTasks.id, input.taskId));
      }

      return { success: true };
    }),

  // ── Delete (cancel) a task ───────────────────────────────────────────────
  deleteDealTask: protectedProcedure
    .input(z.object({ taskId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const tenantId = (ctx.user as any).tenantId;

      const [task] = await db
        .select({ id: dealTasks.id })
        .from(dealTasks)
        .where(and(eq(dealTasks.id, input.taskId), eq(dealTasks.tenantId, tenantId)))
        .limit(1);
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });

      await db
        .update(dealTasks)
        .set({ status: "cancelled" })
        .where(eq(dealTasks.id, input.taskId));

      return { success: true };
    }),
});
