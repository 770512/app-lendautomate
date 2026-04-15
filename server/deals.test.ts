import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Mock all database helpers ────────────────────────────────────────────────
vi.mock("./deals.db", () => ({
  createDeal: vi.fn().mockResolvedValue(42),
  listDeals: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  getDealById: vi.fn().mockResolvedValue(null),
  updateDeal: vi.fn().mockResolvedValue(undefined),
  countDealsByStage: vi.fn().mockResolvedValue([]),
  isValidStageTransition: vi.fn().mockReturnValue(true),
  getAllowedNextStages: vi.fn().mockReturnValue(["processing", "withdrawn"]),
  generateLoanNumber: vi.fn().mockReturnValue("LN-2025-1-123456"),
  addDealCondition: vi.fn().mockResolvedValue(10),
  listDealConditions: vi.fn().mockResolvedValue([]),
  getDealConditionById: vi.fn().mockResolvedValue(null),
  updateDealCondition: vi.fn().mockResolvedValue(undefined),
  deleteDealCondition: vi.fn().mockResolvedValue(undefined),
  addDealDocument: vi.fn().mockResolvedValue(20),
  listDealDocuments: vi.fn().mockResolvedValue([]),
  getDealDocumentById: vi.fn().mockResolvedValue(null),
  updateDealDocument: vi.fn().mockResolvedValue(undefined),
  addDealTimeline: vi.fn().mockResolvedValue(30),
  listDealTimeline: vi.fn().mockResolvedValue([]),
  addDealNote: vi.fn().mockResolvedValue(40),
  listDealNotes: vi.fn().mockResolvedValue([]),
  updateDealNote: vi.fn().mockResolvedValue(undefined),
  deleteDealNote: vi.fn().mockResolvedValue(undefined),
  getDefaultDocumentChecklist: vi.fn().mockReturnValue([
    { name: "Appraisal Report", documentType: "property_document", isRequired: true },
  ]),
  getDefaultConditions: vi.fn().mockReturnValue([
    { title: "Appraisal Received", conditionType: "ptd", category: "property" },
  ]),
}));

vi.mock("./db", () => {
  const chainResult: any[] = [];
  const chain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    having: vi.fn().mockReturnThis(),
    then: vi.fn((resolve: any) => resolve(chainResult)),
    [Symbol.iterator]: function* () { yield* chainResult; },
  };
  const mockDb = {
    select: vi.fn().mockReturnValue(chain),
    insert: vi.fn().mockReturnValue({ values: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([]) }) }),
    update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([]) }) }) }),
    delete: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
    query: {},
  };
  return {
  getDb: vi.fn().mockResolvedValue(mockDb),
  requireDb: vi.fn().mockResolvedValue(mockDb),
  createAuditLog: vi.fn().mockResolvedValue(undefined),
  upsertUser: vi.fn().mockResolvedValue(undefined),
  getUserByOpenId: vi.fn().mockResolvedValue(undefined),
  countAllUsers: vi.fn().mockResolvedValue(1),
  getUserById: vi.fn().mockResolvedValue(undefined),
  listUsers: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  updateUser: vi.fn().mockResolvedValue(undefined),
  createTenant: vi.fn().mockResolvedValue(1),
  getTenantById: vi.fn().mockResolvedValue(null),
  updateTenant: vi.fn().mockResolvedValue(undefined),
  listTenants: vi.fn().mockResolvedValue([]),
  createRole: vi.fn().mockResolvedValue(1),
  listRoles: vi.fn().mockResolvedValue([]),
  getRoleById: vi.fn().mockResolvedValue(null),
  updateRole: vi.fn().mockResolvedValue(undefined),
  deleteRole: vi.fn().mockResolvedValue(undefined),
  createPermission: vi.fn().mockResolvedValue(1),
  listPermissions: vi.fn().mockResolvedValue([]),
  assignRoleToUser: vi.fn().mockResolvedValue(undefined),
  removeRoleFromUser: vi.fn().mockResolvedValue(undefined),
  getUserRoles: vi.fn().mockResolvedValue([]),
  assignPermissionToRole: vi.fn().mockResolvedValue(undefined),
  getRolePermissions: vi.fn().mockResolvedValue([]),
  createRefreshToken: vi.fn().mockResolvedValue(undefined),
  getRefreshToken: vi.fn().mockResolvedValue(null),
  revokeRefreshToken: vi.fn().mockResolvedValue(undefined),
  revokeAllUserTokens: vi.fn().mockResolvedValue(undefined),
  listAuditLogs: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  getTenantSettings: vi.fn().mockResolvedValue(null),
  upsertTenantSettings: vi.fn().mockResolvedValue(undefined),
  listProductConfigs: vi.fn().mockResolvedValue([]),
  upsertProductConfig: vi.fn().mockResolvedValue(undefined),
  listFeeConfigs: vi.fn().mockResolvedValue([]),
  upsertFeeConfig: vi.fn().mockResolvedValue(undefined),
  listProductDocTemplates: vi.fn().mockResolvedValue([]),
  listProductCondTemplates: vi.fn().mockResolvedValue([]),
  seedProductFeeDefaultsIntoDeal: vi.fn().mockResolvedValue(undefined),
  stampTenantActivity: vi.fn().mockResolvedValue(undefined),
}});

