import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Mock all DB modules ───────────────────────────────────────────────────────

vi.mock("./servicing.db", () => ({
  createLoan: vi.fn(),
  getLoanById: vi.fn(),
  getLoanByDealId: vi.fn(),
  listLoans: vi.fn(),
  updateLoan: vi.fn(),
  getLoanStats: vi.fn(),
  bulkInsertSchedule: vi.fn(),
  getScheduleByLoan: vi.fn(),
  getNextDueSchedulePeriod: vi.fn(),
  updateSchedulePeriod: vi.fn(),
  createTransaction: vi.fn(),
  getTransactionById: vi.fn(),
  listTransactions: vi.fn(),
  updateTransaction: vi.fn(),
  createLedgerEntry: vi.fn(),
  getLedgerByLoan: vi.fn(),
  createLoanFee: vi.fn(),
  getLoanFeeById: vi.fn(),
  listLoanFees: vi.fn(),
  getOutstandingFeesTotal: vi.fn(),
  updateLoanFee: vi.fn(),
}));

vi.mock("./deals.db", () => ({
  getDealById: vi.fn(),
  updateDeal: vi.fn(),
  addDealTimeline: vi.fn(),
  addDealCondition: vi.fn(),
  listDealConditions: vi.fn(),
  addDealDocument: vi.fn(),
  listDealDocuments: vi.fn(),
  addDealNote: vi.fn(),
  listDealNotes: vi.fn(),
  updateDealCondition: vi.fn(),
  deleteDealCondition: vi.fn(),
  updateDealDocument: vi.fn(),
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
    insert: vi.fn().mockReturnValue({ values: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([{ insertId: 1 }]), $returningId: vi.fn().mockResolvedValue([{ insertId: 1 }]) }) }),
    update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }) }),
    delete: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
    query: {},
  };
  return {
  getDb: vi.fn().mockResolvedValue(mockDb),
  requireDb: vi.fn().mockResolvedValue(mockDb),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
  getUserById: vi.fn(),
  listUsers: vi.fn(),
  countAllUsers: vi.fn(),
  createTenant: vi.fn(),
  getTenantById: vi.fn(),
  listRoles: vi.fn(),
  createRole: vi.fn(),
  assignRoleToUser: vi.fn(),
  getUserRoles: vi.fn(),
  createPermission: vi.fn(),
  assignPermissionToRole: vi.fn(),
  getRolePermissions: vi.fn(),
  createAuditLog: vi.fn(),
  listAuditLogs: vi.fn(),
  getTenantSettings: vi.fn(),
  upsertTenantSettings: vi.fn(),
  listProductConfigs: vi.fn(),
  upsertProductConfig: vi.fn(),
  listFeeConfigs: vi.fn(),
  upsertFeeConfig: vi.fn(),
  stampTenantActivity: vi.fn().mockResolvedValue(undefined),
}});

vi.mock("./dripTrigger", () => ({
  triggerDripEnrollments: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./leads.db", () => ({
  createLead: vi.fn(),
  getLeadById: vi.fn(),
  listLeads: vi.fn(),
  updateLead: vi.fn(),
  addLeadActivity: vi.fn(),
  addLeadNote: vi.fn(),
  updateLeadNote: vi.fn(),
  deleteLeadNote: vi.fn(),
  getLeadPipelineCounts: vi.fn(),
}));

import * as servicingDb from "./servicing.db";
import * as dealsDb from "./deals.db";

// ─── Loan Schedule Engine Tests ───────────────────────────────────────────────

