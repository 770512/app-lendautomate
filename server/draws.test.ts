/**
 * Construction Draw Management — unit tests
 *
 * These tests exercise the draws tRPC router procedures using mocked DB helpers
 * so no real database connection is required.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";
import type { User } from "../drizzle/schema";

// ─── Mock all external dependencies ──────────────────────────────────────────
vi.mock("./constructionDraws.db", () => ({
  createDraw: vi.fn().mockResolvedValue(1),
  getDrawById: vi.fn(),
  listDrawsByLoan: vi.fn().mockResolvedValue([]),
  updateDraw: vi.fn().mockResolvedValue(undefined),
  getDrawStats: vi.fn().mockResolvedValue({
    totalBudget: 500_000,
    holdbackBalance: 400_000,
    totalDisbursed: 100_000,
    totalApproved: 0,
    drawCount: 1,
    disbursedCount: 1,
    maxDraws: 5,
  }),
  getNextDrawNumber: vi.fn().mockResolvedValue(2),
}));

vi.mock("./servicing.db", () => ({
  getLoanById: vi.fn().mockResolvedValue({
    id: 10,
    loanId: 10,
    tenantId: 1,
    loanNumber: "LN-001",
    productType: "construction",
    currentPrincipal: "300000.00",
    constructionBudget: "500000.00",
    holdbackBalance: "400000.00",
    numberOfDraws: 5,
    dealId: 5,
    borrowerEmail: "borrower@example.com",
    borrowerFirstName: "John",
  }),
  createTransaction: vi.fn().mockResolvedValue(99),
  createLedgerEntry: vi.fn().mockResolvedValue(undefined),
  updateLoan: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

vi.mock("./_core/email", () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db", () => ({ getDb: vi.fn().mockResolvedValue(null), requireDb: vi.fn().mockResolvedValue(null), db: null }));

// ─── Import router after mocks ────────────────────────────────────────────────
import { appRouter } from "./routers";
import * as drawsDb from "./constructionDraws.db";
import * as servicingDb from "./servicing.db";
import * as notification from "./_core/notification";
import * as email from "./_core/email";

// ─── Test context factory ─────────────────────────────────────────────────────
function makeCtx(overrides: Partial<User> = {}): TrpcContext {
  const user: User = {
    id: 1,
    openId: "test-user",
    email: "lender@example.com",
    name: "Test Lender",
    loginMethod: "manus",
    role: "admin",
    tenantId: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function makeDraw(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    loanId: 10,
    dealId: 5,
    tenantId: 1,
    drawNumber: 1,
    status: "draft",
    requestedAmount: "50000.00",
    requestedDate: new Date(),
    approvedAmount: null,
    approvedBy: null,
    approvedDate: null,
    disbursedAmount: null,
    disbursedDate: null,
    disbursementMethod: null,
    referenceNumber: null,
    transactionId: null,
    inspectionDate: null,
    inspectorName: null,
    inspectorReport: null,
    rejectionReason: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────
describe("draws.create", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a draw and notifies owner", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.create({ loanId: 10, requestedAmount: 50_000 });
    expect(result.drawNumber).toBe(2);
    expect(drawsDb.createDraw).toHaveBeenCalledOnce();
    expect(notification.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ title: "New Draw Request Created" })
    );
  });

  it("rejects when requested amount exceeds holdback balance", async () => {
    vi.mocked(drawsDb.getDrawStats).mockResolvedValueOnce({
      totalBudget: 500_000,
      holdbackBalance: 10_000,
      totalDisbursed: 490_000,
      totalApproved: 0,
      drawCount: 4,
      disbursedCount: 4,
      maxDraws: 5,
    });
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.create({ loanId: 10, requestedAmount: 50_000 })
    ).rejects.toThrow(/exceeds remaining holdback/i);
  });

  it("rejects when max draws reached", async () => {
    vi.mocked(drawsDb.getDrawStats).mockResolvedValueOnce({
      totalBudget: 500_000,
      holdbackBalance: 100_000,
      totalDisbursed: 400_000,
      totalApproved: 0,
      drawCount: 5,
      disbursedCount: 5,
      maxDraws: 5,
    });
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.create({ loanId: 10, requestedAmount: 10_000 })
    ).rejects.toThrow(/maximum number of draws/i);
  });

  it("rejects for non-construction loan", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValueOnce({
      id: 10,
      loanId: 10,
      tenantId: 1,
      loanNumber: "LN-002",
      productType: "bridge",
      currentPrincipal: "300000.00",
      constructionBudget: null,
      holdbackBalance: null,
      numberOfDraws: null,
      dealId: 5,
      borrowerEmail: null,
      borrowerFirstName: null,
    } as any);
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.create({ loanId: 10, requestedAmount: 10_000 })
    ).rejects.toThrow(/construction\/rehab loans/i);
  });
});

describe("draws.submitForReview", () => {
  beforeEach(() => vi.clearAllMocks());

  it("submits a draft draw for review and notifies owner", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw() as any);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.submitForReview({ drawId: 1 });
    expect(result.success).toBe(true);
    expect(drawsDb.updateDraw).toHaveBeenCalledWith(1, 1, { status: "submitted" });
    expect(notification.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Draw Submitted for Review" })
    );
  });

  it("rejects if draw is not in draft status", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "submitted" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.submitForReview({ drawId: 1 })
    ).rejects.toThrow(/cannot submit/i);
  });
});

describe("draws.approve", () => {
  beforeEach(() => vi.clearAllMocks());

  it("approves a submitted draw", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "submitted" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.approve({ drawId: 1, approvedAmount: 45_000 });
    expect(result.success).toBe(true);
    expect(drawsDb.updateDraw).toHaveBeenCalledWith(
      1, 1,
      expect.objectContaining({ status: "approved", approvedAmount: "45000" })
    );
  });

  it("rejects if approved amount exceeds requested amount", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "submitted", requestedAmount: "30000.00" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.approve({ drawId: 1, approvedAmount: 50_000 })
    ).rejects.toThrow(/cannot exceed requested amount/i);
  });

  it("rejects if draw is in wrong status", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "disbursed" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.approve({ drawId: 1, approvedAmount: 10_000 })
    ).rejects.toThrow(/cannot approve/i);
  });
});

describe("draws.disburse", () => {
  beforeEach(() => vi.clearAllMocks());

  it("disburses an approved draw, posts transaction and ledger entry, updates loan", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(
      makeDraw({ status: "approved", approvedAmount: "50000.00" }) as any
    );
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.disburse({
      drawId: 1,
      disbursedAmount: 50_000,
      disbursementMethod: "wire",
      disbursedDate: new Date().toISOString(),
    });
    expect(result.success).toBe(true);
    expect(result.transactionId).toBe(99);
    expect(servicingDb.createTransaction).toHaveBeenCalledOnce();
    expect(servicingDb.createLedgerEntry).toHaveBeenCalledOnce();
    expect(servicingDb.updateLoan).toHaveBeenCalledOnce();
    expect(email.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining("Disbursed") })
    );
    expect(notification.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Draw Disbursed" })
    );
  });

  it("rejects if draw is not in approved status", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "submitted" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.disburse({
        drawId: 1,
        disbursedAmount: 50_000,
        disbursementMethod: "wire",
        disbursedDate: new Date().toISOString(),
      })
    ).rejects.toThrow(/must be 'approved'/i);
  });

  it("rejects if disbursed amount exceeds approved amount", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(
      makeDraw({ status: "approved", approvedAmount: "30000.00" }) as any
    );
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.disburse({
        drawId: 1,
        disbursedAmount: 50_000,
        disbursementMethod: "wire",
        disbursedDate: new Date().toISOString(),
      })
    ).rejects.toThrow(/cannot exceed approved amount/i);
  });

  it("rejects if disbursed amount exceeds holdback balance", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(
      makeDraw({ status: "approved", approvedAmount: "500000.00" }) as any
    );
    vi.mocked(drawsDb.getDrawStats).mockResolvedValueOnce({
      totalBudget: 500_000,
      holdbackBalance: 5_000,
      totalDisbursed: 495_000,
      totalApproved: 0,
      drawCount: 4,
      disbursedCount: 4,
      maxDraws: 5,
    });
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.disburse({
        drawId: 1,
        disbursedAmount: 50_000,
        disbursementMethod: "wire",
        disbursedDate: new Date().toISOString(),
      })
    ).rejects.toThrow(/exceeds remaining holdback/i);
  });
});

describe("draws.reject", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects a submitted draw and notifies owner", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "submitted" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.reject({ drawId: 1, rejectionReason: "Insufficient documentation" });
    expect(result.success).toBe(true);
    expect(drawsDb.updateDraw).toHaveBeenCalledWith(
      1, 1,
      expect.objectContaining({ status: "rejected", rejectionReason: "Insufficient documentation" })
    );
    expect(notification.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Draw Rejected" })
    );
  });

  it("rejects if draw is in a terminal status", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "disbursed" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.draws.reject({ drawId: 1, rejectionReason: "Too late" })
    ).rejects.toThrow(/cannot reject/i);
  });
});

describe("draws.updateInspection", () => {
  beforeEach(() => vi.clearAllMocks());

  it("records inspection details and sets status to under_review", async () => {
    vi.mocked(drawsDb.getDrawById).mockResolvedValueOnce(makeDraw({ status: "submitted" }) as any);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.updateInspection({
      drawId: 1,
      inspectionDate: new Date().toISOString(),
      inspectorName: "Jane Inspector",
      inspectorReport: "All work verified",
    });
    expect(result.success).toBe(true);
    expect(drawsDb.updateDraw).toHaveBeenCalledWith(
      1, 1,
      expect.objectContaining({ status: "under_review", inspectorName: "Jane Inspector" })
    );
  });
});

describe("draws.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns draws and stats for a construction loan", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.list({ loanId: 10 });
    expect(result.draws).toEqual([]);
    expect(result.stats.totalBudget).toBe(500_000);
    expect(result.isConstructionLoan).toBe(true);
  });

  it("returns isConstructionLoan=false for non-construction loan", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValueOnce({
      id: 10,
      tenantId: 1,
      loanNumber: "LN-003",
      productType: "bridge",
      currentPrincipal: "200000.00",
      constructionBudget: null,
      holdbackBalance: null,
      numberOfDraws: null,
      dealId: null,
      borrowerEmail: null,
      borrowerFirstName: null,
    } as any);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.draws.list({ loanId: 10 });
    expect(result.isConstructionLoan).toBe(false);
  });
});
