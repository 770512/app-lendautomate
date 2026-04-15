import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Mock all DB helpers ──────────────────────────────────────────────────────

vi.mock("./leads.db", () => ({
  createLead: vi.fn(),
  listLeads: vi.fn(),
  getLeadById: vi.fn(),
  updateLead: vi.fn(),
  addLeadActivity: vi.fn(),
  addLeadNote: vi.fn(),
  updateLeadNote: vi.fn(),
  deleteLeadNote: vi.fn(),
  listLeadActivities: vi.fn(),
  listLeadNotes: vi.fn(),
  countLeadsByStatus: vi.fn(),
  isValidStatusTransition: vi.fn(),
}));

vi.mock("./db", () => {
  const chain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    then: vi.fn((resolve: any) => resolve([])),
    [Symbol.iterator]: function* () {},
  };
  const mockDb = {
    select: vi.fn().mockReturnValue(chain),
    insert: vi.fn().mockReturnValue({ values: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([]) }) }),
    update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }) }),
    delete: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
    query: {},
  };
  return {
  createAuditLog: vi.fn(),
  countAllUsers: vi.fn().mockResolvedValue(5),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
  getUserById: vi.fn(),
  listUsers: vi.fn(),
  createTenant: vi.fn(),
  getTenantById: vi.fn(),
  listTenants: vi.fn(),
  updateTenant: vi.fn(),
  createRole: vi.fn(),
  listRoles: vi.fn(),
  getRoleById: vi.fn(),
  deleteRole: vi.fn(),
  listPermissions: vi.fn(),
  assignPermissionsToRole: vi.fn(),
  getRolePermissions: vi.fn(),
  assignRoleToUser: vi.fn(),
  getUserRoles: vi.fn(),
  listAuditLogs: vi.fn(),
  createRefreshToken: vi.fn(),
  getRefreshToken: vi.fn(),
  revokeRefreshToken: vi.fn(),
  revokeAllUserTokens: vi.fn(),
  upsertProductConfig: vi.fn(),
  getProductConfig: vi.fn(),
  listProductConfigs: vi.fn(),
  createFeeConfig: vi.fn(),
  listFeeConfigs: vi.fn(),
  updateFeeConfig: vi.fn(),
  deleteFeeConfig: vi.fn(),
  seedSystemRolesAndPermissions: vi.fn(),
  getDb: vi.fn().mockResolvedValue(mockDb),
  requireDb: vi.fn().mockResolvedValue(mockDb),
  stampTenantActivity: vi.fn(),
}});

import {
  createLead,
  listLeads,
  getLeadById,
  updateLead,
  addLeadActivity,
  addLeadNote,
  updateLeadNote,
  deleteLeadNote,
  listLeadActivities,
  listLeadNotes,
  countLeadsByStatus,
  isValidStatusTransition,
} from "./leads.db";
import { createAuditLog } from "./db";

// ─── Test Helpers ─────────────────────────────────────────────────────────────

function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "local:test@example.com",
      name: "Test User",
      email: "test@example.com",
      loginMethod: "local",
      role: "admin",
      tenantId: 1,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...overrides,
    } as any,
    req: {
      protocol: "https",
      headers: {},
      socket: { remoteAddress: "127.0.0.1" },
    } as any,
    res: {
      clearCookie: vi.fn(),
    } as any,
  };
}

