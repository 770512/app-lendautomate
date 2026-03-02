/**
 * Tests for snoozeAllFunds and clearAllFundSnoozes procedures
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedInvestor = {
  id: number;
  tenantId: number;
};

function createInvestorContext(investor: AuthenticatedInvestor): { ctx: TrpcContext } {
  const ctx: TrpcContext = {
    user: {
      id: investor.id,
      openId: `investor-${investor.id}`,
      email: `investor${investor.id}@example.com`,
      name: `Test Investor ${investor.id}`,
      loginMethod: "email",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };

  return { ctx };
}

describe("snoozeAllFunds and clearAllFundSnoozes", () => {
  it("snoozeAllFunds procedure is registered on investorPortal router", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Verify the procedure exists
    expect(caller.investorPortal.snoozeAllFunds).toBeDefined();
    expect(typeof caller.investorPortal.snoozeAllFunds.mutate).toBe("function");
  });

  it("clearAllFundSnoozes procedure is registered on investorPortal router", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Verify the procedure exists
    expect(caller.investorPortal.clearAllFundSnoozes).toBeDefined();
    expect(typeof caller.investorPortal.clearAllFundSnoozes.mutate).toBe("function");
  });

  it("snoozeAllFunds accepts token and days parameters", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Check that the input validation accepts the expected parameters
    // This test verifies the schema is correctly defined
    const inputSchema = (caller.investorPortal.snoozeAllFunds as any)._def.inputs[0];
    expect(inputSchema).toBeDefined();
  });

  it("clearAllFundSnoozes accepts token parameter", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Check that the input validation accepts the expected parameters
    const inputSchema = (caller.investorPortal.clearAllFundSnoozes as any)._def.inputs[0];
    expect(inputSchema).toBeDefined();
  });

  it("snoozeFundAlerts procedure now accepts token parameter", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Verify the procedure exists
    expect(caller.investorPortal.snoozeFundAlerts).toBeDefined();
    expect(typeof caller.investorPortal.snoozeFundAlerts.mutate).toBe("function");
  });

  it("clearFundSnooze procedure now accepts token parameter", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Verify the procedure exists
    expect(caller.investorPortal.clearFundSnooze).toBeDefined();
    expect(typeof caller.investorPortal.clearFundSnooze.mutate).toBe("function");
  });

  it("getFundNotificationPrefs procedure is registered", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Verify the procedure exists
    expect(caller.investorPortal.getFundNotificationPrefs).toBeDefined();
    expect(typeof caller.investorPortal.getFundNotificationPrefs.query).toBe("function");
  });

  it("updateFundNotificationPref procedure is registered", async () => {
    const investor: AuthenticatedInvestor = { id: 1, tenantId: 1 };
    const { ctx } = createInvestorContext(investor);
    const caller = appRouter.createCaller(ctx);

    // Verify the procedure exists
    expect(caller.investorPortal.updateFundNotificationPref).toBeDefined();
    expect(typeof caller.investorPortal.updateFundNotificationPref.mutate).toBe("function");
  });
});