describe("Loan Schedule Engine — generateSchedule", async () => {
  const { generateSchedule, calcDailyInterest, calcAccruedInterest, calcPayoffAmount } = await import("./loan-schedule.engine");

  describe("Interest Only", () => {
    it("generates correct IO schedule for 12-month bridge loan", () => {
      const result = generateSchedule({
        principal: 500_000,
        annualRate: 0.10,
        termMonths: 12,
        paymentType: "interest_only",
        frequency: "monthly",
        fundedDate: new Date("2025-01-01"),
        firstPaymentDate: new Date("2025-02-01"),
      });

      expect(result.periods).toHaveLength(12);

      // IO: principal due = 0 for all periods except last (balloon)
      result.periods.slice(0, 11).forEach((p) => {
        expect(p.principalDue).toBe(0);
        // Monthly interest: 500,000 * 10% / 12 = 4,166.67
        expect(p.interestDue).toBeCloseTo(4166.67, 0);
      });

      // Last period: balloon payment = full principal
      const last = result.periods[11];
      expect(last.principalDue).toBeCloseTo(500_000, 0);
      expect(last.totalDue).toBeCloseTo(504_166.67, 0);
    });

    it("generates correct IO schedule for quarterly payments", () => {
      const result = generateSchedule({
        principal: 1_000_000,
        annualRate: 0.09,
        termMonths: 12,
        paymentType: "interest_only",
        frequency: "quarterly",
        fundedDate: new Date("2025-01-01"),
        firstPaymentDate: new Date("2025-04-01"),
      });

      expect(result.periods).toHaveLength(4);
      // 3 months of interest: 1,000,000 * 9% / 12 * 3 = 22,500
      result.periods.slice(0, 3).forEach((p) => {
        expect(p.principalDue).toBe(0);
        expect(p.interestDue).toBeCloseTo(22_500, 0);
      });
    });
  });

  describe("Fully Amortizing", () => {
    it("generates correct amortizing schedule for 30-year loan", () => {
      const result = generateSchedule({
        principal: 300_000,
        annualRate: 0.06,
        termMonths: 360,
        paymentType: "amortizing",
        frequency: "monthly",
        fundedDate: new Date("2025-01-01"),
        firstPaymentDate: new Date("2025-02-01"),
      });

      expect(result.periods).toHaveLength(360);

      // Monthly payment should be ~$1,798.65
      expect(result.periods[0].totalDue).toBeCloseTo(1798.65, 0);

      // Opening balance of first period = principal
      expect(result.periods[0].openingBalance).toBeCloseTo(300_000, 0);

      // Closing balance of last period should be ~0
      expect(result.periods[359].closingBalance).toBeCloseTo(0, 0);
    });

    it("balance decreases each period in amortizing schedule", () => {
      const result = generateSchedule({
        principal: 100_000,
        annualRate: 0.08,
        termMonths: 60,
        paymentType: "amortizing",
        frequency: "monthly",
        fundedDate: new Date("2025-01-01"),
        firstPaymentDate: new Date("2025-02-01"),
      });

      expect(result.periods).toHaveLength(60);

      // Balance should decrease each period
      for (let i = 1; i < result.periods.length; i++) {
        expect(result.periods[i].openingBalance).toBeLessThan(result.periods[i - 1].openingBalance);
      }
    });
  });

  describe("Balloon Payment", () => {
    it("generates correct balloon schedule (30-year amort, 5-year term)", () => {
      const result = generateSchedule({
        principal: 500_000,
        annualRate: 0.07,
        termMonths: 60,
        amortizationMonths: 360,
        paymentType: "balloon",
        frequency: "monthly",
        fundedDate: new Date("2025-01-01"),
        firstPaymentDate: new Date("2025-02-01"),
      });

      expect(result.periods).toHaveLength(60);

      // Last period has balloon: remaining principal + regular interest
      const lastPeriod = result.periods[59];
      const balloonTotal = lastPeriod.totalDue;
      expect(balloonTotal).toBeGreaterThan(400_000); // Large balloon
    });
  });

  describe("calcDailyInterest", () => {
    it("calculates correct daily interest on $500k at 10%", () => {
      // 500,000 * 10% / 365 = $136.99
      const daily = calcDailyInterest(500_000, 0.10);
      expect(daily).toBeCloseTo(136.99, 1);
    });

    it("returns 0 for zero balance", () => {
      expect(calcDailyInterest(0, 0.10)).toBe(0);
    });

    it("returns 0 for zero rate", () => {
      expect(calcDailyInterest(500_000, 0)).toBe(0);
    });
  });

  describe("calcAccruedInterest", () => {
    it("calculates accrued interest over 30 days (30/360 convention)", () => {
      const from = new Date("2025-01-01");
      const to = new Date("2025-01-31");
      // 500,000 * 10% * 30 / 360 = $4,166.67 (30/360 convention)
      const interest = calcAccruedInterest(500_000, 0.10, from, to);
      expect(interest).toBeCloseTo(4166.67, 0);
    });

    it("returns 0 for same date", () => {
      const date = new Date("2025-01-01");
      expect(calcAccruedInterest(500_000, 0.10, date, date)).toBe(0);
    });
  });

  describe("calcPayoffAmount", () => {
    it("calculates total payoff correctly", () => {
      const total = calcPayoffAmount(450_000, 3821.92, 500, 0);
      expect(total).toBeCloseTo(454_321.92, 0);
    });

    it("includes prepayment penalty in total", () => {
      const total = calcPayoffAmount(500_000, 0, 0, 12_500);
      expect(total).toBe(512_500);
    });
  });
});