const SAMPLE_LEAD = {
  id: 1,
  tenantId: 1,
  firstName: "John",
  lastName: "Smith",
  email: "john@example.com",
  phone: "555-1234",
  companyName: "ABC LLC",
  loanPurpose: "Purchase",
  productType: "bridge",
  requestedAmount: "500000",
  propertyAddress: "123 Main St",
  propertyType: "SFR",
  propertyValue: "750000",
  creditScore: 720,
  source: "referral",
  referredBy: "Jane Doe",
  priority: "high",
  status: "new",
  tags: null,
  notes: null,
  followUpAt: null,
  assignedTo: null,
  assigneeName: null,
  lostReason: null,
  convertedAt: null,
  lastContactedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("leads.create", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a lead and logs activity + audit", async () => {
    vi.mocked(createLead).mockResolvedValue(42);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.create({
      firstName: "John",
      lastName: "Smith",
      email: "john@example.com",
      source: "referral",
      priority: "high",
    });

    expect(result).toEqual({ success: true, leadId: 42 });
    expect(createLead).toHaveBeenCalledOnce();
    expect(addLeadActivity).toHaveBeenCalledOnce();
    expect(createAuditLog).toHaveBeenCalledOnce();
  });

  it("throws FORBIDDEN when user has no tenantId", async () => {
    const ctx = makeCtx({ tenantId: undefined } as any);
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.create({ firstName: "John", lastName: "Smith", source: "direct", priority: "medium" })
    ).rejects.toThrow(TRPCError);
  });

  it("validates required fields — firstName missing", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.create({ firstName: "", lastName: "Smith", source: "direct", priority: "medium" })
    ).rejects.toThrow();
  });

  it("validates email format", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.create({ firstName: "John", lastName: "Smith", email: "not-an-email", source: "direct", priority: "medium" })
    ).rejects.toThrow();
  });

  it("validates credit score range", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.create({ firstName: "John", lastName: "Smith", creditScore: 200, source: "direct", priority: "medium" })
    ).rejects.toThrow();
  });
});

describe("leads.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns paginated leads for the user's tenant", async () => {
    vi.mocked(listLeads).mockResolvedValue({ data: [SAMPLE_LEAD], total: 1 } as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.list({ page: 1, limit: 20, sortBy: "createdAt", sortDir: "desc" });

    expect(result).toEqual({ data: [SAMPLE_LEAD], total: 1 });
    expect(listLeads).toHaveBeenCalledWith(1, expect.objectContaining({ page: 1, limit: 20 }));
  });

  it("passes status filter correctly", async () => {
    vi.mocked(listLeads).mockResolvedValue({ data: [], total: 0 } as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await caller.leads.list({ status: "qualified", page: 1, limit: 20, sortBy: "createdAt", sortDir: "desc" });

    expect(listLeads).toHaveBeenCalledWith(1, expect.objectContaining({ status: "qualified" }));
  });

  it("throws FORBIDDEN when no tenant", async () => {
    const ctx = makeCtx({ tenantId: undefined } as any);
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.list({ page: 1, limit: 20, sortBy: "createdAt", sortDir: "desc" })
    ).rejects.toThrow(TRPCError);
  });
});

describe("leads.get", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns lead with activities and notes", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: SAMPLE_LEAD } as any);
    vi.mocked(listLeadActivities).mockResolvedValue([]);
    vi.mocked(listLeadNotes).mockResolvedValue([]);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.get({ id: 1 });

    expect(result).toMatchObject({ lead: SAMPLE_LEAD, activities: [], notes: [] });
  });

  it("throws NOT_FOUND for unknown lead", async () => {
    vi.mocked(getLeadById).mockResolvedValue(null);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.leads.get({ id: 999 })).rejects.toThrow(TRPCError);
  });
});

describe("leads.update", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates lead and logs activity", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: SAMPLE_LEAD } as any);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.update({ id: 1, data: { firstName: "Jane" } });

    expect(result).toEqual({ success: true });
    expect(updateLead).toHaveBeenCalledOnce();
    expect(addLeadActivity).toHaveBeenCalledOnce();
  });

  it("throws NOT_FOUND for unknown lead", async () => {
    vi.mocked(getLeadById).mockResolvedValue(null);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.leads.update({ id: 999, data: { firstName: "Jane" } })).rejects.toThrow(TRPCError);
  });
});