// ─── Context Helpers ──────────────────────────────────────────────────────────

function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      email: "lo@test.com",
      name: "Test LO",
      loginMethod: "local",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      tenantId: 1,
      ...overrides,
    } as any,
    req: { protocol: "https", headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { clearCookie: vi.fn() } as any,
  };
}

function makeNoTenantCtx(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      email: "lo@test.com",
      name: "Test LO",
      loginMethod: "local",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      tenantId: null,
    } as any,
    req: { protocol: "https", headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { clearCookie: vi.fn() } as any,
  };
}

const MOCK_DEAL = {
  id: 42,
  tenantId: 1,
  loanNumber: "LN-2025-1-123456",
  borrowerFirstName: "John",
  borrowerLastName: "Doe",
  borrowerEmail: "john@example.com",
  borrowerPhone: "555-1234",
  borrowerCompany: null,
  coBorrowerName: null,
  propertyAddress: "123 Main St",
  propertyCity: "Los Angeles",
  propertyState: "CA",
  propertyZip: "90001",
  propertyType: "SFR",
  propertyValue: "500000",
  productType: "bridge",
  loanPurpose: "Purchase",
  loanAmount: "350000",
  interestRate: "10.5",
  termMonths: 12,
  amortizationMonths: null,
  ltv: "70",
  arv: null,
  arvLtv: null,
  originationFee: null,
  originationFeePercent: "2",
  processingFee: null,
  paymentType: "interest_only",
  prepaymentPenalty: false,
  prepaymentMonths: null,
  jurisdiction: "CA",
  currency: "USD",
  constructionBudget: null,
  numberOfDraws: null,
  rehabBudget: null,
  creditScore: 720,
  stage: "application",
  assignedLO: 1,
  assignedUW: null,
  assignedCL: null,
  leadId: null,
  targetCloseDate: null,
  approvalDate: null,
  fundedDate: null,
  withdrawnDate: null,
  declineReason: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const MOCK_CONDITION = {
  id: 10,
  dealId: 42,
  tenantId: 1,
  conditionType: "ptd",
  category: "property",
  title: "Appraisal Report",
  description: "Full appraisal required",
  status: "outstanding",
  priority: "high",
  dueDate: null,
  assignedTo: null,
  notes: null,
  satisfiedAt: null,
  satisfiedBy: null,
  waivedAt: null,
  waivedBy: null,
  waivedReason: null,
  createdBy: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const MOCK_DOCUMENT = {
  id: 20,
  dealId: 42,
  tenantId: 1,
  name: "Appraisal Report",
  documentType: "property_document",
  category: null,
  status: "pending",
  isRequired: true,
  fileUrl: null,
  fileKey: null,
  fileName: null,
  fileSize: null,
  mimeType: null,
  notes: null,
  uploadedBy: null,
  uploadedAt: null,
  reviewedBy: null,
  reviewedAt: null,
  rejectionReason: null,
  expiresAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ─── Tests ────────────────────────────────────────────────────────────────────

import * as dealsDb from "./deals.db";

describe("deals.create", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a deal and returns dealId and loanNumber", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.create({
      borrowerFirstName: "John",
      borrowerLastName: "Doe",
      productType: "bridge",
      loanAmount: "350000",
    });
    expect(result.success).toBe(true);
    expect(result.dealId).toBe(42);
    expect(result.loanNumber).toBe("LN-2025-1-123456");
    expect(dealsDb.createDeal).toHaveBeenCalledOnce();
  });

  it("seeds default documents and conditions when seedDefaults is true", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.create({
      borrowerFirstName: "Jane",
      borrowerLastName: "Smith",
      productType: "construction",
      loanAmount: "500000",
      seedDefaults: true,
    });
    expect(dealsDb.addDealDocument).toHaveBeenCalledOnce();
    expect(dealsDb.addDealCondition).toHaveBeenCalledOnce();
  });

  it("skips seeding when seedDefaults is false", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.create({
      borrowerFirstName: "Bob",
      borrowerLastName: "Jones",
      productType: "rehab",
      loanAmount: "200000",
      seedDefaults: false,
    });
    expect(dealsDb.addDealDocument).not.toHaveBeenCalled();
    expect(dealsDb.addDealCondition).not.toHaveBeenCalled();
  });

  it("throws FORBIDDEN when user has no tenantId", async () => {
    const caller = appRouter.createCaller(makeNoTenantCtx());
    await expect(caller.deals.create({
      borrowerFirstName: "X",
      borrowerLastName: "Y",
      productType: "bridge",
      loanAmount: "100000",
    })).rejects.toThrow("No tenant assigned");
  });

  it("validates required fields — missing loanAmount", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.create({
      borrowerFirstName: "X",
      borrowerLastName: "Y",
      productType: "bridge",
      loanAmount: "",
    })).rejects.toThrow();
  });
});

