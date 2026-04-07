/**
 * Task Priority Escalation Cron  (Batch 41 — updated Batch 42, Batch 45)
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
 *   5. [Batch 45] If scheduleEscalationDigest = "daily" (every run) or "weekly" (Mondays only),
 *      emails all tenant admins a summary of would-be escalations for that tenant.
 *
 * Deduplication: a task is only escalated once — after escalation its
 * priority becomes 'high' so it will not match the medium filter again.
 */

import cron from "node-cron";
import { createHmac } from "node:crypto";
import { and, eq, lt, isNotNull, ne, inArray } from "drizzle-orm";
import { getDb } from "./db";
import { dealTasks, borrowerNotifications, tenantSettings, auditLog, users } from "../../drizzle/schema";
import { sendEmail } from "./_core/email";

/** Generate a deterministic HMAC token for one-click unsubscribe. */
function makeUnsubToken(tenantId: number): string {
  const secret = process.env.JWT_SECRET ?? "";
  return createHmac("sha256", secret).update(`unsub:${tenantId}`).digest("hex");
}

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
  const db = await getDb();
  if (!db) return { escalated: 0 };

  const now = new Date();
  const isMonday = now.getDay() === 1;

  // ── 1. Load per-tenant escalation thresholds + digest schedule ───────────
  const settingsRows = await db
    .select({
      tenantId: tenantSettings.tenantId,
      taskEscalationOverdueDays: tenantSettings.taskEscalationOverdueDays,
      scheduleEscalationDigest: tenantSettings.scheduleEscalationDigest,
    })
    .from(tenantSettings);

  const tenantThresholdDays = new Map<number, number>();
  const tenantDigestSchedule = new Map<number, string>();
  for (const row of settingsRows) {
    if (row.tenantId != null) {
      tenantThresholdDays.set(row.tenantId, row.taskEscalationOverdueDays ?? 2);
      tenantDigestSchedule.set(row.tenantId, row.scheduleEscalationDigest ?? "off");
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
  // Track escalated tasks per tenant for the digest
  const escalatedByTenant = new Map<number, Array<{ title: string; dealId: number; overdueDays: number }>>();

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

      // Accumulate for digest
      const tenantList = escalatedByTenant.get(task.tenantId) ?? [];
      tenantList.push({ title: task.title, dealId: task.dealId, overdueDays });
      escalatedByTenant.set(task.tenantId, tenantList);

      escalated++;
    } catch (err) {
      console.error(`[TaskEscalation] Failed to escalate task ${task.id}:`, err);
    }
  }

  // ── 4. [Batch 45] Send digest emails to tenant admins ────────────────────
  const tenantIdsWithEscalations = Array.from(escalatedByTenant.keys());
  if (tenantIdsWithEscalations.length > 0) {
    for (const tenantId of tenantIdsWithEscalations) {
      const schedule = tenantDigestSchedule.get(tenantId) ?? "off";
      if (schedule === "off") continue;
      if (schedule === "weekly" && !isMonday) continue;

      const escalatedTasks = escalatedByTenant.get(tenantId) ?? [];

      try {
        // Fetch all admin users for this tenant
        const adminUsers = await db
          .select({ email: users.email, name: users.name })
          .from(users)
          .where(
            and(
              eq(users.tenantId, tenantId),
              eq(users.role, "admin"),
              eq(users.status, "active")
            )
          );

        if (adminUsers.length === 0) continue;

        const tableRows = escalatedTasks
          .map(
            (t) =>
              `<tr>
                <td style="padding:6px 12px;border-bottom:1px solid #f0f0f0;">${t.title}</td>
                <td style="padding:6px 12px;border-bottom:1px solid #f0f0f0;text-align:center;">Deal #${t.dealId}</td>
                <td style="padding:6px 12px;border-bottom:1px solid #f0f0f0;text-align:center;color:#b45309;font-weight:600;">${t.overdueDays}d overdue</td>
              </tr>`
          )
          .join("");

        // Build per-tenant unsubscribe URL (appended per-admin email below)
        const unsubToken = makeUnsubToken(tenantId);
        const appOrigin = process.env.APP_ORIGIN ?? "https://app.lendautomate.com";
        const unsubUrl = `${appOrigin}/tasks/unsubscribe?tenantId=${tenantId}&token=${unsubToken}`;

        const baseHtml = `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a;">
            <h2 style="color:#b45309;margin-bottom:4px;">Task Escalation Digest</h2>
            <p style="color:#666;font-size:14px;margin-top:0;">${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
            <p style="font-size:15px;">The nightly escalation cron promoted <strong>${escalatedTasks.length} task${escalatedTasks.length !== 1 ? "s" : ""}</strong> from <em>medium</em> to <strong>high</strong> priority:</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:12px;">
              <thead>
                <tr style="background:#fef3c7;">
                  <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #fde68a;">Task</th>
                  <th style="padding:8px 12px;text-align:center;border-bottom:2px solid #fde68a;">Deal</th>
                  <th style="padding:8px 12px;text-align:center;border-bottom:2px solid #fde68a;">Days Overdue</th>
                </tr>
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
            <p style="font-size:13px;color:#999;margin-top:24px;">
              This digest is sent ${schedule === "weekly" ? "every Monday" : "daily"} at 09:00.
              To change the schedule, go to <strong>Tenant Settings → Task Reminders &amp; Escalation</strong>.
            </p>
            <p style="font-size:11px;color:#ccc;margin-top:8px;border-top:1px solid #f0f0f0;padding-top:8px;">
              Don't want these emails?
              <a href="${unsubUrl}" style="color:#b45309;text-decoration:underline;">Unsubscribe from escalation digests</a>
              (no login required).
            </p>
          </div>`;

        for (const admin of adminUsers) {
          try {
            await sendEmail({
              to: admin.email,
              subject: `[Escalation Digest] ${escalatedTasks.length} task${escalatedTasks.length !== 1 ? "s" : ""} promoted to High — ${now.toLocaleDateString()}`,
              html: baseHtml,
            });
          } catch (emailErr) {
            console.error(`[TaskEscalation] Digest email failed for ${admin.email}:`, emailErr);
          }
        }

        console.log(`[TaskEscalation] Digest sent to ${adminUsers.length} admin(s) for tenant ${tenantId}.`);
      } catch (digestErr) {
        console.error(`[TaskEscalation] Digest email batch failed for tenant ${tenantId}:`, digestErr);
      }
    }
  }

  console.log(`[TaskEscalation] Escalated ${escalated} medium tasks to high priority.`);
  return { escalated };
}
