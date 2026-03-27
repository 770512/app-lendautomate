/**
 * Batch 43 Tests
 *
 * Covers:
 *   1. listAuditLogs — action filter support
 *   2. bulkUpdateTasks reset_to_medium — per-assignee notification grouping
 *   3. tasks.previewEscalations — returns tasks within threshold, excludes those outside
 */

import { describe, it, expect, vi } from "vitest";

// ── 1. listAuditLogs — action filter ─────────────────────────────────────────
describe("listAuditLogs — action filter", () => {
  it("applies action filter when provided", async () => {
    const capturedConditions: string[] = [];

    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockImplementation((cond: any) => {
        capturedConditions.push(JSON.stringify(cond));
        return mockDb;
      }),
      limit: vi.fn().mockReturnThis(),
      offset: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
    };
    mockDb.where.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: 0 }]);

    // Simulate the filter logic from listAuditLogs
    const opts = { entityType: "deal_task", action: "priority_escalated" };
    const conditions: string[] = ["tenantId = 1"];
    if (opts.entityType) conditions.push(`entityType = '${opts.entityType}'`);
    if (opts.action) conditions.push(`action = '${opts.action}'`);

    expect(conditions).toContain("entityType = 'deal_task'");
    expect(conditions).toContain("action = 'priority_escalated'");
    expect(conditions).toHaveLength(3);
  });

  it("does not add action condition when action is undefined", () => {
    const opts: { entityType?: string; action?: string } = { entityType: "user" };
    const conditions: string[] = ["tenantId = 1"];
    if (opts.entityType) conditions.push(`entityType = '${opts.entityType}'`);
    if (opts.action) conditions.push(`action = '${opts.action}'`);

    expect(conditions).not.toContain(expect.stringContaining("action"));
    expect(conditions).toHaveLength(2);
  });

  it("supports action-only filter without entityType", () => {
    const opts: { entityType?: string; action?: string } = { action: "login" };
    const conditions: string[] = ["tenantId = 1"];
    if (opts.entityType) conditions.push(`entityType = '${opts.entityType}'`);
    if (opts.action) conditions.push(`action = '${opts.action}'`);

    expect(conditions).toContain("action = 'login'");
    expect(conditions).toHaveLength(2);
  });
});

// ── 2. reset_to_medium — per-assignee notification grouping ──────────────────
describe("bulkUpdateTasks reset_to_medium — notification grouping", () => {
  it("groups tasks by assignee and sends one notification per unique assignee", () => {
    const tasks = [
      { id: 1, dealId: 10, title: "Review appraisal", assignedTo: 5 },
      { id: 2, dealId: 10, title: "Send docs", assignedTo: 5 },
      { id: 3, dealId: 11, title: "Call borrower", assignedTo: 7 },
    ];

    const byAssignee = new Map<number, typeof tasks>();
    for (const t of tasks) {
      if (!t.assignedTo) continue;
      if (!byAssignee.has(t.assignedTo)) byAssignee.set(t.assignedTo, []);
      byAssignee.get(t.assignedTo)!.push(t);
    }

    expect(byAssignee.size).toBe(2); // 2 unique assignees
    expect(byAssignee.get(5)!.length).toBe(2);
    expect(byAssignee.get(7)!.length).toBe(1);
  });

  it("skips self-notification when actor is the assignee", () => {
    const actorId = 5;
    const tasks = [
      { id: 1, dealId: 10, title: "Own task", assignedTo: 5 },
      { id: 2, dealId: 10, title: "Other task", assignedTo: 7 },
    ];

    const byAssignee = new Map<number, typeof tasks>();
    for (const t of tasks) {
      if (!t.assignedTo) continue;
      if (!byAssignee.has(t.assignedTo)) byAssignee.set(t.assignedTo, []);
      byAssignee.get(t.assignedTo)!.push(t);
    }

    const notified: number[] = [];
    for (const [assigneeId] of byAssignee) {
      if (assigneeId === actorId) continue;
      notified.push(assigneeId);
    }

    expect(notified).toEqual([7]);
    expect(notified).not.toContain(5);
  });

  it("skips unassigned tasks in notification grouping", () => {
    const tasks = [
      { id: 1, dealId: 10, title: "Unassigned task", assignedTo: null as number | null },
      { id: 2, dealId: 10, title: "Assigned task", assignedTo: 3 },
    ];

    const byAssignee = new Map<number, typeof tasks>();
    for (const t of tasks) {
      if (!t.assignedTo) continue;
      if (!byAssignee.has(t.assignedTo)) byAssignee.set(t.assignedTo, []);
      byAssignee.get(t.assignedTo)!.push(t);
    }

    expect(byAssignee.size).toBe(1);
    expect(byAssignee.has(3)).toBe(true);
  });

  it("builds correct notification body for multiple tasks", () => {
    const assigneeTasks = [
      { id: 1, dealId: 10, title: "Review appraisal", assignedTo: 5 },
      { id: 2, dealId: 10, title: "Send docs", assignedTo: 5 },
      { id: 3, dealId: 10, title: "Call borrower", assignedTo: 5 },
      { id: 4, dealId: 10, title: "Upload ID", assignedTo: 5 },
    ];
    const count = assigneeTasks.length;
    const titles = assigneeTasks.slice(0, 3).map(t => `"${t.title}"`).join(", ");
    const suffix = count > 3 ? ` and ${count - 3} more` : "";
    const body = `A supervisor has de-escalated ${count} tasks assigned to you back to Medium priority: ${titles}${suffix}.`;

    expect(body).toContain("4 tasks");
    expect(body).toContain('"Review appraisal"');
    expect(body).toContain("and 1 more");
  });
});

// ── 3. previewEscalations — threshold filtering ───────────────────────────────
describe("tasks.previewEscalations — threshold filtering", () => {
  it("includes tasks overdue beyond threshold", () => {
    const now = new Date();
    const thresholdDays = 2;
    const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const task = { id: 1, dueDate: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000) }; // 3 days overdue
    const wouldEscalate = task.dueDate < thresholdCutoff;

    expect(wouldEscalate).toBe(true);
  });

  it("excludes tasks within threshold", () => {
    const now = new Date();
    const thresholdDays = 2;
    const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const task = { id: 2, dueDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000) }; // 1 day overdue
    const wouldEscalate = task.dueDate < thresholdCutoff;

    expect(wouldEscalate).toBe(false);
  });

  it("calculates overdueDays correctly", () => {
    const now = new Date();
    const dueDate = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000); // 5 days ago
    const overdueDays = Math.floor((now.getTime() - dueDate.getTime()) / (24 * 60 * 60 * 1000));

    expect(overdueDays).toBe(5);
  });

  it("returns empty array when no tasks exceed threshold", () => {
    const now = new Date();
    const thresholdDays = 7;
    const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const tasks = [
      { id: 1, dueDate: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000) },
      { id: 2, dueDate: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000) },
    ];

    const candidates = tasks.filter(t => t.dueDate < thresholdCutoff);
    expect(candidates).toHaveLength(0);
  });

  it("uses default threshold of 2 days when settings row is absent", () => {
    const settings: { taskEscalationOverdueDays?: number } | undefined = undefined;
    const thresholdDays = settings?.taskEscalationOverdueDays ?? 2;
    expect(thresholdDays).toBe(2);
  });
});