// ─── Servicing Router Tests ────────────────────────────────────────────────────

function makeCtx(tenantId = 1, role = "admin"): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      name: "Test User",
      email: "test@example.com",
      loginMethod: "local",
      role: role as any,
      tenantId,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {}, ip: "127.0.0.1" } as any,
    res: { clearCookie: vi.fn() } as any,
  };
}

describe("servicing.activateLoan", () => {
  beforeEach(() => vi.clearAllMocks());

  it("activates a funded deal and creates a loan with schedule", async () => {
    const mockDeal = {
      deal: {
        id: 1,
        tenantId: 1,
        stage: "funded",
        loanNumber: "LN-2025-1-ABCD",
        borrowerFirstName: "John",
        borrowerLastName: "Doe",
        borrowerEmail: "john@example.com",
        borrowerPhone: "555-1234",
        productType: "bridge",
        loanAmount: "500000",
        interestRate: "10",
        termMonths: 12,
        paymentType: "interest_only",
        paymentFrequency: "monthly",
        currency: "USD",
        jurisdiction: "CA",
        fundedDate: new Date("2025-01-15"),
        prepaymentPenalty: false,
        amortizationMonths: null,
        prepaymentMonths: null,
      },
      conditions: [],
      documents: [],
      timeline: [],
      notes: [],
    };

    vi.mocked(dealsDb.getDealById).mockResolvedValue(mockDeal as any);
    vi.mocked(servicingDb.getLoanByDealId).mockResolvedValue(null as any);
    vi.mocked(servicingDb.createLoan).mockResolvedValue(1); // returns loanId
    vi.mocked(servicingDb.bulkInsertSchedule).mockResolvedValue(undefined);
    vi.mocked(servicingDb.createLedgerEntry).mockResolvedValue(undefined);
    vi.mocked(dealsDb.updateDeal).mockResolvedValue(undefined);
    vi.mocked(dealsDb.addDealTimeline).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.activateLoan({
      dealId: 1,
      fundedDate: "2025-01-15T00:00:00Z",
      firstPaymentDate: "2025-02-15T00:00:00Z",
    });

    expect(result.loanId).toBe(1);
    expect(result.loanNumber).toBe("LN-2025-1-ABCD");
    expect(result.schedule.periods).toHaveLength(12);
    expect(servicingDb.createLoan).toHaveBeenCalledTimes(1);
    expect(servicingDb.bulkInsertSchedule).toHaveBeenCalledTimes(1);
  });

  it("throws NOT_FOUND if deal does not exist", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue(null as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.activateLoan({
        dealId: 999,
        fundedDate: "2025-01-15T00:00:00Z",
        firstPaymentDate: "2025-02-15T00:00:00Z",
      })
    ).rejects.toThrow("Deal not found");
  });

  it("throws BAD_REQUEST if deal is not in funded stage", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({
      deal: { id: 1, tenantId: 1, stage: "approved", loanNumber: "LN-001" },
      conditions: [], documents: [], timeline: [], notes: [],
    } as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.activateLoan({
        dealId: 1,
        fundedDate: "2025-01-15T00:00:00Z",
        firstPaymentDate: "2025-02-15T00:00:00Z",
      })
    ).rejects.toThrow("funded stage");
  });

  it("throws CONFLICT if loan already activated for deal", async () => {
    vi.mocked(dealsDb.getDealById).mockResolvedValue({
      deal: { id: 1, tenantId: 1, stage: "funded", loanNumber: "LN-001",
        loanAmount: "500000", interestRate: "10", termMonths: 12,
        paymentType: "interest_only", prepaymentPenalty: false },
      conditions: [], documents: [], timeline: [], notes: [],
    } as any);
    vi.mocked(servicingDb.getLoanByDealId).mockResolvedValue({ id: 5 } as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.activateLoan({
        dealId: 1,
        fundedDate: "2025-01-15T00:00:00Z",
        firstPaymentDate: "2025-02-15T00:00:00Z",
      })
    ).rejects.toThrow("already activated");
  });
});

