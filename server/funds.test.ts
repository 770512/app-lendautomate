import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Mock all DB helpers ───────────────────────────────────────────────────
vi.mock("./funds.db", () => ({
  createFund: vi.fn(),
  listFunds: vi.fn(),
  getFundById: vi.fn(),
  updateFund: vi.fn(),
  getFundStats: vi.fn(),
  createInvestor: vi.fn(),
  listInvestors: vi.fn(),
  getInvestorById: vi.fn(),
  updateInvestor: vi.fn(),
  createSubscription: vi.fn(),
  listSubscriptions: vi.fn(),
  getSubscriptionById: vi.fn(),
  updateSubscription: vi.fn(),
  createCapitalCall: vi.fn(),
  listCapitalCalls: vi.fn(),
  getCapitalCallById: vi.fn(),
  updateCapitalCall: vi.fn(),
  createDistribution: vi.fn(),
  listDistributions: vi.fn(),
  getDistributionById: vi.fn(),
  calculateAndSaveNav: vi.fn(),
  getNavHistory: vi.fn(),
  getInvestorPortalData: vi.fn(),
  listSubscriptionsByFund: vi.fn().mockResolvedValue([]),
}));

vi.mock("./db", () => ({
  createAuditLog: vi.fn(),
  getUserById: vi.fn(),
  getDb: vi.fn().mockResolvedValue(null),
  requireDb: vi.fn().mockResolvedValue(null),
}));

import * as fundsDb from "./funds.db";
import * as db from "./db";

// ─── Context helpers ───────────────────────────────────────────────────────
function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "local:admin@test.com",
      name: "Admin User",
      email: "admin@test.com",
      loginMethod: "local",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      tenantId: 1,
      status: "active",
      ...overrides,
    } as TrpcContext["user"],
    req: { protocol: "https", headers: {}, ip: "127.0.0.1" } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function makeFund(overrides = {}) {
  return {
    id: 1,
    tenantId: 1,
    name: "Maple Bridge Fund I",
    fundType: "mortgage_investment_corporation",
    currency: "CAD",
    targetSize: "10000000.00",
    currentNav: "10500000.00",
    totalUnitsOutstanding: "10500.000000",
    navPerUnit: "1000.000000",
    managementFeeRate: "0.0200",
    performanceFeeRate: "0.2000",
    hurdleRate: "0.0800",
    status: "active",
    inceptionDate: new Date("2023-01-01"),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeInvestor(overrides = {}) {
  return {
    id: 1,
    tenantId: 1,
    name: "John Smith",
    email: "john@example.com",
    phone: "555-1234",
    investorType: "individual",
    accreditedStatus: "accredited",
    kycStatus: "approved",
    kycApprovedAt: new Date("2023-06-01"),
    kycExpiresAt: new Date("2025-06-01"),
    taxCountry: "US",
    withholdingRate: "0.0000",
    status: "active",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeSubscription(overrides = {}) {
  return {
    id: 1,
    fundId: 1,
    investorId: 1,
    tenantId: 1,
    committedAmount: "500000.00",
    fundedAmount: "500000.00",
    unitsOwned: "500.000000",
    ownershipPct: "0.047619",
    dripEnabled: false,
    status: "active",
    subscriptionDate: new Date("2023-02-01"),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeCapitalCall(overrides = {}) {
  return {
    id: 1,
    fundId: 1,
    tenantId: 1,
    callNumber: 1,
    callDate: new Date("2023-03-01"),
    dueDate: new Date("2023-03-15"),
    amountCalled: "1000000.00",
    amountPaid: "0.00",
    status: "pending",
    description: "Initial capital call",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeDistribution(overrides = {}) {
  return {
    id: 1,
    fundId: 1,
    tenantId: 1,
    distributionType: "interest",
    periodStart: new Date("2023-01-01"),
    periodEnd: new Date("2023-01-31"),
    totalAmount: "50000.00",
    navAtDistribution: "10500000.00",
    status: "pending",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ─── FUND MANAGEMENT TESTS ────────────────────────────────────────────────
describe("funds.createFund", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a fund and returns it", async () => {
    const fund = makeFund();
    vi.mocked(fundsDb.createFund).mockResolvedValue(fund);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.createFund({
      name: "Maple Bridge Fund I",
      fundType: "mortgage_investment_corporation",
      currency: "CAD",
      targetSize: 10000000,
      managementFeeRate: 0.02,
      performanceFeeRate: 0.2,
      hurdleRate: 0.08,
      inceptionDate: "2023-01-01",
    });

    expect(result.name).toBe("Maple Bridge Fund I");
    expect(fundsDb.createFund).toHaveBeenCalledOnce();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
  });

  it("throws UNAUTHORIZED when no user", async () => {
    const ctx = makeCtx();
    ctx.user = null;
    const caller = appRouter.createCaller(ctx);
    await expect(caller.funds.createFund({
      name: "Test Fund",
      fundType: "mortgage_investment_corporation",
      currency: "USD",
      targetSize: 1000000,
    })).rejects.toThrow();
  });
});

describe("funds.listFunds", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns list of funds for the tenant", async () => {
    const funds = [makeFund(), makeFund({ id: 2, name: "Fund II" })];
    vi.mocked(fundsDb.listFunds).mockResolvedValue(funds);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.listFunds({});

    expect(result).toHaveLength(2);
    expect(fundsDb.listFunds).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 1 }));
  });

  it("filters by status", async () => {
    vi.mocked(fundsDb.listFunds).mockResolvedValue([makeFund()]);
    const caller = appRouter.createCaller(makeCtx());
    await caller.funds.listFunds({ status: "active" });
    expect(fundsDb.listFunds).toHaveBeenCalledWith(expect.objectContaining({ status: "active" }));
  });

  it("enforces tenant isolation — uses caller's tenantId", async () => {
    vi.mocked(fundsDb.listFunds).mockResolvedValue([]);
    const caller = appRouter.createCaller(makeCtx({ tenantId: 42 } as any));
    await caller.funds.listFunds({});
    expect(fundsDb.listFunds).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 42 }));
  });
});

