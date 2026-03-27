/**
 * Task Priority Escalation Cron  (Batch 41 — updated Batch 42)
 *
 * Runs daily at 09:00. For each tenant, reads `taskEscalationOverdueDays`
 * from tenantSettings (default 2 days) and:
 *   1. Finds all deal_tasks where:
 *      - priority = 'medium'
 *      - status is 'pending' or 'in_progress'
 *      - dueDate < (now - taskEscalationOverdueDays)
 *   2. Updates their priority to 'high'
 *   3. Inserts a task_assigned-style notification so the assignee is alerted
 *   4. [Batch 42] Writes an audit_log row (entityType: "deal_task", action: "priority_escalated")
 *      so lenders can review which tasks were auto-promoted and when.
 *
 * Deduplication: a task is only escalated once — after escalation its
 * priority becomes 'high' so it will not match the medium filter again.
 */

import cron from "node-cron";
import { and, eq, lt, isNotNull, ne } from "drizzle-orm";
import { getDb } from "./db";
import { dealTasks, borrowerNotifications, tenantSettings, auditLog } from "../drizzle/schema";

export function startTaskPriorityEscalationCron() {
  // Run every day at 09:00 server time
  cron.schedule("0 9 * * *", async () => {
    try {
      await runTaskPriorityEscalation();
    } catch (err) {
      console.error("[TaskEscalation] Cron error:", err);
    }
  });
  console.log("[TaskEscalation] Cron scheduled (daily at 09:00)");
}

export async function runTaskPriorityEscalation(): Promise<{ escalated: number }> {
  const db = getDb();
  if (!db) return { escalated: 0 };

  const now = new Date();

  // ── 1. Load per-tenant escalation thresholds ─────────────────────────────
  const settingsRows = await db
    .select({ tenantId: tenantSettings.tenantId, taskEscalationOverdueDays: tenantSettings.taskEscalationOverdueDays })
    .from(tenantSettings);

  const tenantThresholdDays = new Map<number, number>();
  for (const row of settingsRows) {
    if (row.tenantId != null) {
      tenantThresholdDays.set(row.tenantId, row.taskEscalationOverdueDays ?? 2);
    }
  }
  const defaultThresholdDays = 2;

  // ── 2. Find all medium-priority overdue active tasks ─────────────────────
  // We fetch tasks overdue by at least 1 day, then filter per-tenant threshold in JS
  const oneDayAgo = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);

  const candidateTasks = await db
    .select({
      id: dealTasks.id,
      dealId: dealTasks.dealId,
      tenantId: dealTasks.tenantId,
      title: dealTasks.title,
      dueDate: dealTasks.dueDate,
      assignedTo: dealTasks.assignedTo,
    })
    .from(dealTasks)
    .where(
      and(
        eq(dealTasks.priority, "medium"),
        isNotNull(dealTasks.dueDate),
        lt(dealTasks.dueDate, oneDayAgo),
        ne(dealTasks.status, "completed"),
        ne(dealTasks.status, "cancelled")
      )
    );

  if (candidateTasks.length === 0) return { escalated: 0 };

  // ── 3. Escalate, notify, and audit ───────────────────────────────────────
  let escalated = 0;
  for (const task of candidateTasks) {
    if (!task.dueDate || task.tenantId == null) continue;

    // Apply per-tenant threshold
    const thresholdDays = tenantThresholdDays.get(task.tenantId) ?? defaultThresholdDays;
    const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);
    if (task.dueDate >= thresholdCutoff) continue; // not overdue long enough

    try {
      // Update priority to high
      await db
        .update(dealTasks)
        .set({ priority: "high", updatedAt: now })
        .where(eq(dealTasks.id, task.id));

      const overdueMs = now.getTime() - task.dueDate.getTime();
      const overdueDays = Math.floor(overdueMs / (24 * 60 * 60 * 1000));

      // Insert notification for assignee (if assigned)
      if (task.assignedTo) {
        await db.insert(borrowerNotifications).values({
          loanId: task.dealId,
          tenantId: task.tenantId,
          type: "task_assigned",
          title: "Task escalated to High priority",
          body: `"${task.title}" has been automatically escalated to High priority — it is ${overdueDays} day${overdueDays !== 1 ? "s" : ""} overdue.`,
          isRead: false,
        } as any);
      }

      // [Batch 42] Write audit trail entry
      try {
        await db.insert(auditLog).values({
          tenantId: task.tenantId,
          userId: null,           // system action — no user actor
          userEmail: "system",
          entityType: "deal_task",
          entityId: String(task.id),
          action: "priority_escalated",
          before: { priority: "medium" },
          after: { priority: "high" },
          metadata: {
            dealId: task.dealId,
            taskTitle: task.title,
            overdueDays,
            thresholdDays,
            escalatedAt: now.toISOString(),
          },
        } as any);
      } catch (auditErr) {
        // Non-fatal: escalation still counts even if audit write fails
        console.error(`[TaskEscalation] Audit log write failed for task ${task.id}:`, auditErr);
      }

      escalated++;
    } catch (err) {
      console.error(`[TaskEscalation] Failed to escalate task ${task.id}:`, err);
    }
  }

  console.log(`[TaskEscalation] Escalated ${escalated} medium tasks to high priority.`);
  return { escalated };
}
