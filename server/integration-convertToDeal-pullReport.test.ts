/**
 * Integration / E2E-style tests for:
 *   1. leads.convertToDeal — full runtime path including deal creation, audit log, and tenant isolation
 *   2. creditBureau.pullReport — tenant isolation with runtime validation
 *
 * These complement the existing file-based assertion tests with actual tRPC caller invocations.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import type { TrpcContext } from "./_core/context";

// ─── Mock leads.db ──────────────────────────────────────────────────────────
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
  deleteLead: vi.fn(),
  restoreLead: vi.fn(),
}));

// ─── Mock DB — all variables inside factory to avoid hoisting issues ────────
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
  const _mockDb = {
    select: vi.fn().mockReturnValue(chain),
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockResolvedValue({ insertId: 42 }),
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
    }),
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
    removeRoleFromUser: vi.fn(),
    updateUser: vi.fn(),
    getUserByEmail: vi.fn(),
    getDb: vi.fn().mockResolvedValue(_mockDb),
    requireDb: vi.fn().mockResolvedValue(_mockDb),
    db: _mockDb,
    stampTenantActivity: vi.fn(),
    listFeeConfigs: vi.fn(),
    updateFeeConfig: vi.fn(),
    deleteFeeConfig: vi.fn(),
    seedSystemRolesAndPermissions: vi.fn(),
    __mockDb: _mockDb,
  };
});

// ─── Mock schema ────────────────────────────────────────────────────────────
vi.mock("../drizzle/schema", () => {
  const col = (name: string) => ({ name, mapFromDriverValue: (v: any) => v });
  return {
    users: { id: col("id"), tenantId: col("tenantId"), openId: col("openId"), name: col("name"), email: col("email"), role: col("role") },
    tenants: { id: col("id"), name: col("name") },
    leads: { id: col("id"), tenantId: col("tenantId"), status: col("status"), firstName: col("firstName"), lastName: col("lastName") },
    deals: { id: col("id"), tenantId: col("tenantId"), leadId: col("leadId"), loanNumber: col("loanNumber"), stage: col("stage") },
    creditReports: { id: col("id"), tenantId: col("tenantId"), dealId: col("dealId"), status: col("status"), createdAt: col("createdAt") },
    leadActivities: { id: col("id") },
    leadNotes: { id: col("id") },
    auditLogs: { id: col("id") },
    tenantSettings: { id: col("id"), tenantId: col("tenantId") },
    tenantProducts: { id: col("id"), tenantId: col("tenantId") },
    tenantSubscriptions: { id: col("id"), tenantId: col("tenantId") },
    subscriptionPlans: { id: col("id") },
    stripeWebhookEvents: { id: col("id") },
    tenantAddonSubscriptions: { id: col("id"), tenantId: col("tenantId") },
    roles: { id: col("id") },
    permissions: { id: col("id") },
    rolePermissions: { roleId: col("roleId"), permissionId: col("permissionId") },
    userRoles: { userId: col("userId"), roleId: col("roleId") },
    feeConfigs: { id: col("id") },
    documents: { id: col("id") },
    conditions: { id: col("id") },
    dealTimeline: { id: col("id") },
    dealNotes: { id: col("id") },
    dealTasks: { id: col("id") },
    dealScreeningResults: { id: col("id") },
    borrowerSubmittedDocs: { id: col("id") },
    paymentTransactions: { id: col("id") },
    borrowerAccessLog: { id: col("id") },
    borrowerSessions: { id: col("id") },
    investorPushSubscriptions: { id: col("id") },
    investorCommitments: { id: col("id") },
    syndicationRooms: { id: col("id") },
    funds: { id: col("id") },
    fundInvestors: { id: col("id") },
    fundDistributions: { id: col("id") },
    dripCampaigns: { id: col("id") },
    dripCampaignSteps: { id: col("id") },
    dripCampaignEnrollments: { id: col("id") },
    dripCampaignSendLog: { id: col("id") },
    uwPolicies: { id: col("id") },
    uwPolicyRules: { id: col("id") },
    helpVideos: { id: col("id") },
    helpSearchAnalytics: { id: col("id") },
    filterPresets: { id: col("id") },
    filterPresetUses: { id: col("id") },
    intakeFormTemplates: { id: col("id") },
    intakeFormSubmissions: { id: col("id") },
    creditDisputes: { id: col("id") },
    supportRequests: { id: col("id") },
    supportRequestMessages: { id: col("id") },
    nativeEsignEnvelopes: { id: col("id") },
    nativeEsignSigners: { id: col("id") },
    nativeEsignFields: { id: col("id") },
    copilotSearchQueryLog: { id: col("id") },
    alertTemplates: { id: col("id") },
    alertRules: { id: col("id") },
    alertEvents: { id: col("id") },
    webhookEndpoints: { id: col("id") },
    webhookDeliveryLog: { id: col("id") },
    qbConnections: { id: col("id") },
    qbSyncLog: { id: col("id") },
    scheduledReports: { id: col("id") },
    accessRequests: { id: col("id") },
    hmdaLarEntries: { id: col("id") },
    tenantIntegrations: { id: col("id") },
    drawRequests: { id: col("id") },
    drawLineItems: { id: col("id") },
    inspections: { id: col("id") },
    borrowerPortalBranding: { id: col("id") },
    aiScores: { id: col("id") },
    aiScoringModels: { id: col("id") },
    aiModelVersions: { id: col("id") },
    collectionsAccounts: { id: col("id") },
    collectionsActions: { id: col("id") },
    collectionsPaymentPlans: { id: col("id") },
    posApplications: { id: col("id") },
    posApplicationDocuments: { id: col("id") },
    leadImportLogs: { id: col("id") },
  };
});

// ─── Mock other dependencies ────────────────────────────────────────────────
vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn().mockResolvedValue(true) }));
vi.mock("./_core/email", () => ({
  sendEmail: vi.fn().mockResolvedValue(true),
  sendEmailToOwner: vi.fn().mockResolvedValue(true),
}));
vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

import { appRouter } from "./routers";
import { getLeadById, updateLead, addLeadActivity, isValidStatusTransition } from "./leads.db";
import { createAuditLog, getDb } from "./db";

// ─── Test Helpers ───────────────────────────────────────────────────────────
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
  company: "Acme Corp",
  propertyAddress: "123 Main St",
  propertyType: "single_family",
  propertyZip: "90210",
  loanAmount: 500000,
  status: "negotiating",
  source: "direct",
  priority: "medium",
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Helper to get the internal mockDb for assertions
async function getMockDb() {
  const dbModule = await import("./db") as any;
  return dbModule.__mockDb;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. convertToDeal — Integration Tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("leads.convertToDeal — integration", () => {
  let mockDb: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockDb = await getMockDb();
    // Reset the insert mock to return a valid insertId
    mockDb.insert.mockReturnValue({
      values: vi.fn().mockResolvedValue({ insertId: 42 }),
    });
  });

  it("creates a deal record with correct fields from the lead", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.leads.convertToDeal({ id: 1 });

    // Verify deal was inserted into DB
    expect(mockDb.insert).toHaveBeenCalled();
    // Verify the values passed include correct lead data
    const valuesCall = mockDb.insert.mock.results[0]?.value?.values;
    if (valuesCall) {
      const insertArgs = valuesCall.mock.calls[0]?.[0];
      if (insertArgs) {
        expect(insertArgs).toMatchObject({
          tenantId: 1,
          leadId: 1,
          borrowerFirstName: "John",
          borrowerLastName: "Smith",
          borrowerEmail: "john@example.com",
          borrowerPhone: "555-1234",
          loanAmount: 500000,
          stage: "application",
        });
        expect(insertArgs.loanNumber).toMatch(/^DEAL-/);
      }
    }
    expect(result.success).toBe(true);
    expect(result.loanNumber).toMatch(/^DEAL-/);
  });

  it("writes an audit log entry with before/after status", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    await caller.leads.convertToDeal({ id: 1 });

    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 1,
        userId: 1,
        entityType: "lead",
        entityId: "1",
        action: "converted",
        before: { status: "negotiating" },
        after: { status: "converted" },
      })
    );
  });

  it("records a lead activity entry on conversion", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    await caller.leads.convertToDeal({ id: 1 });

    expect(addLeadActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        leadId: 1,
        tenantId: 1,
        userId: 1,
        activityType: "converted",
        title: "Lead converted to deal",
      })
    );
  });

  // ── Tenant Isolation ──────────────────────────────────────────────────────
  it("rejects conversion when user has no tenantId (FORBIDDEN)", async () => {
    const ctx = makeCtx({ tenantId: undefined } as any);
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.leads.convertToDeal({ id: 1 });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("FORBIDDEN");
    }
  });

  it("rejects conversion when lead belongs to a different tenant (NOT_FOUND)", async () => {
    // getLeadById returns null when tenantId doesn't match
    vi.mocked(getLeadById).mockResolvedValue(null);

    const ctx = makeCtx({ tenantId: 999 });
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.leads.convertToDeal({ id: 1 });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("NOT_FOUND");
    }
    // Verify getLeadById was called with the user's tenantId (999), not the lead's
    expect(getLeadById).toHaveBeenCalledWith(1, 999);
  });

  it("assigns the deal to the converting user's tenant", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, tenantId: 1, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx({ tenantId: 7 });
    const caller = appRouter.createCaller(ctx);
    await caller.leads.convertToDeal({ id: 1 });

    const valuesCall = mockDb.insert.mock.results[0]?.value?.values;
    if (valuesCall) {
      const insertArgs = valuesCall.mock.calls[0]?.[0];
      expect(insertArgs?.tenantId).toBe(7);
    }
  });

  // ── Status Validation ─────────────────────────────────────────────────────
  it("rejects conversion of already-converted lead (BAD_REQUEST)", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "converted" } } as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.leads.convertToDeal({ id: 1 });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("BAD_REQUEST");
    }
  });

  it("rejects conversion when status transition is invalid (BAD_REQUEST)", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "new" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(false);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.leads.convertToDeal({ id: 1 });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("BAD_REQUEST");
    }
  });

  it("updates lead status to 'converted' via updateLead", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    await caller.leads.convertToDeal({ id: 1 });

    expect(updateLead).toHaveBeenCalledWith(
      1,
      1,
      expect.objectContaining({ status: "converted" })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. pullReport — Tenant Isolation Runtime Tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("creditBureau.pullReport — tenant isolation runtime", () => {
  let mockDb: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockDb = await getMockDb();
  });

  it("rejects pullReport when user has no tenantId", async () => {
    const ctx = makeCtx({ tenantId: undefined } as any);
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.creditBureau.pullReport({
        dealId: 1,
        borrowerName: "John Smith",
        bureauProvider: "simulation",
        pullType: "soft",
        bureaus: ["experian"],
      });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("FORBIDDEN");
    }
  });

  it("rejects pullReport when deal does not belong to the user's tenant", async () => {
    // Mock: deal lookup returns empty (no matching deal for this tenant)
    const selectChain = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
      offset: vi.fn().mockReturnThis(),
      groupBy: vi.fn().mockReturnThis(),
      then: vi.fn((resolve: any) => resolve([])),
      [Symbol.iterator]: function* () {},
    };
    mockDb.select.mockReturnValue(selectChain);

    const ctx = makeCtx({ tenantId: 999 });
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.creditBureau.pullReport({
        dealId: 1,
        borrowerName: "John Smith",
        bureauProvider: "simulation",
        pullType: "soft",
        bureaus: ["experian"],
      });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("NOT_FOUND");
    }
  });

  it("requires hard pull consent confirmation for hard pulls", async () => {
    // Mock: deal exists for this tenant
    let callCount = 0;
    const selectChain = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) return Promise.resolve([{ id: 1 }]); // deal found
        return Promise.resolve([]); // no recent pull
      }),
      offset: vi.fn().mockReturnThis(),
      groupBy: vi.fn().mockReturnThis(),
      then: vi.fn((resolve: any) => resolve([])),
      [Symbol.iterator]: function* () {},
    };
    mockDb.select.mockReturnValue(selectChain);

    const ctx = makeCtx({ tenantId: 1 });
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.creditBureau.pullReport({
        dealId: 1,
        borrowerName: "John Smith",
        bureauProvider: "simulation",
        pullType: "hard",
        bureaus: ["experian"],
        hardPullConsentConfirmed: false,
      });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("BAD_REQUEST");
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. Cross-cutting tenant isolation patterns
// ═══════════════════════════════════════════════════════════════════════════════
describe("cross-tenant isolation patterns", () => {
  let mockDb: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockDb = await getMockDb();
    mockDb.insert.mockReturnValue({
      values: vi.fn().mockResolvedValue({ insertId: 99 }),
    });
  });

  it("convertToDeal: tenant A cannot convert tenant B's lead", async () => {
    // Lead belongs to tenant 1, but user is tenant 2
    vi.mocked(getLeadById).mockResolvedValue(null); // getLeadById filters by tenantId

    const ctx = makeCtx({ tenantId: 2 });
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.leads.convertToDeal({ id: 1 });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("NOT_FOUND");
    }

    // Verify the query was scoped to tenant 2
    expect(getLeadById).toHaveBeenCalledWith(1, 2);
  });

  it("convertToDeal: deal is created under the converting user's tenant", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx({ tenantId: 7 });
    const caller = appRouter.createCaller(ctx);
    const result = await caller.leads.convertToDeal({ id: 1 });

    expect(result.success).toBe(true);
    // Verify audit log was scoped to tenant 7
    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 7 })
    );
  });

  it("convertToDeal: audit log is scoped to the correct tenant and user", async () => {
    vi.mocked(getLeadById).mockResolvedValue({ lead: { ...SAMPLE_LEAD, status: "negotiating" } } as any);
    vi.mocked(isValidStatusTransition).mockReturnValue(true);
    vi.mocked(updateLead).mockResolvedValue(undefined);
    vi.mocked(addLeadActivity).mockResolvedValue(1);
    vi.mocked(createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeCtx({ tenantId: 5, id: 42 });
    const caller = appRouter.createCaller(ctx);
    await caller.leads.convertToDeal({ id: 1 });

    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 5,
        userId: 42,
        entityType: "lead",
        action: "converted",
      })
    );
  });
});