describe("leads.updateStatus", () => {
  beforeEach(() => vi.clearAllMocks());

  it("transitions status when valid", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "new" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.updateStatus({ id: 1, status: "contacted" });

    expect(result).toEqual({ success: true });
    expect(updateLead).toHaveBeenCalledOnce();
    expect(addLeadActivity).toHaveBeenCalledWith(expect.objectContaining({ activityType: "status_change" }));
  });

  it("throws BAD_REQUEST for invalid transition", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "converted" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(false);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.updateStatus({ id: 1, status: "new" })
    ).rejects.toThrow(TRPCError);
  });

  it("throws NOT_FOUND for unknown lead", async () => {
    vi.mocked(getLeadById).mockResolvedValue(null);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.updateStatus({ id: 999, status: "contacted" })
    ).rejects.toThrow(TRPCError);
  });
});

describe("leads.addNote", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds a note and logs activity", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: SAMPLE_LEAD } as any);
    vi.mocked(addLeadNote).mockResolvedValue(10);
    vi.mocked(addLeadActivity).mockResolvedValue(1);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.addNote({ leadId: 1, content: "Follow up next week", isPinned: false });

    expect(result).toEqual({ success: true, noteId: 10 });
    expect(addLeadNote).toHaveBeenCalledOnce();
    expect(addLeadActivity).toHaveBeenCalledWith(expect.objectContaining({ activityType: "note_added" }));
  });

  it("throws when content is empty", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.leads.addNote({ leadId: 1, content: "", isPinned: false })
    ).rejects.toThrow();
  });
});

describe("leads.logActivity", () => {
  beforeEach(() => vi.clearAllMocks());

  it("logs a call activity and updates lastContactedAt", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: SAMPLE_LEAD } as any);
    vi.mocked(addLeadActivity).mockResolvedValue(5);
    vi.mocked(updateLead).mockResolvedValue(undefined);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.logActivity({
      leadId: 1,
      activityType: "call",
      title: "Initial discovery call",
    });

    expect(result).toEqual({ success: true, activityId: 5 });
    expect(addLeadActivity).toHaveBeenCalledWith(expect.objectContaining({ activityType: "call" }));
    expect(updateLead).toHaveBeenCalledWith(1, 1, expect.objectContaining({ lastContactedAt: expect.any(Date) }));
  });
});

describe("leads.convertToDeal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("converts a negotiating lead to deal", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.convertToDeal({ id: 1 });

    expect(result.success).toBe(true);
    expect(updateLead).toHaveBeenCalledWith(1, 1, expect.objectContaining({ status: "converted" }));
  });

  it("throws BAD_REQUEST if already converted", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "converted" } } as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.leads.convertToDeal({ id: 1 })).rejects.toThrow(TRPCError);
  });

  it("throws BAD_REQUEST if not in negotiating status", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "new" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(false);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.leads.convertToDeal({ id: 1 })).rejects.toThrow(TRPCError);
  });
});

describe("leads.pipeline", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns counts by status", async () => {
    vi.mocked(countLeadsByStatus).mockResolvedValue([
      { status: "new", count: "5" },
      { status: "contacted", count: "3" },
    ] as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.pipeline();

    expect(result).toEqual([
      { status: "new", count: 5 },
      { status: "contacted", count: 3 },
    ]);
  });
});

describe("leads.assign", () => {
  beforeEach(() => vi.clearAllMocks());

  it("assigns a lead to a user", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: SAMPLE_LEAD } as any);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.assign({ id: 1, assignedTo: 2 });

    expect(result).toEqual({ success: true });
    expect(updateLead).toHaveBeenCalledWith(1, 1, { assignedTo: 2 });
    expect(addLeadActivity).toHaveBeenCalledWith(expect.objectContaining({ activityType: "assigned" }));
  });

  it("unassigns a lead when assignedTo is null", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: SAMPLE_LEAD } as any);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.leads.assign({ id: 1, assignedTo: null });

    expect(result).toEqual({ success: true });
    expect(updateLead).toHaveBeenCalledWith(1, 1, { assignedTo: null });
  });
});
