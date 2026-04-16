/**
 * Deal Tasks Router  (Batch 39 + 40)
 *
 * Procedures:
 *  - tasks.getDealTasks        — List all tasks for a deal (with assigneeName from users join)
 *  - tasks.createDealTask      — Create a task; inserts task_assigned notification for assignee
 *  - tasks.updateDealTask      — Update status, priority, assignee, due date
 *  - tasks.deleteDealTask      — Soft-delete (set status to cancelled)
 *  - tasks.bulkUpdateTasks     — Batch mark-complete / reassign / change priority; returns { updated, success: true }
 */

import { z } from "zod";
import { eq, and, desc, asc, inArray, ne, count, lt, isNotNull } from "drizzle-orm";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { dealTasks, deals, users, borrowerNotifications, tenantSettings } from "../../drizzle/schema";
import { TRPCError } from "@trpc/server";
import { sendEmail } from "../_core/email";

// ── Helper: insert a task_assigned notification for the assignee ─────────────
async function insertTaskAssignedNotification(
  db: ReturnType<typeof getDb>,
  opts: {
    assignedTo: number;
    tenantId: number;
    dealId: number;
    taskTitle: string;
    dueDate?: Date | null;
  }
) {
  try {
    const duePart = opts.dueDate
      ? ` — due ${opts.dueDate.toLocaleDateString()}`
      : "";
    await db.insert(borrowerNotifications).values({
      loanId: opts.dealId,   // reuse loanId column as dealId reference
      tenantId: opts.tenantId,
      type: "task_assigned",
      title: "New task assigned",
      body: `"${opts.taskTitle}"${duePart} has been assigned to you.`,
      isRead: false,
    } as any);
  } catch {
    // Non-fatal — notification failure must not block task creation
  }
}