describe("funds.getFund", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns fund with stats", async () => {
    const fund = makeFund();
    const stats = { totalInvestors: 5, totalCommitted: "2500000.00", totalFunded: "2500000.00", activeLoans: 3 };
    vi.mocked(fundsDb.getFundById).mockResolvedValue(fund);
    vi.mocked(fundsDb.getFundStats).mockResolvedValue(stats);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.getFund({ id: 1 });

    expect(result.fund.id).toBe(1);
    expect(result.stats.totalInvestors).toBe(5);
  });

  it("throws NOT_FOUND for missing fund", async () => {
    vi.mocked(fundsDb.getFundById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.getFund({ id: 999 })).rejects.toThrow("Fund not found");
  });
});

describe("funds.updateFund", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates fund name and returns updated fund", async () => {
    const updated = makeFund({ name: "Maple Bridge Fund I (Updated)" });
    vi.mocked(fundsDb.getFundById).mockResolvedValue(makeFund());
    vi.mocked(fundsDb.updateFund).mockResolvedValue(updated);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.updateFund({ id: 1, data: { name: "Maple Bridge Fund I (Updated)" } });

    expect(result.name).toBe("Maple Bridge Fund I (Updated)");
    expect(db.createAuditLog).toHaveBeenCalledOnce();
  });
});

// ─── INVESTOR MANAGEMENT TESTS ────────────────────────────────────────────
describe("funds.createInvestor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates an investor and returns it", async () => {
    const investor = makeInvestor();
    vi.mocked(fundsDb.createInvestor).mockResolvedValue(investor);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.createInvestor({
      name: "John Smith",
      email: "john@example.com",
      investorType: "individual",
      accreditedStatus: "accredited",
      taxCountry: "US",
    });

    expect(result.name).toBe("John Smith");
    expect(result.kycStatus).toBe("approved");
    expect(fundsDb.createInvestor).toHaveBeenCalledOnce();
  });

  it("throws UNAUTHORIZED when no user", async () => {
    const ctx = makeCtx();
    ctx.user = null;
    const caller = appRouter.createCaller(ctx);
    await expect(caller.funds.createInvestor({
      name: "Test",
      email: "test@test.com",
      investorType: "individual",
      accreditedStatus: "accredited",
      taxCountry: "US",
    })).rejects.toThrow();
  });
});

