/**
 * Batch 41 Tests
 *
 * 1. runTaskPriorityEscalation — escalates medium tasks overdue by ≥ threshold days
 *
 * Query shapes in the cron:
 *   - tenantSettings:  db.select({...}).from(tenantSettings)           → resolves at .from()
 *   - candidateTasks:  db.select({...}).from(dealTasks).where(...)      → resolves at .where()
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** select().from() resolves immediately (no .where()) */
function makeSelectFromMock(rows: unknown[]) {
  const fromFn = vi.fn().mockResolvedValue(rows);
  return { from: fromFn };
}

/** select().from().where() resolves at .where() */
function makeSelectFromWhereMock(rows: unknown[]) {
  const whereFn = vi.fn().mockResolvedValue(rows);
  const fromFn = vi.fn(() => ({ where: whereFn }));
  return { from: fromFn };
}

function makeUpdateMock() {
  const whereFn = vi.fn().mockResolvedValue([]);
  const setFn = vi.fn(() => ({ where: whereFn }));
  return { set: setFn };
}

function makeInsertMock() {
  const valuesFn = vi.fn().mockResolvedValue([]);
  return { values: valuesFn };
}

// ─── Module-level db mock ─────────────────────────────────────────────────────

let selectCallCount = 0;
let selectMocks: Array<ReturnType<typeof makeSelectFromMock> | ReturnType<typeof makeSelectFromWhereMock>> = [];
let updateMock = makeUpdateMock();
let insertMock = makeInsertMock();

const mockDb = {
  select: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
};

vi.mock("./db", () => ({ getDb: () => mockDb, requireDb: () => mockDb, db: null }));

vi.mock("../drizzle/schema", () => ({
  dealTasks: {
    id: "id",
    tenantId: "tenantId",
    priority: "priority",
    status: "status",
    dueDate: "dueDate",
    assignedTo: "assignedTo",
    title: "title",
    updatedAt: "updatedAt",
  },
  borrowerNotifications: {},
  tenantSettings: {
    tenantId: "tenantId",
    taskEscalationOverdueDays: "taskEscalationOverdueDays",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => ({ and: args }),
  eq: (a: unknown, b: unknown) => ({ eq: [a, b] }),
  lt: (a: unknown, b: unknown) => ({ lt: [a, b] }),
  ne: (a: unknown, b: unknown) => ({ ne: [a, b] }),
  isNotNull: (a: unknown) => ({ isNotNull: a }),
  count: () => ({ count: true }),
}));

import { runTaskPriorityEscalation } from "./task-priority-escalation-cron";

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Batch 41 — Task Priority Escalation Cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectCallCount = 0;
    selectMocks = [];
    updateMock = makeUpdateMock();
    insertMock = makeInsertMock();
    mockDb.select.mockImplementation(() => {
      const mock = selectMocks[selectCallCount] ?? makeSelectFromMock([]);
      selectCallCount++;
      return mock;
    });
    mockDb.update.mockImplementation(() => updateMock);
    mockDb.insert.mockImplementation(() => insertMock);
  });

  it("returns { escalated: 0 } when no candidate tasks exist", async () => {
    // 1st call: tenantSettings — resolves at .from()
    // 2nd call: candidateTasks — resolves at .where()
    selectMocks = [
      makeSelectFromMock([]),          // tenantSettings (no .where())
      makeSelectFromWhereMock([]),     // candidateTasks (has .where())
    ];

    const result = await runTaskPriorityEscalation();
    expect(result).toEqual({ escalated: 0 });
  });

  it("escalates a medium task overdue by more than threshold days", async () => {
    const now = new Date();
    const overdueDate = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000); // 3 days ago

    selectMocks = [
      makeSelectFromMock([{ tenantId: 1, taskEscalationOverdueDays: 2 }]),
      makeSelectFromWhereMock([
        {
          id: 101,
          dealId: 10,
          tenantId: 1,
          title: "Review appraisal",
          dueDate: overdueDate,
          assignedTo: 5,
        },
      ]),
    ];

    const result = await runTaskPriorityEscalation();

    expect(result.escalated).toBe(1);
    expect(mockDb.update).toHaveBeenCalledTimes(1);
    expect(updateMock.set).toHaveBeenCalledWith(
      expect.objectContaining({ priority: "high" })
    );
    expect(mockDb.insert).toHaveBeenCalledTimes(1);
  });

  it("does NOT escalate a task overdue by fewer days than the threshold", async () => {
    const now = new Date();
    // Only ~1 day overdue, threshold is 2 days
    const recentlyOverdue = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000 - 60_000);

    selectMocks = [
      makeSelectFromMock([{ tenantId: 1, taskEscalationOverdueDays: 2 }]),
      makeSelectFromWhereMock([
        {
          id: 102,
          dealId: 10,
          tenantId: 1,
          title: "Short overdue task",
          dueDate: recentlyOverdue,
          assignedTo: 5,
        },
      ]),
    ];

    const result = await runTaskPriorityEscalation();
    expect(result.escalated).toBe(0);
    expect(mockDb.update).not.toHaveBeenCalled();
  });

  it("uses default threshold of 2 days when tenant has no settings row", async () => {
    const now = new Date();
    // 3 days overdue — should exceed default 2-day threshold
    const overdueDate = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

    selectMocks = [
      makeSelectFromMock([]),  // no settings rows → default threshold applies
      makeSelectFromWhereMock([
        {
          id: 103,
          dealId: 11,
          tenantId: 99,
          title: "Default threshold test",
          dueDate: overdueDate,
          assignedTo: 7,
        },
      ]),
    ];

    const result = await runTaskPriorityEscalation();
    expect(result.escalated).toBe(1);
    expect(mockDb.update).toHaveBeenCalledTimes(1);
  });
});