describe("servicing.postPayment", () => {
  beforeEach(() => vi.clearAllMocks());

  it("posts a payment and creates transaction and ledger entry", async () => {
    const mockLoan = {
      id: 1, tenantId: 1, status: "active",
      currentPrincipal: "500000", interestRate: "10",
      paymentType: "interest_only", paymentFrequency: "monthly",
      lastPaymentDate: new Date("2025-01-15"),
      totalInterestPaid: "0", totalPrincipalPaid: "0", totalFeesPaid: "0",
      fundedDate: new Date("2025-01-15"),
    };

    vi.mocked(servicingDb.getLoanById).mockResolvedValue(mockLoan as any);
    vi.mocked(servicingDb.getOutstandingFeesTotal).mockResolvedValue(0);
    // Provide a schedule period so interestDue > 0 and ledger entry is written
    vi.mocked(servicingDb.getNextDueSchedulePeriod).mockResolvedValue({
      id: 1, periodNumber: 1, interestDue: "4166.67", principalDue: "0",
      totalDue: "4166.67", paidAmount: "0", status: "due",
    } as any);
    vi.mocked(servicingDb.getScheduleByLoan).mockResolvedValue([] as any);
    vi.mocked(servicingDb.updateSchedulePeriod).mockResolvedValue(undefined);
    vi.mocked(servicingDb.createTransaction).mockResolvedValue(1); // returns txId
    vi.mocked(servicingDb.createLedgerEntry).mockResolvedValue(undefined);
    vi.mocked(servicingDb.updateLoan).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.postPayment({
      loanId: 1,
      amount: 4166.67,
      paymentDate: "2025-02-15T00:00:00Z",
      effectiveDate: "2025-02-15T00:00:00Z",
      paymentMethod: "ach",
      transactionType: "payment",
    });

    expect(result.transactionId).toBe(1);
    expect(result.allocation).toBeDefined();
    expect(servicingDb.createTransaction).toHaveBeenCalledTimes(1);
    expect(servicingDb.createLedgerEntry).toHaveBeenCalled();
    expect(servicingDb.updateLoan).toHaveBeenCalled();
  });

  it("throws NOT_FOUND if loan does not exist", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValue(null as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.postPayment({
        loanId: 999,
        amount: 1000,
        paymentDate: "2025-02-15T00:00:00Z",
        effectiveDate: "2025-02-15T00:00:00Z",
        paymentMethod: "ach",
        transactionType: "payment",
      })
    ).rejects.toThrow("Loan not found");
  });

  it("throws BAD_REQUEST for paid-off loan", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValue({
      id: 1, tenantId: 1, status: "paid_off", currentPrincipal: "0",
    } as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.postPayment({
        loanId: 1,
        amount: 1000,
        paymentDate: "2025-02-15T00:00:00Z",
        effectiveDate: "2025-02-15T00:00:00Z",
        paymentMethod: "ach",
        transactionType: "payment",
      })
    ).rejects.toThrow("paid off");
  });

  it("includes outstanding fees in allocation", async () => {
    const mockLoan = {
      id: 1, tenantId: 1, status: "active",
      currentPrincipal: "500000", interestRate: "10",
      paymentType: "interest_only", paymentFrequency: "monthly",
      lastPaymentDate: new Date("2025-01-15"),
      totalInterestPaid: "0", totalPrincipalPaid: "0", totalFeesPaid: "0",
      fundedDate: new Date("2025-01-15"),
    };

    vi.mocked(servicingDb.getLoanById).mockResolvedValue(mockLoan as any);
    vi.mocked(servicingDb.getOutstandingFeesTotal).mockResolvedValue(35); // $35 NSF fee outstanding
    vi.mocked(servicingDb.getNextDueSchedulePeriod).mockResolvedValue({
      id: 2, periodNumber: 1, interestDue: "4166.67", principalDue: "0",
      totalDue: "4166.67", paidAmount: "0", status: "due",
    } as any);
    vi.mocked(servicingDb.getScheduleByLoan).mockResolvedValue([] as any);
    vi.mocked(servicingDb.updateSchedulePeriod).mockResolvedValue(undefined);
    vi.mocked(servicingDb.createTransaction).mockResolvedValue(2);
    vi.mocked(servicingDb.createLedgerEntry).mockResolvedValue(undefined);
    vi.mocked(servicingDb.updateLoan).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.postPayment({
      loanId: 1,
      amount: 4201.67,
      paymentDate: "2025-02-15T00:00:00Z",
      effectiveDate: "2025-02-15T00:00:00Z",
      paymentMethod: "ach",
      transactionType: "payment",
    });

    expect(result.allocation.allocatedFees).toBeCloseTo(35, 0);
  });
});