describe("funds.listInvestors", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns investors for the tenant", async () => {
    const investors = [makeInvestor(), makeInvestor({ id: 2, name: "Jane Doe", email: "jane@example.com" })];
    vi.mocked(fundsDb.listInvestors).mockResolvedValue(investors);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.listInvestors({});

    expect(result).toHaveLength(2);
    expect(fundsDb.listInvestors).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 1 }));
  });

  it("filters by kycStatus", async () => {
    vi.mocked(fundsDb.listInvestors).mockResolvedValue([makeInvestor()]);
    const caller = appRouter.createCaller(makeCtx());
    await caller.funds.listInvestors({ kycStatus: "approved" });
    expect(fundsDb.listInvestors).toHaveBeenCalledWith(expect.objectContaining({ kycStatus: "approved" }));
  });
});

// ─── SUBSCRIPTION TESTS ───────────────────────────────────────────────────
describe("funds.createSubscription", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a subscription and returns it", async () => {
    const sub = makeSubscription();
    vi.mocked(fundsDb.getFundById).mockResolvedValue(makeFund());
    vi.mocked(fundsDb.getInvestorById).mockResolvedValue(makeInvestor());
    vi.mocked(fundsDb.createSubscription).mockResolvedValue(sub);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.createSubscription({
      fundId: 1,
      investorId: 1,
      committedAmount: 500000,
      subscriptionDate: "2023-02-01",
    });

    expect(result.committedAmount).toBe("500000.00");
    expect(fundsDb.createSubscription).toHaveBeenCalledOnce();
  });

  it("throws NOT_FOUND when fund does not exist", async () => {
    vi.mocked(fundsDb.getFundById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.createSubscription({
      fundId: 999,
      investorId: 1,
      committedAmount: 100000,
      subscriptionDate: "2023-02-01",
    })).rejects.toThrow("Fund not found");
  });

  it("throws NOT_FOUND when investor does not exist", async () => {
    vi.mocked(fundsDb.getFundById).mockResolvedValue(makeFund());
    vi.mocked(fundsDb.getInvestorById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.createSubscription({
      fundId: 1,
      investorId: 999,
      committedAmount: 100000,
      subscriptionDate: "2023-02-01",
    })).rejects.toThrow("Investor not found");
  });
});

describe("funds.listSubscriptions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns subscriptions for a fund", async () => {
    const subs = [makeSubscription(), makeSubscription({ id: 2, investorId: 2 })];
    vi.mocked(fundsDb.listSubscriptions).mockResolvedValue(subs);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.listSubscriptions({ fundId: 1 });

    expect(result).toHaveLength(2);
    expect(fundsDb.listSubscriptions).toHaveBeenCalledWith(expect.objectContaining({ fundId: 1 }));
  });
});

// ─── CAPITAL CALL TESTS ───────────────────────────────────────────────────
describe("funds.createCapitalCall", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a capital call and returns it", async () => {
    const cc = makeCapitalCall();
    vi.mocked(fundsDb.getFundById).mockResolvedValue(makeFund());
    vi.mocked(fundsDb.createCapitalCall).mockResolvedValue(cc);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.createCapitalCall({
      fundId: 1,
      callDate: "2023-03-01",
      dueDate: "2023-03-15",
      amountCalled: 1000000,
      description: "Initial capital call",
    });

    expect(result.amountCalled).toBe("1000000.00");
    expect(result.status).toBe("pending");
    expect(fundsDb.createCapitalCall).toHaveBeenCalledOnce();
  });

  it("throws NOT_FOUND when fund does not exist", async () => {
    vi.mocked(fundsDb.getFundById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.createCapitalCall({
      fundId: 999,
      callDate: "2023-03-01",
      dueDate: "2023-03-15",
      amountCalled: 1000000,
    })).rejects.toThrow("Fund not found");
  });
});

describe("funds.updateCapitalCall", () => {
  beforeEach(() => vi.clearAllMocks());

  it("marks a capital call as paid", async () => {
    const updated = makeCapitalCall({ status: "paid", amountPaid: "1000000.00" });
    vi.mocked(fundsDb.getCapitalCallById).mockResolvedValue(makeCapitalCall());
    vi.mocked(fundsDb.updateCapitalCall).mockResolvedValue(updated);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.updateCapitalCall({
      id: 1,
      data: { status: "paid", amountPaid: 1000000 },
    });

    expect(result.status).toBe("paid");
    expect(result.amountPaid).toBe("1000000.00");
  });

  it("throws NOT_FOUND for missing capital call", async () => {
    vi.mocked(fundsDb.getCapitalCallById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.updateCapitalCall({
      id: 999,
      data: { status: "paid" },
    })).rejects.toThrow("Capital call not found");
  });
});