describe("deals.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns paginated deal list for the tenant", async () => {
    vi.mocked(dealsDb.listDeals).mockResolvedValue({
      data: [MOCK_DEAL as any],
      total: 1,
    });
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.list({});
    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(dealsDb.listDeals).toHaveBeenCalledWith(1, expect.objectContaining({ page: 1, limit: 20 }));
  });

  it("passes stage filter to db helper", async () => {
    vi.mocked(dealsDb.listDeals).mockResolvedValue({ data: [], total: 0 });
    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.list({ stage: "underwriting" });
    expect(dealsDb.listDeals).toHaveBeenCalledWith(1, expect.objectContaining({ stage: "underwriting" }));
  });

  it("throws FORBIDDEN when user has no tenantId", async () => {
    const caller = appRouter.createCaller(makeNoTenantCtx());
    await expect(caller.deals.list({})).rejects.toThrow("No tenant assigned");
  });
});

describe("deals.get", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns deal with conditions, documents, timeline, and notes", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });
    vi.mocked(dealsDb.listDealConditions).mockResolvedValue([MOCK_CONDITION as any]);
    vi.mocked(dealsDb.listDealDocuments).mockResolvedValue([MOCK_DOCUMENT as any]);
    vi.mocked(dealsDb.listDealTimeline).mockResolvedValue([]);
    vi.mocked(dealsDb.listDealNotes).mockResolvedValue([]);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.get({ id: 42 });

    expect(result.deal.id).toBe(42);
    expect(result.conditions).toHaveLength(1);
    expect(result.documents).toHaveLength(1);
    expect(result.timeline).toHaveLength(0);
    expect(result.notes).toHaveLength(0);
  });

  it("throws NOT_FOUND for non-existent deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.get({ id: 9999 })).rejects.toThrow("Deal not found");
  });

  it("enforces tenant isolation — deal from another tenant returns NOT_FOUND", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null); // returns null for wrong tenant
    const caller = appRouter.createCaller(makeCtx({ tenantId: 99 } as any));
    await expect(caller.deals.get({ id: 42 })).rejects.toThrow("Deal not found");
  });
});