describe("servicing.reverseTransaction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reverses a posted transaction and restores loan balance", async () => {
    const mockTx = {
      id: 1, loanId: 1, tenantId: 1, status: "posted", amount: "4166.67",
      allocatedPrincipal: "0", allocatedInterest: "4166.67", allocatedFees: "0",
      transactionType: "payment", paymentMethod: "ach",
    };

    const mockLoan = {
      id: 1, tenantId: 1, status: "active",
      currentPrincipal: "500000", totalInterestPaid: "4166.67",
      totalPrincipalPaid: "0", totalFeesPaid: "0",
    };

    vi.mocked(servicingDb.getTransactionById).mockResolvedValue(mockTx as any);
    vi.mocked(servicingDb.getLoanById).mockResolvedValue(mockLoan as any);
    vi.mocked(servicingDb.updateTransaction).mockResolvedValue(undefined);
    vi.mocked(servicingDb.createTransaction).mockResolvedValue(2);
    vi.mocked(servicingDb.createLedgerEntry).mockResolvedValue(undefined);
    vi.mocked(servicingDb.updateLoan).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.reverseTransaction({
      transactionId: 1,
      reason: "Duplicate payment entered in error",
    });

    expect(result.reversalTransactionId).toBe(2);
    expect(servicingDb.updateTransaction).toHaveBeenCalledWith(
      1, 1,
      expect.objectContaining({ status: "reversed", reversedById: 2, reversalReason: "Duplicate payment entered in error" })
    );
    expect(servicingDb.updateLoan).toHaveBeenCalled();
  });

  it("throws NOT_FOUND if transaction does not exist", async () => {
    vi.mocked(servicingDb.getTransactionById).mockResolvedValue(null as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.reverseTransaction({ transactionId: 999, reason: "test reason for reversal" })
    ).rejects.toThrow("Transaction not found");
  });

  it("throws BAD_REQUEST if transaction is already reversed", async () => {
    vi.mocked(servicingDb.getTransactionById).mockResolvedValue({
      id: 1, loanId: 1, tenantId: 1, status: "reversed", amount: "1000",
      allocatedPrincipal: "0", allocatedInterest: "1000", allocatedFees: "0",
    } as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.reverseTransaction({ transactionId: 1, reason: "test reason for reversal" })
    ).rejects.toThrow("Only posted transactions can be reversed");
  });
});

describe("servicing.markNSF", () => {
  beforeEach(() => vi.clearAllMocks());

  it("marks a transaction as NSF and assesses NSF fee", async () => {
    const mockTx = {
      id: 1, loanId: 1, tenantId: 1, status: "posted", amount: "4166.67",
      allocatedPrincipal: "0", allocatedInterest: "4166.67", allocatedFees: "0",
      transactionType: "payment", paymentMethod: "ach",
    };

    const mockLoan = {
      id: 1, tenantId: 1, status: "active",
      currentPrincipal: "500000", totalInterestPaid: "4166.67",
      totalPrincipalPaid: "0", totalFeesPaid: "0",
    };

    vi.mocked(servicingDb.getTransactionById).mockResolvedValue(mockTx as any);
    vi.mocked(servicingDb.getLoanById).mockResolvedValue(mockLoan as any);
    vi.mocked(servicingDb.updateTransaction).mockResolvedValue(undefined);
    vi.mocked(servicingDb.createLedgerEntry).mockResolvedValue(undefined);
    vi.mocked(servicingDb.updateLoan).mockResolvedValue(undefined);
    vi.mocked(servicingDb.createLoanFee).mockResolvedValue(10); // returns feeId

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.markNSF({
      transactionId: 1,
      nsfFeeAmount: 35,
      returnDate: "2025-02-18T00:00:00Z",
    });

    expect(result.nsfFeeId).toBe(10);
    expect(result.newPrincipalBalance).toBeCloseTo(500_000, 0); // principal restored (IO loan, no principal allocated)
    expect(servicingDb.createLoanFee).toHaveBeenCalledWith(
      expect.objectContaining({ feeType: "nsf_fee", amount: "35" })
    );
    expect(servicingDb.updateTransaction).toHaveBeenCalledWith(1, 1, expect.objectContaining({ status: "returned" }));
  });

  it("throws NOT_FOUND if transaction does not exist", async () => {
    vi.mocked(servicingDb.getTransactionById).mockResolvedValue(null as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.markNSF({ transactionId: 999, nsfFeeAmount: 35, returnDate: "2025-02-18T00:00:00Z" })
    ).rejects.toThrow();
  });
});

