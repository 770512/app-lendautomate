/**
 * Task Due-Date Reminder Cron  (Batch 40)
 *
 * Runs daily. Finds all deal_tasks where:
 *   - status is 'pending' or 'in_progress'
 *   - dueDate is within the next 24 hours
 *   - a task_due_reminder notification has NOT already been sent today
 *
 * Inserts a borrower_notifications row (type: task_due_reminder) for the
 * assignee so their bell badge lights up.
 */

import cron from "node-cron";
import { and, eq, lte, gte, isNotNull, ne } from "drizzle-orm";
import { getDb } from "./db";
import { dealTasks, borrowerNotifications } from "../drizzle/schema";

export function startTaskDueReminderCron() {
  // Run every day at 08:00 server time
  cron.schedule("0 8 * * *", async () => {
    try {
      await runTaskDueReminders();
    } catch (err) {
      console.error("[TaskDueReminder] Cron error:", err);
    }
  });

  console.log("[TaskDueReminder] Cron scheduled (daily at 08:00)");
}

export async function runTaskDueReminders(): Promise<{ notified: number }> {
  const db = getDb();
  if (!db) return { notified: 0 };

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  // Find tasks due within 24 hours that are still active and have an assignee
  const dueSoonTasks = await db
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
        isNotNull(dealTasks.dueDate),
        isNotNull(dealTasks.assignedTo),
        lte(dealTasks.dueDate, in24h),
        gte(dealTasks.dueDate, now),
        ne(dealTasks.status, "completed"),
        ne(dealTasks.status, "cancelled")
      )
    );

  if (dueSoonTasks.length === 0) return { notified: 0 };

  // Check which assignees already received a reminder today for each task
  const existingReminders = await db
    .select({
      loanId: borrowerNotifications.loanId,
      tenantId: borrowerNotifications.tenantId,
    })
    .from(borrowerNotifications)
    .where(
      and(
        eq(borrowerNotifications.type, "task_due_reminder"),
        gte(borrowerNotifications.createdAt, todayStart)
      )
    );

  const alreadyNotifiedKeys = new Set(
    existingReminders.map(r => `${r.tenantId}:${r.loanId}`)
  );

  let notified = 0;
  for (const task of dueSoonTasks) {
    if (!task.assignedTo || !task.dueDate) continue;

    const key = `${task.tenantId}:${task.dealId}`;
    if (alreadyNotifiedKeys.has(key)) continue;

    const dueStr = task.dueDate.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    try {
      await db.insert(borrowerNotifications).values({
        loanId: task.dealId,
        tenantId: task.tenantId,
        type: "task_due_reminder",
        title: "Task due soon",
        body: `"${task.title}" is due ${dueStr}. Please complete it on time.`,
        isRead: false,
      } as any);

      alreadyNotifiedKeys.add(key);
      notified++;
    } catch (err) {
      console.error(`[TaskDueReminder] Failed to notify task ${task.id}:`, err);
    }
  }

  console.log(`[TaskDueReminder] Notified ${notified} assignees for due tasks.`);
  return { notified };
}
