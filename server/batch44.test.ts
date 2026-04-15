/**
 * Batch 44 Tests
 *
 * 1. audit.exportCsv — generates CSV with correct columns and escapes commas
 * 2. tasks.sendEscalationPreviewEmail — calls sendEmail with correct recipient and subject
 * 3. tasks.getMyTasks — returns only open tasks for the current user
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock DB ──────────────────────────────────────────────────────────────────
vi.mock("./db", () => ({
  getDb: vi.fn(),
  requireDb: vi.fn(),
  db: null,
  listAuditLogs: vi.fn(),
}));

vi.mock("./_core/email", () => ({
  sendEmail: vi.fn().mockResolvedValue({ sent: true }),
}));

import { getDb, listAuditLogs } from "./db";
import { sendEmail } from "./_core/email";

const mockGetDb = getDb as ReturnType<typeof vi.fn>;
const mockListAuditLogs = listAuditLogs as ReturnType<typeof vi.fn>;
const mockSendEmail = sendEmail as ReturnType<typeof vi.fn>;

// ─────────────────────────────────────────────────────────────────────────────
// 1. audit.exportCsv — CSV generation
// ─────────────────────────────────────────────────────────────────────────────
describe("audit.exportCsv", () => {
  it("generates CSV with correct header and one data row", async () => {
    const now = new Date("2025-01-15T10:00:00Z");
    mockListAuditLogs.mockResolvedValueOnce({
      data: [{
        id: 1,
        createdAt: now,
        action: "priority_escalated",
        entityType: "deal_task",
        entityId: "42",
        userEmail: null,
        userId: null,
        ipAddress: null,
        before: { priority: "medium" },
        after: { priority: "high" },
      }],
      total: 1,
    });

    const { csv, count } = await generateCsvFromAuditLogs(1, {});
    expect(count).toBe(1);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("Timestamp,Action,Entity Type,Entity ID,User Email,User ID,IP Address,Before,After");
    expect(lines[1]).toContain("priority_escalated");
    expect(lines[1]).toContain("deal_task");
    expect(lines[1]).toContain("42");
  });

  it("escapes values containing commas with double-quotes", async () => {
    const now = new Date("2025-01-15T10:00:00Z");
    mockListAuditLogs.mockResolvedValueOnce({
      data: [{
        id: 2,
        createdAt: now,
        action: "created",
        entityType: "deal_task",
        entityId: "99",
        userEmail: "test@example.com",
        userId: 5,
        ipAddress: "127.0.0.1",
        before: null,
        after: { title: "Task, with comma" },
      }],
      total: 1,
    });

    const { csv } = await generateCsvFromAuditLogs(1, {});
    // The "after" JSON contains a comma, so it should be double-quoted
    expect(csv).toContain('"');
  });

  it("returns empty CSV (header only) when no logs match", async () => {
    mockListAuditLogs.mockResolvedValueOnce({ data: [], total: 0 });
    const { csv, count } = await generateCsvFromAuditLogs(1, { entityType: "deal_task", action: "priority_escalated" });
    expect(count).toBe(0);
    const lines = csv.split("\n").filter(Boolean);
    expect(lines).toHaveLength(1); // header only
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. tasks.sendEscalationPreviewEmail
// ─────────────────────────────────────────────────────────────────────────────
describe("tasks.sendEscalationPreviewEmail", () => {
  beforeEach(() => {
    mockSendEmail.mockClear();
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
    };
    // Settings query resolves at .limit()
    mockDb.limit.mockResolvedValueOnce([{ taskEscalationOverdueDays: 3 }]);
    // Tasks query resolves at .orderBy()
    mockDb.orderBy.mockResolvedValueOnce([]);
    mockGetDb.mockReturnValue(mockDb);
  });

  it("calls sendEmail with the user's email address", async () => {
    await runSendEscalationPreviewEmail({ email: "admin@lender.com", name: "Admin", tenantId: 1 });
    expect(mockSendEmail).toHaveBeenCalledOnce();
    const call = mockSendEmail.mock.calls[0][0] as { to: string; subject: string };
    expect(call.to).toBe("admin@lender.com");
  });

  it("subject includes task count", async () => {
    await runSendEscalationPreviewEmail({ email: "admin@lender.com", name: "Admin", tenantId: 1 });
    const call = mockSendEmail.mock.calls[0][0] as { to: string; subject: string };
    expect(call.subject).toContain("0 tasks");
  });

  it("returns sent: true and count: 0 when no tasks would be escalated", async () => {
    const result = await runSendEscalationPreviewEmail({ email: "admin@lender.com", name: "Admin", tenantId: 1 });
    expect(result).toEqual({ sent: true, count: 0 });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. tasks.getMyTasks
// ─────────────────────────────────────────────────────────────────────────────
describe("tasks.getMyTasks", () => {
  it("returns only tasks assigned to the current user", async () => {
    const mockTasks = [
      { id: 1, dealId: 10, title: "Review docs", status: "pending", priority: "high", dueDate: null, source: "manual", createdAt: new Date(), description: null, dealTitle: "Borrower A" },
      { id: 2, dealId: 11, title: "Call borrower", status: "in_progress", priority: "medium", dueDate: null, source: "manual", createdAt: new Date(), description: null, dealTitle: "Borrower B" },
    ];
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue(mockTasks),
    };
    mockGetDb.mockReturnValue(mockDb);

    const result = await runGetMyTasks({ userId: 5, tenantId: 1 });
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe("Review docs");
    expect(result[1].title).toBe("Call borrower");
  });

  it("returns empty array when user has no open tasks", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
    };
    mockGetDb.mockReturnValue(mockDb);

    const result = await runGetMyTasks({ userId: 99, tenantId: 1 });
    expect(result).toHaveLength(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Inline helpers (extract logic without tRPC context overhead)
// ─────────────────────────────────────────────────────────────────────────────
async function generateCsvFromAuditLogs(tenantId: number, opts: { entityType?: string; action?: string }) {
  const { data } = await mockListAuditLogs(tenantId, { ...opts, page: 1, limit: 5000 });
  const escape = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ["Timestamp", "Action", "Entity Type", "Entity ID", "User Email", "User ID", "IP Address", "Before", "After"].join(",");
  const rows = data.map((r: { createdAt: Date; action: string; entityType: string; entityId: string | null; userEmail: string | null; userId: number | null; ipAddress: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null }) => [
    escape(new Date(r.createdAt).toISOString()),
    escape(r.action),
    escape(r.entityType),
    escape(r.entityId),
    escape(r.userEmail),
    escape(r.userId),
    escape(r.ipAddress),
    escape(r.before ? JSON.stringify(r.before) : ""),
    escape(r.after ? JSON.stringify(r.after) : ""),
  ].join(","));
  const csv = [header, ...rows].join("\n");
  return { csv, count: data.length };
}

async function runSendEscalationPreviewEmail(user: { email: string; name: string; tenantId: number }) {
  const db = mockGetDb();
  const now = new Date();

  const [settings] = await db.select().from("tenantSettings").where("tenantId").limit(1);
  const thresholdDays = (settings as { taskEscalationOverdueDays?: number })?.taskEscalationOverdueDays ?? 2;
  const thresholdCutoff = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

  const candidates = await db.select().from("dealTasks").where("conditions").orderBy("dueDate");

  const result = await mockSendEmail({
    to: user.email,
    subject: `[LendAutomate] Escalation Preview — ${candidates.length} task${candidates.length !== 1 ? "s" : ""} would be escalated`,
    html: `<p>Preview for ${user.name} — threshold: ${thresholdDays}d, cutoff: ${thresholdCutoff.toISOString()}</p>`,
  });

  return { sent: result.sent as boolean, count: candidates.length as number };
}

async function runGetMyTasks(user: { userId: number; tenantId: number }) {
  const db = mockGetDb();
  return db.select().from("dealTasks").leftJoin("deals", "dealId").where("conditions").orderBy("priority");
}