// ─── DISTRIBUTION TESTS ───────────────────────────────────────────────────
describe("funds.createDistribution", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a distribution and returns it", async () => {
    const dist = makeDistribution();
    vi.mocked(fundsDb.getFundById).mockResolvedValue(makeFund());
    vi.mocked(fundsDb.createDistribution).mockResolvedValue(dist);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.createDistribution({
      fundId: 1,
      distributionType: "interest",
      periodStart: "2023-01-01",
      periodEnd: "2023-01-31",
      totalAmount: 50000,
    });

    expect(result.totalAmount).toBe("50000.00");
    expect(result.distributionType).toBe("interest");
    expect(fundsDb.createDistribution).toHaveBeenCalledOnce();
  });

  it("throws NOT_FOUND when fund does not exist", async () => {
    vi.mocked(fundsDb.getFundById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.createDistribution({
      fundId: 999,
      distributionType: "interest",
      periodStart: "2023-01-01",
      periodEnd: "2023-01-31",
      totalAmount: 50000,
    })).rejects.toThrow("Fund not found");
  });
});

describe("funds.listDistributions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns distributions for a fund", async () => {
    const dists = [makeDistribution(), makeDistribution({ id: 2, distributionType: "principal_return" })];
    vi.mocked(fundsDb.listDistributions).mockResolvedValue(dists);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.listDistributions({ fundId: 1 });

    expect(result).toHaveLength(2);
    expect(fundsDb.listDistributions).toHaveBeenCalledWith(expect.objectContaining({ fundId: 1 }));
  });
});

// ─── NAV TESTS ────────────────────────────────────────────────────────────
describe("funds.calculateNav", () => {
  beforeEach(() => vi.clearAllMocks());

  it("calculates and saves NAV for a fund", async () => {
    const navRecord = {
      id: 1,
      fundId: 1,
      navDate: new Date(),
      totalAssets: "10500000.00",
      totalLiabilities: "0.00",
      netAssets: "10500000.00",
      totalUnitsOutstanding: "10500.000000",
      navPerUnit: "1000.000000",
      createdAt: new Date(),
    };
    vi.mocked(fundsDb.getFundById).mockResolvedValue(makeFund());
    vi.mocked(fundsDb.calculateAndSaveNav).mockResolvedValue(navRecord);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.calculateNav({
      fundId: 1,
      navDate: "2023-01-31",
      totalAssets: 10500000,
      totalLiabilities: 0,
    });

    expect(result.navPerUnit).toBe("1000.000000");
    expect(result.netAssets).toBe("10500000.00");
  });

  it("throws NOT_FOUND when fund does not exist", async () => {
    vi.mocked(fundsDb.getFundById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.calculateNav({
      fundId: 999,
      navDate: "2023-01-31",
      totalAssets: 1000000,
      totalLiabilities: 0,
    })).rejects.toThrow("Fund not found");
  });
});

// ─── INVESTOR PORTAL TESTS ────────────────────────────────────────────────
describe("funds.getInvestorPortal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns investor portal data with subscriptions, distributions, and summary", async () => {
    const portalData = {
      investor: makeInvestor(),
      subscriptions: [makeSubscription()],
      distributions: [],
      summary: {
        totalCommitted: 500000,
        totalFunded: 500000,
        totalDistributed: 0,
        totalUnits: 500,
      },
    };
    vi.mocked(fundsDb.getInvestorPortalData).mockResolvedValue(portalData);
    vi.mocked(fundsDb.getInvestorById).mockResolvedValue(makeInvestor());

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.funds.getInvestorPortal({ investorId: 1 });

    expect(result.investor.name).toBe("John Smith");
    expect(result.subscriptions).toHaveLength(1);
    expect(result.summary.totalCommitted).toBe(500000);
  });

  it("throws NOT_FOUND when investor does not exist", async () => {
    vi.mocked(fundsDb.getInvestorById).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.funds.getInvestorPortal({ investorId: 999 })).rejects.toThrow("Investor not found");
  });
});
