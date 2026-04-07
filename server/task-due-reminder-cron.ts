/**
 * Task Due-Date Reminder Cron  (Batch 40 — updated Batch 41 + Batch 42)
 *
 * Runs daily at 08:00. For each tenant, reads `taskReminderHours` (default 24 h)
 * and `screeningTaskReminderHours` (0 = use taskReminderHours) from tenantSettings,
 * then finds all deal_tasks where:
 *   - status is 'pending' or 'in_progress'
 *   - dueDate is within the next <window> hours  (window depends on task source)
 *   - a task_due_reminder notification has NOT already been sent today
 *
 * Batch 42: per-source override
 *   - Tasks with source = 'screening' use screeningTaskReminderHours when > 0
 *   - All other tasks (source = 'manual' or null) use taskReminderHours
 */

import cron from "node-cron";
import { and, eq, lte, gte, isNotNull, ne } from "drizzle-orm";
import { getDb } from "./db";
import { dealTasks, borrowerNotifications, tenantSettings } from "../../drizzle/schema";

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
  const db = await getDb();
  if (!db) return { notified: 0 };

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  // ── 1. Load per-tenant reminder windows ──────────────────────────────────
  const settingsRows = await db
    .select({
      tenantId: tenantSettings.tenantId,
      taskReminderHours: tenantSettings.taskReminderHours,
      screeningTaskReminderHours: tenantSettings.screeningTaskReminderHours,
    })
    .from(tenantSettings);

  // Map: tenantId → { defaultMs, screeningMs }
  const tenantWindows = new Map<number, { defaultMs: number; screeningMs: number }>();
  for (const row of settingsRows) {
    if (row.tenantId == null) continue;
    const defaultHours = row.taskReminderHours ?? 24;
    const screeningHours =
      (row.screeningTaskReminderHours ?? 0) > 0
        ? row.screeningTaskReminderHours!
        : defaultHours; // fall back to default when 0
    tenantWindows.set(row.tenantId, {
      defaultMs: defaultHours * 60 * 60 * 1000,
      screeningMs: screeningHours * 60 * 60 * 1000,
    });
  }
  const fallbackDefaultMs = 24 * 60 * 60 * 1000;

  // ── 2. Fetch candidates within the maximum window across all tenants ──────
  const allWindowsMs = Array.from(tenantWindows.values()).flatMap(w => [w.defaultMs, w.screeningMs]);
  const maxWindowMs = Math.max(fallbackDefaultMs, ...allWindowsMs);
  const maxFutureDate = new Date(now.getTime() + maxWindowMs);

  const candidateTasks = await db
    .select({
      id: dealTasks.id,
      dealId: dealTasks.dealId,
      tenantId: dealTasks.tenantId,
      title: dealTasks.title,
      dueDate: dealTasks.dueDate,
      assignedTo: dealTasks.assignedTo,
      source: (dealTasks as any).source, // 'screening' | 'manual' | null
    })
    .from(dealTasks)
    .where(
      and(
        isNotNull(dealTasks.dueDate),
        isNotNull(dealTasks.assignedTo),
        lte(dealTasks.dueDate, maxFutureDate),
        gte(dealTasks.dueDate, now),
        ne(dealTasks.status, "completed"),
        ne(dealTasks.status, "cancelled")
      )
    );

  if (candidateTasks.length === 0) return { notified: 0 };

  // ── 3. Deduplicate: skip tasks already notified today ────────────────────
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

  // ── 4. Insert notifications ───────────────────────────────────────────────
  let notified = 0;
  for (const task of candidateTasks) {
    if (!task.assignedTo || !task.dueDate || task.tenantId == null) continue;

    // Apply per-tenant, per-source window filter
    const windows = tenantWindows.get(task.tenantId) ?? { defaultMs: fallbackDefaultMs, screeningMs: fallbackDefaultMs };
    const isScreening = task.source === "screening";
    const windowMs = isScreening ? windows.screeningMs : windows.defaultMs;
    const windowCutoff = new Date(now.getTime() + windowMs);
    if (task.dueDate > windowCutoff) continue; // outside this tenant+source window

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