export const dealTasksRouter = router({
  // ── Dry-run escalation preview (Batch 43) ─────────────────────────────────
  previewEscalations: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb() as any;
      const tenantId = (ctx.user as any).tenantId;
      const now = new Date();

      // Read this tenant's escalation threshold
      const [settings] = await db
        .select({ taskEscalationOverdueDays: tenantSettings.taskEscalationOverdueDays })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);

      const thresholdDays = settings?.taskEscalationOverdueDays ?? 2;
      const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

      // Find medium-priority overdue tasks that would be escalated
      const candidates = await db
        .select({
          id: dealTasks.id,
          dealId: dealTasks.dealId,
          title: dealTasks.title,
          priority: dealTasks.priority,
          status: dealTasks.status,
          dueDate: dealTasks.dueDate,
          assignedTo: dealTasks.assignedTo,
        })
        .from(dealTasks)
        .where(
          and(
            eq(dealTasks.tenantId, tenantId),
            eq(dealTasks.priority, "medium"),
            isNotNull(dealTasks.dueDate),
            lt(dealTasks.dueDate, thresholdCutoff),
            ne(dealTasks.status, "completed"),
            ne(dealTasks.status, "cancelled")
          )
        )
        .orderBy(asc(dealTasks.dueDate));

      return {
        thresholdDays,
        thresholdCutoff: thresholdCutoff.toISOString(),
        tasks: candidates.map((t: any) => ({
          ...t,
          overdueDays: Math.floor((now.getTime() - (t.dueDate?.getTime() ?? now.getTime())) / (24 * 60 * 60 * 1000)),
        })),
      };
    }),

  // ── Batch 44: All open tasks assigned to the current user (cross-deal) ──────
  getMyTasks: protectedProcedure
    .input(z.object({
      status: z.enum(["pending", "in_progress", "completed", "cancelled", "all"]).default("all"),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await requireDb() as any;
      const userId = (ctx.user as any).id;
      const tenantId = (ctx.user as any).tenantId;
      const statusFilter = input?.status ?? "all";

      const conditions = [
        eq(dealTasks.assignedTo, userId),
        eq(dealTasks.tenantId, tenantId),
      ];
      if (statusFilter !== "all") {
        conditions.push(eq(dealTasks.status, statusFilter as "pending" | "in_progress" | "completed" | "cancelled"));
      } else {
        // Default: exclude completed/cancelled
        conditions.push(ne(dealTasks.status, "completed"));
        conditions.push(ne(dealTasks.status, "cancelled"));
      }

      const rows = await db
        .select({
          id: dealTasks.id,
          dealId: dealTasks.dealId,
          title: dealTasks.title,
          description: dealTasks.description,
          status: dealTasks.status,
          priority: dealTasks.priority,
          dueDate: dealTasks.dueDate,
          source: dealTasks.source,
          createdAt: dealTasks.createdAt,
          dealTitle: deals.coBorrowerName,
        })
        .from(dealTasks)
        .leftJoin(deals, eq(deals.id, dealTasks.dealId))
        .where(and(...conditions))
        .orderBy(desc(dealTasks.priority), asc(dealTasks.dueDate));

      return rows;
    }),

  // ── Count open tasks assigned to the current user (Batch 41 sidebar badge) ───
  getMyOpenTaskCount: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb() as any;
      const userId = (ctx.user as any).id;
      const tenantId = (ctx.user as any).tenantId;

      const [row] = await db
        .select({ total: count() })
        .from(dealTasks)
        .where(
          and(
            eq(dealTasks.assignedTo, userId),
            eq(dealTasks.tenantId, tenantId),
            ne(dealTasks.status, "completed"),
            ne(dealTasks.status, "cancelled")
          )
        );

      return { count: row?.total ?? 0 };
    }),

  // ── List tasks for a deal ───────────────────────────────────────
  getDealTasks: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb() as any;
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
      const db = await requireDb() as any;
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

      const newTaskId = (result as any).insertId as number;

      // ── Batch 40: notify assignee via bell badge ─────────────────────────
      if (input.assignedTo && input.assignedTo !== userId) {
        await insertTaskAssignedNotification(db, {
          assignedTo: input.assignedTo,
          tenantId,
          dealId: input.dealId,
          taskTitle: input.title,
          dueDate: input.dueDate ?? null,
        });
      }

      return { id: newTaskId, success: true };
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
      const db = await requireDb() as any;
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      const [task] = await db
        .select({ id: dealTasks.id, dealId: dealTasks.dealId, title: dealTasks.title, assignedTo: dealTasks.assignedTo })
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

      // ── Batch 40: notify new assignee if reassigned ──────────────────────
      if (
        input.assignedTo !== undefined &&
        input.assignedTo !== null &&
        input.assignedTo !== task.assignedTo &&
        input.assignedTo !== userId
      ) {
        await insertTaskAssignedNotification(db, {
          assignedTo: input.assignedTo,
          tenantId,
          dealId: task.dealId,
          taskTitle: input.title ?? task.title,
          dueDate: input.dueDate ?? null,
        });
      }

      return { success: true };
    }),

  // ── Delete (cancel) a task ───────────────────────────────────────────────
  deleteDealTask: protectedProcedure
    .input(z.object({ taskId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb() as any;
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

  // ── Bulk update tasks (Batch 40) ─────────────────────────────────────────
  // Returns { updated: number, success: true } after bulk operation
  bulkUpdateTasks: protectedProcedure
    // Resolves with { updated: count, success: true }
    .input(z.object({
      taskIds: z.array(z.number().int().positive()).min(1).max(100),
      action: z.enum(["mark_complete", "reassign", "change_priority", "reset_to_medium"]),
      // For reassign
      assignedTo: z.number().int().positive().optional(),
      // For change_priority
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb() as any;
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;

      // Verify all tasks belong to this tenant
      const ownedTasks = await db
        .select({ id: dealTasks.id, dealId: dealTasks.dealId, title: dealTasks.title })
        .from(dealTasks)
        .where(and(
          inArray(dealTasks.id, input.taskIds),
          eq(dealTasks.tenantId, tenantId)
        ));

      if (ownedTasks.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No matching tasks found" });
      }

      const ownedIds = ownedTasks.map((t: any) => t.id);

      if (input.action === "mark_complete") {
        await db
          .update(dealTasks)
          .set({ status: "completed", completedAt: new Date() } as any)
          .where(inArray(dealTasks.id, ownedIds));

      } else if (input.action === "reassign") {
        if (!input.assignedTo) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "assignedTo is required for reassign" });
        }
        await db
          .update(dealTasks)
          .set({ assignedTo: input.assignedTo } as any)
          .where(inArray(dealTasks.id, ownedIds));

        // Notify new assignee once with a summary
        if (input.assignedTo !== userId) {
          try {
            const dealIds = [...new Set(ownedTasks.map((t: any) => t.dealId))];
            await db.insert(borrowerNotifications).values({
              loanId: dealIds[0],
              tenantId,
              type: "task_assigned",
              title: `${ownedIds.length} task${ownedIds.length > 1 ? "s" : ""} assigned to you`,
              body: `You have been assigned ${ownedIds.length} deal task${ownedIds.length > 1 ? "s" : ""}.`,
              isRead: false,
            } as any);
          } catch { /* non-fatal */ }
        }

      } else if (input.action === "change_priority") {
        if (!input.priority) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "priority is required for change_priority" });
        }
        await db
          .update(dealTasks)
          .set({ priority: input.priority } as any)
          .where(inArray(dealTasks.id, ownedIds));

      } else if (input.action === "reset_to_medium") {
        // De-escalate auto-promoted tasks back to medium priority
        await db
          .update(dealTasks)
          .set({ priority: "medium" } as any)
          .where(inArray(dealTasks.id, ownedIds));

        // Notify each unique assignee that their tasks were de-escalated
        try {
          // Fetch assignedTo for the owned tasks so we can group by assignee
          const tasksWithAssignees = await db
            .select({ id: dealTasks.id, dealId: dealTasks.dealId, title: dealTasks.title, assignedTo: dealTasks.assignedTo })
            .from(dealTasks)
            .where(inArray(dealTasks.id, ownedIds));

          // Group tasks by assignee
          const byAssignee = new Map<number, typeof tasksWithAssignees>();
          for (const t of tasksWithAssignees) {
            if (!t.assignedTo) continue;
            if (!byAssignee.has(t.assignedTo)) byAssignee.set(t.assignedTo, []);
            byAssignee.get(t.assignedTo)!.push(t);
          }

          // Insert one notification per assignee (skip if actor is the only assignee)
          for (const [assigneeId, assigneeTasks] of byAssignee) {
            if (assigneeId === userId) continue; // skip self-notification
            const count = assigneeTasks.length;
            const dealId = assigneeTasks[0].dealId;
            const titles = assigneeTasks.slice(0, 3).map((t: any) => `"${t.title}"`).join(", ");
            const suffix = count > 3 ? ` and ${count - 3} more` : "";
            await db.insert(borrowerNotifications).values({
              loanId: dealId,
              tenantId,
              type: "task_assigned",
              title: `${count} task${count > 1 ? "s" : ""} reset to Medium priority`,
              body: `A supervisor has de-escalated ${count} task${count > 1 ? "s" : ""} assigned to you back to Medium priority: ${titles}${suffix}.`,
              isRead: false,
            } as any);
          }
        } catch { /* non-fatal */ }
      }

      return { updated: ownedIds.length, success: true };
    }),

  // ── Batch 44: Send escalation dry-run preview to the current user's email ───
  sendEscalationPreviewEmail: protectedProcedure
    .mutation(async ({ ctx }) => {
      const db = await requireDb() as any;
      const tenantId = (ctx.user as any).tenantId;
      const userEmail = (ctx.user as any).email;
      const userName = (ctx.user as any).name ?? userEmail;
      const now = new Date();

      const [settings] = await db
        .select({ taskEscalationOverdueDays: tenantSettings.taskEscalationOverdueDays })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);

      const thresholdDays = settings?.taskEscalationOverdueDays ?? 2;
      const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

      const candidates = await db
        .select({
          id: dealTasks.id,
          dealId: dealTasks.dealId,
          title: dealTasks.title,
          status: dealTasks.status,
          dueDate: dealTasks.dueDate,
        })
        .from(dealTasks)
        .where(
          and(
            eq(dealTasks.tenantId, tenantId),
            eq(dealTasks.priority, "medium"),
            isNotNull(dealTasks.dueDate),
            lt(dealTasks.dueDate, thresholdCutoff),
            ne(dealTasks.status, "completed"),
            ne(dealTasks.status, "cancelled")
          )
        )
        .orderBy(asc(dealTasks.dueDate));

      if (!userEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No email address on your account" });

      const rows = candidates.map((t: any) => {
        const overdueDays = Math.floor((now.getTime() - (t.dueDate?.getTime() ?? now.getTime())) / (24 * 60 * 60 * 1000));
        return `<tr style="border-bottom:1px solid #e5e7eb">
          <td style="padding:8px 12px;font-size:13px">${t.title}</td>
          <td style="padding:8px 12px;font-size:13px;text-transform:capitalize">${t.status.replace(/_/g, " ")}</td>
          <td style="padding:8px 12px;font-size:13px">${t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}</td>
          <td style="padding:8px 12px;font-size:13px;color:#d97706;font-weight:600">${overdueDays}d overdue</td>
        </tr>`;
      }).join("");

      const html = `
        <div style="font-family:sans-serif;max-width:640px;margin:0 auto">
          <h2 style="color:#1f2937">Escalation Dry-Run Preview</h2>
          <p style="color:#6b7280;font-size:14px">Hi ${userName},</p>
          <p style="color:#6b7280;font-size:14px">
            The following <strong>${candidates.length} task${candidates.length !== 1 ? "s" : ""}</strong> would be auto-escalated
            from <em>Medium</em> to <em>High</em> priority if the nightly cron ran right now
            (threshold: ${thresholdDays} day${thresholdDays !== 1 ? "s" : ""} overdue).
          </p>
          ${candidates.length === 0
            ? "<p style=\"color:#059669;font-weight:600\">No tasks would be escalated — all medium tasks are within the threshold.</p>"
            : `<table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden">
              <thead><tr style="background:#f9fafb">
                <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280">Task</th>
                <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280">Status</th>
                <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280">Due Date</th>
                <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280">Overdue</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>`
          }
          <p style="color:#9ca3af;font-size:12px;margin-top:24px">Sent from LendAutomate — Escalation Dry-Run Preview</p>
        </div>`;

      const result = await sendEmail({
        to: userEmail,
        subject: `[LendAutomate] Escalation Preview — ${candidates.length} task${candidates.length !== 1 ? "s" : ""} would be escalated`,
        html,
      });

      return { sent: result.sent, count: candidates.length };
    }),

  /**
   * tasks.unsubscribeDigest — public one-click unsubscribe
   * Verifies a signed HMAC token and sets scheduleEscalationDigest = "off"
   * for the tenant identified in the token. No login required.
   */
  unsubscribeDigest: publicProcedure
    .input(z.object({
      token: z.string().min(1),
      tenantId: z.number().int().positive(),
      // Optional: caller's origin so we can build the re-subscribe URL
      origin: z.string().url().optional(),
    }))
    .mutation(async ({ input }) => {
      const { createHmac } = await import("node:crypto");
      const secret = process.env.JWT_SECRET ?? "";
      const expected = createHmac("sha256", secret)
        .update(`unsub:${input.tenantId}`)
        .digest("hex");
      if (input.token !== expected) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid or expired unsubscribe token." });
      }
      const db = await requireDb() as any;
      await db
        .update(tenantSettings)
        .set({ scheduleEscalationDigest: "off" })
        .where(eq(tenantSettings.tenantId, input.tenantId));

      // Build re-subscribe token (same HMAC with different prefix)
      const resubToken = createHmac("sha256", secret)
        .update(`resub:${input.tenantId}`)
        .digest("hex");
      const origin = input.origin ?? "https://app.example.com";
      const resubUrl = `${origin}/tasks/resubscribe?tenantId=${input.tenantId}&token=${resubToken}`;

      // Look up admin email(s) for this tenant to send confirmation
      try {
        const admins = await db
          .select({ email: users.email, name: users.name })
          .from(users)
          .where(and(eq(users.tenantId, input.tenantId), eq(users.role, "admin")));
        for (const admin of admins) {
          if (!admin.email) continue;
          await sendEmail({
            to: admin.email,
            subject: "You've been unsubscribed from escalation digests",
            html: `
              <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px">
                <h2 style="margin:0 0 12px">Escalation digest unsubscribed</h2>
                <p>Hi ${admin.name ?? "Admin"},</p>
                <p>You (or someone using your email) has unsubscribed from the nightly escalation digest for your organisation. No further digest emails will be sent.</p>
                <p>If this was a mistake, you can re-enable the digest with one click:</p>
                <p style="text-align:center;margin:24px 0">
                  <a href="${resubUrl}" style="background:#f59e0b;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;font-weight:600">Re-subscribe to digest</a>
                </p>
                <p style="font-size:12px;color:#888">You can also change your digest preference at any time in Tenant Settings → Task Reminders.</p>
              </div>
            `,
          });
        }
      } catch {
        // Non-fatal — unsubscribe succeeded even if confirmation email fails
      }

      return { success: true };
    }),

  /**
   * tasks.resubscribeDigest — public one-click re-subscribe
   * Verifies a signed HMAC token and sets scheduleEscalationDigest = "daily"
   */
  resubscribeDigest: publicProcedure
    .input(z.object({
      token: z.string().min(1),
      tenantId: z.number().int().positive(),
    }))
    .mutation(async ({ input }) => {
      const { createHmac } = await import("node:crypto");
      const secret = process.env.JWT_SECRET ?? "";
      const expected = createHmac("sha256", secret)
        .update(`resub:${input.tenantId}`)
        .digest("hex");
      if (input.token !== expected) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid or expired re-subscribe token." });
      }
      const db = await requireDb() as any;
      await db
        .update(tenantSettings)
        .set({ scheduleEscalationDigest: "daily" })
        .where(eq(tenantSettings.tenantId, input.tenantId));
      return { success: true };
    }),
});