describe("deals.updateStage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("transitions to a valid next stage", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });
    vi.mocked(dealsDb.isValidStageTransition).mockReturnValue(true);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.updateStage({ id: 42, stage: "processing" });

    expect(result.success).toBe(true);
    expect(dealsDb.updateDeal).toHaveBeenCalledWith(42, 1, expect.objectContaining({ stage: "processing" }));
    expect(dealsDb.addDealTimeline).toHaveBeenCalledOnce();
  });

  it("throws BAD_REQUEST for invalid stage transition", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: { ...MOCK_DEAL, stage: "funded" } as any });
    vi.mocked(dealsDb.isValidStageTransition).mockReturnValue(false);
    vi.mocked(dealsDb.getAllowedNextStages).mockReturnValue([]);

    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.updateStage({ id: 42, stage: "application" })).rejects.toThrow();
  });

  it("sets approvalDate when transitioning to approved", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: { ...MOCK_DEAL, stage: "underwriting" } as any });
    vi.mocked(dealsDb.isValidStageTransition).mockReturnValue(true);

    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.updateStage({ id: 42, stage: "approved", kycOverride: true, kycOverrideJustification: "Test bypass: KYC verified externally" });

    expect(dealsDb.updateDeal).toHaveBeenCalledWith(42, 1, expect.objectContaining({
      stage: "approved",
      approvalDate: expect.any(Date),
    }));
  });

  it("sets fundedDate when transitioning to funded", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: { ...MOCK_DEAL, stage: "closing" } as any });
    vi.mocked(dealsDb.isValidStageTransition).mockReturnValue(true);

    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.updateStage({ id: 42, stage: "funded", kycOverride: true, kycOverrideJustification: "Test bypass: KYC verified externally" });

    expect(dealsDb.updateDeal).toHaveBeenCalledWith(42, 1, expect.objectContaining({
      stage: "funded",
      fundedDate: expect.any(Date),
    }));
  });
});

describe("deals.pipeline", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns stage counts as numbers", async () => {
    vi.mocked(dealsDb.countDealsByStage).mockResolvedValue([
      { stage: "application", count: "5" },
      { stage: "processing", count: "3" },
    ]);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.pipeline();
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ stage: "application", count: 5 });
    expect(result[1]).toEqual({ stage: "processing", count: 3 });
  });
});

describe("deals.addCondition", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds a condition and logs timeline event", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.addCondition({
      dealId: 42,
      title: "Title Insurance",
      conditionType: "ptc",
    });

    expect(result.success).toBe(true);
    expect(result.conditionId).toBe(10);
    expect(dealsDb.addDealCondition).toHaveBeenCalledOnce();
    expect(dealsDb.addDealTimeline).toHaveBeenCalledOnce();
  });

  it("throws NOT_FOUND if deal does not exist", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.addCondition({
      dealId: 9999,
      title: "Test",
      conditionType: "ptd",
    })).rejects.toThrow("Deal not found");
  });

  it("validates required title field", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.addCondition({
      dealId: 42,
      title: "",
      conditionType: "ptd",
    })).rejects.toThrow();
  });
});

describe("deals.updateCondition", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates condition status to satisfied and logs timeline", async () => {
    vi.mocked(dealsDb.getDealConditionById).mockResolvedValue(MOCK_CONDITION as any);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.updateCondition({
      id: 10,
      dealId: 42,
      status: "satisfied",
    });

    expect(result.success).toBe(true);
    expect(dealsDb.updateDealCondition).toHaveBeenCalledWith(10, 1, expect.objectContaining({
      status: "satisfied",
      satisfiedAt: expect.any(Date),
      satisfiedBy: 1,
    }));
    expect(dealsDb.addDealTimeline).toHaveBeenCalledOnce();
  });

  it("updates condition status to waived with reason", async () => {
    vi.mocked(dealsDb.getDealConditionById).mockResolvedValue(MOCK_CONDITION as any);

    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.updateCondition({
      id: 10,
      dealId: 42,
      status: "waived",
      waivedReason: "Not applicable for this loan type",
    });

    expect(dealsDb.updateDealCondition).toHaveBeenCalledWith(10, 1, expect.objectContaining({
      status: "waived",
      waivedAt: expect.any(Date),
      waivedReason: "Not applicable for this loan type",
    }));
  });

  it("throws NOT_FOUND for non-existent condition", async () => {
    vi.mocked(dealsDb.getDealConditionById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.updateCondition({ id: 9999, dealId: 42 })).rejects.toThrow("Condition not found");
  });
});