describe("servicing.assessLateFee", () => {
  beforeEach(() => vi.clearAllMocks());

  it("assesses a late fee on an active loan and returns feeId", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValue({
      id: 1, tenantId: 1, status: "active", currentPrincipal: "500000",
    } as any);
    vi.mocked(servicingDb.createLoanFee).mockResolvedValue(5); // returns feeId
    vi.mocked(servicingDb.createLedgerEntry).mockResolvedValue(undefined);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.assessLateFee({ loanId: 1, amount: 50 });

    expect(result.feeId).toBe(5);
    expect(servicingDb.createLoanFee).toHaveBeenCalledWith(
      expect.objectContaining({ feeType: "late_fee", amount: "50" })
    );
  });

  it("throws NOT_FOUND if loan does not exist", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValue(null as any);

    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.servicing.assessLateFee({ loanId: 999, amount: 50 })
    ).rejects.toThrow();
  });
});

describe("servicing.calcPayoff", () => {
  beforeEach(() => vi.clearAllMocks());

  it("calculates payoff amount with accrued interest and outstanding fees", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValue({
      id: 1, tenantId: 1, status: "active",
      currentPrincipal: "500000", interestRate: "10",
      lastPaymentDate: new Date("2025-01-15"),
      fundedDate: new Date("2025-01-01"),
      prepaymentPenalty: false,
      prepaymentMonths: null,
      maturityDate: new Date("2026-01-15"),
    } as any);
    vi.mocked(servicingDb.getOutstandingFeesTotal).mockResolvedValue(35);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.calcPayoff({
      loanId: 1,
      asOfDate: "2025-02-15T00:00:00Z",
    });

    expect(result.currentPrincipal).toBe(500_000);
    expect(result.accruedInterest).toBeGreaterThan(0);
    expect(result.outstandingFees).toBe(35);
    expect(result.prepaymentPenalty).toBe(0);
    expect(result.totalPayoff).toBeGreaterThan(500_000);
  });

  it("includes prepayment penalty when applicable", async () => {
    vi.mocked(servicingDb.getLoanById).mockResolvedValue({
      id: 1, tenantId: 1, status: "active",
      currentPrincipal: "500000", interestRate: "10",
      lastPaymentDate: new Date("2025-01-15"),
      fundedDate: new Date("2025-01-01"),
      prepaymentPenalty: true,
      prepaymentMonths: 3,
      maturityDate: new Date("2026-01-15"),
    } as any);
    vi.mocked(servicingDb.getOutstandingFeesTotal).mockResolvedValue(0);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.calcPayoff({
      loanId: 1,
      asOfDate: "2025-02-15T00:00:00Z",
    });

    // 3-month penalty on $500k at 10%: 500,000 * 10% / 12 * 3 = $12,500
    expect(result.prepaymentPenalty).toBeCloseTo(12_500, 0);
  });
});

describe("servicing.list — tenant isolation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("only returns loans for the authenticated user's tenant", async () => {
    vi.mocked(servicingDb.listLoans).mockResolvedValue({ loans: [], total: 0 } as any);

    const caller = appRouter.createCaller(makeCtx(2));
    await caller.servicing.list({});

    expect(servicingDb.listLoans).toHaveBeenCalledWith(2, expect.any(Object));
  });
});

describe("servicing.getStats", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns portfolio statistics for the tenant", async () => {
    vi.mocked(servicingDb.getLoanStats).mockResolvedValue({
      totalLoans: 10,
      activeLoans: 8,
      delinquentLoans: 1,
      defaultLoans: 0,
      paidOffLoans: 1,
      totalPortfolio: "4500000",
      totalInterestCollected: "125000",
    } as any);

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.servicing.getStats();

    expect(result.totalLoans).toBe(10);
    expect(result.activeLoans).toBe(8);
    expect(result.totalPortfolio).toBe("4500000");
  });
});