describe("deals.addDocument", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds a document to the checklist", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.addDocument({
      dealId: 42,
      name: "Purchase Agreement",
      documentType: "legal_document",
    });

    expect(result.success).toBe(true);
    expect(result.docId).toBe(20);
    expect(dealsDb.addDealDocument).toHaveBeenCalledOnce();
  });

  it("validates required name field", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.addDocument({
      dealId: 42,
      name: "",
      documentType: "legal_document",
    })).rejects.toThrow();
  });
});

describe("deals.updateDocument", () => {
  beforeEach(() => vi.clearAllMocks());

  it("marks document as approved and logs timeline", async () => {
    vi.mocked(dealsDb.getDealDocumentById).mockResolvedValue(MOCK_DOCUMENT as any);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.updateDocument({
      id: 20,
      dealId: 42,
      status: "approved",
    });

    expect(result.success).toBe(true);
    expect(dealsDb.updateDealDocument).toHaveBeenCalledWith(20, 1, expect.objectContaining({
      status: "approved",
      reviewedBy: 1,
      reviewedAt: expect.any(Date),
    }));
    expect(dealsDb.addDealTimeline).toHaveBeenCalledOnce();
  });

  it("marks document as rejected with reason", async () => {
    vi.mocked(dealsDb.getDealDocumentById).mockResolvedValue(MOCK_DOCUMENT as any);

    const caller = appRouter.createCaller(makeCtx());
    await caller.deals.updateDocument({
      id: 20,
      dealId: 42,
      status: "rejected",
      rejectionReason: "Expired document",
    });

    expect(dealsDb.updateDealDocument).toHaveBeenCalledWith(20, 1, expect.objectContaining({
      status: "rejected",
      rejectionReason: "Expired document",
    }));
  });

  it("throws NOT_FOUND for non-existent document", async () => {
    vi.mocked(dealsDb.getDealDocumentById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.updateDocument({ id: 9999, dealId: 42 })).rejects.toThrow("Document not found");
  });
});

describe("deals.addNote", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds a note to the deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.addNote({
      dealId: 42,
      content: "Borrower confirmed employment",
    });

    expect(result.success).toBe(true);
    expect(result.noteId).toBe(40);
    expect(dealsDb.addDealNote).toHaveBeenCalledWith(expect.objectContaining({
      dealId: 42,
      content: "Borrower confirmed employment",
      userId: 1,
    }));
    expect(dealsDb.addDealTimeline).toHaveBeenCalledOnce();
  });

  it("validates note content is not empty", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.addNote({ dealId: 42, content: "" })).rejects.toThrow();
  });

  it("throws NOT_FOUND if deal does not exist", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.addNote({ dealId: 9999, content: "Test" })).rejects.toThrow("Deal not found");
  });
});

describe("deals.assign", () => {
  beforeEach(() => vi.clearAllMocks());

  it("assigns underwriter to a deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.assign({ id: 42, assignedUW: 5 });

    expect(result.success).toBe(true);
    expect(dealsDb.updateDeal).toHaveBeenCalledWith(42, 1, expect.objectContaining({ assignedUW: 5 }));
    expect(dealsDb.addDealTimeline).toHaveBeenCalledOnce();
  });

  it("throws NOT_FOUND for non-existent deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.assign({ id: 9999, assignedLO: 1 })).rejects.toThrow("Deal not found");
  });
});

describe("deals.allowedStages", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns allowed next stages for a deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({ deal: MOCK_DEAL as any });
    vi.mocked(dealsDb.getAllowedNextStages).mockReturnValue(["processing", "withdrawn", "declined"]);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.deals.allowedStages({ id: 42 });

    expect(result).toContain("processing");
    expect(result).toContain("withdrawn");
  });

  it("throws NOT_FOUND for non-existent deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.deals.allowedStages({ id: 9999 })).rejects.toThrow("Deal not found");
  });
});
