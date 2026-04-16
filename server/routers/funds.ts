import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { generateCapitalCallNoticePdf } from "../capital-call-notice";
import { sendPushToInvestors } from "../investorPush";
import { sendPushToLenderUsers } from "../lenderPush";
import {
  addLoanToFund,
  calculateAndSaveNav,
  calculateDistributionAllocations,
  createCapitalCall,
  createCapitalCallResponses,
  createDistribution,
  createDistributionAllocations,
  createFund,
  createInvestor,
  createSubscription,
  getCapitalCallById,
  getCapitalCallResponses,
  getDistributionAllocations,
  getDistributionById,
  getFundById,
  getFundLoans,
  getFundStats,
  getInvestorById,
  getNavHistory,
  getNextCapitalCallNumber,
  getSubscriptionById,
  issueCapitalCall,
  listCapitalCallsByFund,
  listDistributionsByFund,
  listFunds,
  listInvestors,
  listSubscriptionsByFund,
  listSubscriptions,
  listCapitalCalls,
  listDistributions,
  updateCapitalCall,
  markAllocationPaid,
  recordCapitalCallPayment,
  bulkMarkCapitalCallPaid,
  updateDistribution,
  updateFund,
  updateInvestor,
  updateSubscription,
  getInvestorPortalData,
  getLatestCapitalCallProgressByTenant,
  getUpcomingCapitalCalls,
} from "../funds.db";
import { createAuditLog, getDb } from "../db";
import { requireModule } from "../_core/moduleGuard";

// ─── FUNDS ROUTER ─────────────────────────────────────────────────────────────

export const fundsRouter = router({

  // ── Fund CRUD ──────────────────────────────────────────────────────────────

  createFund: protectedProcedure
    .input(z.object({
      name: z.string().min(2).max(255),
      description: z.string().optional(),
      fundType: z.enum(["mortgage_fund", "syndication", "reit", "private_credit", "mortgage_investment_corporation"]),
      currency: z.enum(["USD", "CAD"]).default("USD"),
      jurisdiction: z.enum(["US", "CA"]).default("US"),
      targetSize: z.union([z.string().regex(/^\d+(\.\d{1,2})?$/), z.number()]).transform((v) => String(v)),
      managementFeeRate: z.union([z.string(), z.number()]).transform((v) => String(v)).optional(),
      performanceFeeRate: z.union([z.string(), z.number()]).transform((v) => String(v)).optional(),
      hurdleRate: z.union([z.string(), z.number()]).transform((v) => String(v)).optional(),
      inceptionDate: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v),
      managedBy: z.number().int().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await requireModule(ctx, 'funds');
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fundData = { ...input, tenantId: ctx.user.tenantId! };
      const fundOrId = await createFund(fundData as Parameters<typeof createFund>[0]);
      const fund = typeof fundOrId === "number" ? await getFundById(fundOrId, ctx.user.tenantId!) : fundOrId;
      const entityId = typeof fundOrId === "number" ? String(fundOrId) : String((fund as { id: number })?.id ?? 0);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "CREATE",
        entityType: "fund",
        entityId,
        after: input as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      return fund!;
    }),

  listFunds: protectedProcedure
    .input(z.object({ status: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return listFunds({ tenantId: ctx.user.tenantId!, status: input.status });
    }),

  getFund: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.id, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const stats = await getFundStats(input.id);
      return { fund, stats };
    }),

  updateFund: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      data: z.object({
        name: z.string().min(2).max(255).optional(),
        description: z.string().optional(),
        status: z.enum(["active", "closed", "winding_down", "pending"]).optional(),
        targetSize: z.string().optional(),
        managementFeeRate: z.string().optional(),
        performanceFeeRate: z.string().optional(),
        hurdleRate: z.string().optional(),
        closingDate: z.date().optional(),
        managedBy: z.number().int().optional(),
      }),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.id, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const updated = await updateFund(input.id, ctx.user.tenantId!, input.data);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "UPDATE",
        entityType: "fund",
        entityId: String(input.id),
        before: fund as unknown as Record<string, unknown>,
        after: input.data as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      return updated!;
    }),

  addLoanToFund: protectedProcedure
    .input(z.object({
      fundId: z.number().int(),
      loanId: z.number().int(),
      allocationPct: z.string().regex(/^\d+(\.\d{1,4})?$/),
      allocatedAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const id = await addLoanToFund({ ...input, addedBy: ctx.user.id });
      return { id };
    }),

  // ── Investors ──────────────────────────────────────────────────────────────

  createInvestor: protectedProcedure
    .input(z.object({
      name: z.string().min(2).max(255),
      email: z.string().email(),
      phone: z.string().optional(),
      investorType: z.enum(["individual", "joint", "corporate", "trust", "ira", "pension"]),
      accreditedStatus: z.enum(["accredited", "non_accredited", "pending_review", "expired"]).optional(),
      taxCountry: z.enum(["US", "CA", "other"]).default("US"),
      taxId: z.string().optional(),
      withholdingRate: z.string().optional(),
      bankName: z.string().optional(),
      bankAccountNumber: z.string().optional(),
      bankRoutingNumber: z.string().optional(),
      address: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const investorOrId = await createInvestor({ ...input, tenantId: ctx.user.tenantId!, createdBy: ctx.user.id });
      const investor = typeof investorOrId === "number" ? await getInvestorById(investorOrId, ctx.user.tenantId!) : investorOrId;
      const investorEntityId = typeof investorOrId === "number" ? String(investorOrId) : String((investor as { id: number })?.id ?? 0);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "CREATE",
        entityType: "investor",
        entityId: investorEntityId,
        after: { ...input, email: "[redacted]" } as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      return investor!;
    }),

  listInvestors: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      kycStatus: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return listInvestors({ tenantId: ctx.user.tenantId!, ...input });
    }),

  getInvestor: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const investor = await getInvestorById(input.id, ctx.user.tenantId!);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND", message: "Investor not found" });
      return investor;
    }),

  updateInvestor: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      data: z.object({
        name: z.string().min(2).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        accreditedStatus: z.enum(["accredited", "non_accredited", "pending_review", "expired"]).optional(),
        kycStatus: z.enum(["pending", "approved", "rejected", "expired"]).optional(),
        kycApprovedAt: z.date().optional(),
        kycExpiresAt: z.date().optional(),
        taxId: z.string().optional(),
        withholdingRate: z.string().optional(),
        bankName: z.string().optional(),
        bankAccountNumber: z.string().optional(),
        bankRoutingNumber: z.string().optional(),
        address: z.string().optional(),
        notes: z.string().optional(),
        status: z.enum(["active", "inactive", "suspended"]).optional(),
      }),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const investor = await getInvestorById(input.id, ctx.user.tenantId!);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND", message: "Investor not found" });
      await updateInvestor(input.id, ctx.user.tenantId!, input.data);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "UPDATE",
        entityType: "investor",
        entityId: String(input.id),
        before: investor as unknown as Record<string, unknown>,
        after: input.data as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      return { success: true };
    }),

  // ── Subscriptions ──────────────────────────────────────────────────────────

  subscribe: protectedProcedure
    .input(z.object({
      investorId: z.number().int(),
      fundId: z.number().int(),
      committedAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
      subscriptionDate: z.date(),
      dripEnabled: z.boolean().default(false),
      preferredReturnRate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const investor = await getInvestorById(input.investorId, ctx.user.tenantId!);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND", message: "Investor not found" });
      if (investor.kycStatus !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Investor KYC must be approved before subscribing" });
      }
      const id = await createSubscription(input);
      // Update fund committed capital
      const newCommitted = (parseFloat(fund.committedCapital) + parseFloat(input.committedAmount)).toFixed(2);
      await updateFund(input.fundId, ctx.user.tenantId!, { committedCapital: newCommitted });
      return { id };
    }),

  createSubscription: protectedProcedure
    .input(z.object({
      investorId: z.number().int(),
      fundId: z.number().int(),
      committedAmount: z.union([z.string().regex(/^\d+(\.\d{1,2})?$/), z.number()]).transform((v) => String(v)),
      subscriptionDate: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v),
      dripEnabled: z.boolean().default(false),
      preferredReturnRate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const investor = await getInvestorById(input.investorId, ctx.user.tenantId!);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND", message: "Investor not found" });
      const subOrId = await createSubscription(input);
      const sub = typeof subOrId === "number" ? await getSubscriptionById(subOrId) : subOrId;
      return sub!;
    }),

  fundSubscription: protectedProcedure
    .input(z.object({
      subscriptionId: z.number().int(),
      fundedAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
      fundedDate: z.date(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const sub = await getSubscriptionById(input.subscriptionId);
      if (!sub) throw new TRPCError({ code: "NOT_FOUND", message: "Subscription not found" });
      const fund = await getFundById(sub.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });

      const navPerUnit = parseFloat(fund.navPerUnit);
      const fundedAmount = parseFloat(input.fundedAmount);
      const newUnits = navPerUnit > 0 ? fundedAmount / navPerUnit : fundedAmount;
      const totalUnits = parseFloat(fund.totalUnits) + newUnits;
      const newCalledCapital = (parseFloat(fund.calledCapital) + fundedAmount).toFixed(2);

      // Recalculate ownership for all active subscriptions (simplified)
      const ownershipPct = totalUnits > 0 ? newUnits / totalUnits : 0;

      await updateSubscription(input.subscriptionId, {
        status: "active",
        fundedAmount: input.fundedAmount,
        unitsOwned: newUnits.toFixed(6),
        ownershipPct: ownershipPct.toFixed(6),
        fundedDate: input.fundedDate,
      });

      await updateFund(sub.fundId, ctx.user.tenantId!, {
        calledCapital: newCalledCapital,
        totalUnits: totalUnits.toFixed(6),
      });

      return { success: true, unitsIssued: newUnits.toFixed(6), navPerUnit };
    }),

  listSubscriptions: protectedProcedure
    .input(z.object({ fundId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return listSubscriptions({ fundId: input.fundId });
    }),

  // ── Capital Calls ──────────────────────────────────────────────────────────

  createCapitalCall: protectedProcedure
    .input(z.object({
      fundId: z.number().int(),
      callDate: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v).optional(),
      dueDate: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v),
      amountCalled: z.union([z.string().regex(/^\d+(\.\d{1,2})?$/), z.number()]).transform((v) => String(v)).optional(),
      totalAmount: z.union([z.string().regex(/^\d+(\.\d{1,2})?$/), z.number()]).transform((v) => String(v)).optional(),
      description: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const effectiveAmount = input.amountCalled ?? input.totalAmount ?? "0";
      const callNumber = 1; // Will be auto-incremented by DB in production
      const ccOrId = await createCapitalCall({
        fundId: input.fundId,
        callNumber,
        totalAmount: effectiveAmount,
        dueDate: input.dueDate,
        notes: input.notes ?? input.description,
        issuedBy: ctx.user.id,
        callDate: input.callDate,
        amountCalled: effectiveAmount,
        description: input.description,
        tenantId: ctx.user.tenantId!,
      });
      const cc = typeof ccOrId === "number" ? await getCapitalCallById(ccOrId) : ccOrId;
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "CREATE",
        entityType: "capital_call",
        entityId: String((cc as { id: number })?.id ?? 0),
        after: input as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      return cc!;
    }),

  updateCapitalCall: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      data: z.object({
        status: z.enum(["draft", "issued", "partially_funded", "fully_funded", "cancelled", "paid"]).optional(),
        amountPaid: z.union([z.string(), z.number()]).transform((v) => String(v)).optional(),
        notes: z.string().optional(),
      }),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const cc = await getCapitalCallById(input.id);
      if (!cc) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call not found" });
      const updated = await updateCapitalCall(input.id, input.data as Parameters<typeof updateCapitalCall>[1]);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "UPDATE",
        entityType: "capital_call",
        entityId: String(input.id),
        before: cc as unknown as Record<string, unknown>,
        after: input.data as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      return updated!;
    }),

  issueCapitalCall: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const call = await getCapitalCallById(input.id);
      if (!call) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call not found" });
      if (call.status !== "draft") throw new TRPCError({ code: "BAD_REQUEST", message: "Only draft capital calls can be issued" });

      // Get active subscriptions and create per-investor responses
      const subscriptions = await listSubscriptionsByFund(call.fundId);
      const activeSubscriptions = subscriptions.filter((s) => s.status === "active");
      const totalAmount = parseFloat(call.totalAmount);

      const responses = activeSubscriptions.map((sub) => ({
        investorId: sub.investorId,
        subscriptionId: sub.id,
        amountDue: (totalAmount * parseFloat(sub.ownershipPct)).toFixed(2),
      }));

      await issueCapitalCall(input.id, ctx.user.id);
      await createCapitalCallResponses(input.id, responses);

      return { success: true, responseCount: responses.length };
    }),

  recordCapitalCallPayment: protectedProcedure
    .input(z.object({
      responseId: z.number().int(),
      amountPaid: z.string().regex(/^\d+(\.\d{1,2})?$/),
      paymentReference: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const result = await recordCapitalCallPayment(input.responseId, input.amountPaid, input.paymentReference);
      // Fire lender push notification for capital call funded (non-blocking)
      sendPushToLenderUsers({
        tenantId: ctx.user.tenantId!,
        eventType: "capital_call_funded",
        payload: {
          title: "Capital Call Payment Received",
          body: `$${parseFloat(input.amountPaid).toLocaleString()} received for capital call response #${input.responseId}.`,
          url: "/funds",
          tag: `cc_funded_${input.responseId}`,
        },
      }).catch(() => {});
      return result;
    }),
  bulkMarkCapitalCallPaid: protectedProcedure
    .input(z.object({
      capitalCallId: z.number().int(),
      paymentReference: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      // Verify the capital call belongs to a fund owned by this tenant
      const cc = await getCapitalCallById(input.capitalCallId);
      if (!cc) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call not found" });
      const fund = await getFundById(cc.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call not found or access denied" });
      return bulkMarkCapitalCallPaid(input.capitalCallId, input.paymentReference);
    }),

  listCapitalCalls: protectedProcedure
    .input(z.object({ fundId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      return listCapitalCallsByFund(input.fundId);
    }),

  getCapitalCallResponses: protectedProcedure
    .input(z.object({ capitalCallId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getCapitalCallResponses(input.capitalCallId);
    }),

  // ── Distributions ──────────────────────────────────────────────────────────

  createDistribution: protectedProcedure
    .input(z.object({
      fundId: z.number().int(),
      distributionType: z.enum(["interest", "principal_return", "capital_gain", "return_of_capital", "special"]),
      periodStart: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v),
      periodEnd: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v),
      totalAmount: z.union([z.string().regex(/^\d+(\.\d{1,2})?$/), z.number()]).transform((v) => String(v)),
      declaredDate: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      const distOrId = await createDistribution({ ...input, declaredDate: input.declaredDate ?? new Date(), createdBy: ctx.user.id });
      const dist = typeof distOrId === "number" ? await getDistributionById(distOrId) : distOrId;
      return dist!;
    }),

  calculateDistribution: protectedProcedure
    .input(z.object({ distributionId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const dist = await getDistributionById(input.distributionId);
      if (!dist) throw new TRPCError({ code: "NOT_FOUND", message: "Distribution not found" });
      if (dist.status !== "draft") throw new TRPCError({ code: "BAD_REQUEST", message: "Only draft distributions can be calculated" });

      const fund = await getFundById(dist.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });

      const subscriptions = await listSubscriptionsByFund(dist.fundId);
      const activeSubscriptions = subscriptions.filter((s) => s.status === "active");

      // Get investor withholding rates
      const allInvestors = await listInvestors(ctx.user.tenantId!);
      const investorMap = new Map(allInvestors.map((inv) => [inv.id, inv]));

      const totalAmount = parseFloat(dist.totalAmount);
      const navPerUnit = parseFloat(fund.navPerUnit);

      const allocationInputs = activeSubscriptions.map((sub) => {
        const investor = investorMap.get(sub.investorId);
        return {
          investorId: sub.investorId,
          subscriptionId: sub.id,
          ownershipPct: parseFloat(sub.ownershipPct),
          grossAmount: totalAmount * parseFloat(sub.ownershipPct),
          withholdingRate: parseFloat(investor?.withholdingRate ?? "0"),
          dripEnabled: sub.dripEnabled ?? false,
          navPerUnit,
        };
      });

      const allocations = calculateDistributionAllocations(totalAmount, navPerUnit, allocationInputs);
      const totalDripAmount = allocations.reduce((sum, a) => sum + parseFloat(a.dripAmount), 0);
      const totalCashAmount = allocations.reduce((sum, a) => sum + parseFloat(a.cashAmount), 0);

      await createDistributionAllocations(input.distributionId, allocations);
      await updateDistribution(input.distributionId, {
        status: "calculated",
        totalDripAmount: totalDripAmount.toFixed(2),
        totalCashAmount: totalCashAmount.toFixed(2),
      });

      return { allocationCount: allocations.length, totalDripAmount, totalCashAmount };
    }),

  approveDistribution: protectedProcedure
    .input(z.object({
      distributionId: z.number().int(),
      paymentDate: z.date(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const dist = await getDistributionById(input.distributionId);
      if (!dist) throw new TRPCError({ code: "NOT_FOUND", message: "Distribution not found" });
      if (dist.status !== "calculated") throw new TRPCError({ code: "BAD_REQUEST", message: "Distribution must be calculated before approval" });
      await updateDistribution(input.distributionId, {
        status: "approved",
        approvedBy: ctx.user.id,
        approvedAt: new Date(),
        paymentDate: input.paymentDate,
      });
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        action: "APPROVE",
        entityType: "distribution",
        entityId: String(input.distributionId),
        after: { status: "approved", paymentDate: input.paymentDate } as Record<string, unknown>,
        ipAddress: ctx.req.headers["x-forwarded-for"] as string,
      });
      // Fire-and-forget push notification to all subscribed investors in this fund
      const distSubs = await listSubscriptionsByFund(dist.fundId);
      const distInvestorIds = distSubs.filter(s => s.status === "active").map(s => s.investorId);
      const distFund = await getFundById(dist.fundId, ctx.user.tenantId!);
      sendPushToInvestors({
        tenantId: ctx.user.tenantId!,
        investorIds: distInvestorIds,
        eventType: "distribution",
        payload: {
          title: "Distribution Approved",
          body: `A distribution of $${parseFloat(dist.totalAmount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} has been approved for ${distFund?.name ?? "your fund"}. Payment date: ${new Date(input.paymentDate).toLocaleDateString()}.`,
          url: "/investor/dashboard?tab=distributions",
          tag: `distribution-${input.distributionId}`,
        },
      }).catch(() => {});
      return { success: true };
    }),

  markAllocationPaid: protectedProcedure
    .input(z.object({
      allocationId: z.number().int(),
      paymentReference: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      await markAllocationPaid(input.allocationId, input.paymentReference);
      return { success: true };
    }),

  listDistributions: protectedProcedure
    .input(z.object({ fundId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return listDistributions({ fundId: input.fundId });
    }),

  getDistributionAllocations: protectedProcedure
    .input(z.object({ distributionId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getDistributionAllocations(input.distributionId);
    }),

  // ── NAV ───────────────────────────────────────────────────────────────────

  calculateNav: protectedProcedure
    .input(z.object({
      fundId: z.number().int(),
      navDate: z.union([z.date(), z.string()]).transform((v) => typeof v === "string" ? new Date(v) : v).optional(),
      totalAssets: z.union([z.string(), z.number()]).transform((v) => Number(v)).optional(),
      totalLiabilities: z.union([z.string(), z.number()]).transform((v) => Number(v)).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      // Always call calculateAndSaveNav (handles both inline calculation and DB persistence)
      const result = await calculateAndSaveNav(input.fundId, ctx.user.id, input.notes);
      // If result is the DB record, return it; otherwise compute inline
      if (result && typeof result === "object" && "navPerUnit" in result) {
        // Fire-and-forget push to investors who opted into NAV updates
        const navSubs = await listSubscriptionsByFund(input.fundId);
        const navInvestorIds = navSubs.filter(s => s.status === "active").map(s => s.investorId);
        const navFund = await getFundById(input.fundId, ctx.user.tenantId!);
        const navVal = (result as { navPerUnit: string | number }).navPerUnit;
        sendPushToInvestors({
          tenantId: ctx.user.tenantId!,
          investorIds: navInvestorIds,
          eventType: "nav_update",
          payload: {
            title: "NAV Updated",
            body: `The NAV for ${navFund?.name ?? "your fund"} has been updated to $${parseFloat(String(navVal)).toFixed(4)} per unit.`,
            url: "/investor/dashboard?tab=positions",
            tag: `nav-${input.fundId}`,
          },
        }).catch(() => {});
        return result;
      }
      // Fallback: compute inline if totalAssets/totalLiabilities provided
      if (input.totalAssets !== undefined && input.totalLiabilities !== undefined) {
        const netAssets = input.totalAssets - input.totalLiabilities;
        const totalUnits = parseFloat(fund.totalUnits ?? "0");
        const navPerUnit = totalUnits > 0 ? netAssets / totalUnits : 1.0;
        return {
          id: 0,
          fundId: input.fundId,
          navDate: input.navDate ?? new Date(),
          totalAssets: input.totalAssets.toFixed(2),
          totalLiabilities: input.totalLiabilities.toFixed(2),
          netAssets: netAssets.toFixed(2),
          totalUnitsOutstanding: totalUnits.toFixed(6),
          navPerUnit: navPerUnit.toFixed(6),
          createdAt: new Date(),
        };
      }
      return result;
    }),

  getNavHistory: protectedProcedure
    .input(z.object({ fundId: z.number().int(), limit: z.number().int().min(1).max(60).default(12) }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const fund = await getFundById(input.fundId, ctx.user.tenantId!);
      if (!fund) throw new TRPCError({ code: "NOT_FOUND", message: "Fund not found" });
      return getNavHistory(input.fundId, input.limit);
    }),

   // ── Stats ─────────────────────────────────────────────────────────────────
  getStats: protectedProcedure
    .query(async ({ ctx }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getFundStats(ctx.user.tenantId!);
    }),

  // ── Investor Portal ───────────────────────────────────────────────────────
  getInvestorPortal: protectedProcedure
    .input(z.object({ investorId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const investor = await getInvestorById(input.investorId, ctx.user.tenantId!);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND", message: "Investor not found" });
      const portalData = await getInvestorPortalData(input.investorId, ctx.user.tenantId!);
      if (!portalData) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to load portal data" });
      return portalData;
    }),

  // ── Latest Capital Call Progress (for fund list) ──────────────────────────
  getLatestCallProgress: protectedProcedure
    .query(async ({ ctx }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getLatestCapitalCallProgressByTenant(ctx.user.tenantId!);
    }),

  // ── Upcoming Capital Calls (due within N days) ───────────────────────────
  getUpcomingCapitalCalls: protectedProcedure
    .input(z.object({ daysAhead: z.number().int().min(1).max(90).default(14) }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      return getUpcomingCapitalCalls(ctx.user.tenantId!, input.daysAhead);
    }),
  // ── Capital Call Notice PDF ────────────────────────────────────────────────
  generateCapitalCallNoticePdf: protectedProcedure
    .input(z.object({
      capitalCallResponseId: z.number().int(),
      investorId: z.number().int(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const investor = await getInvestorById(input.investorId, ctx.user.tenantId!);
      if (!investor) throw new TRPCError({ code: "NOT_FOUND", message: "Investor not found" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { capitalCallResponses: ccr, capitalCalls: cc, funds: fundsTable } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const rows = await db
        .select()
        .from(ccr)
        .leftJoin(cc, eq(ccr.capitalCallId, cc.id))
        .leftJoin(fundsTable, eq(cc.fundId, fundsTable.id))
        .where(eq(ccr.id, input.capitalCallResponseId))
        .limit(1);
      const row = rows[0];
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call response not found" });
      const capitalCall = row.capital_calls;
      const fund = row.funds;
      const response = row.capital_call_responses;
      if (!capitalCall || !fund) throw new TRPCError({ code: "NOT_FOUND", message: "Capital call or fund not found" });
      const pdfBuffer = await generateCapitalCallNoticePdf({
        callNumber: capitalCall.callNumber,
        fundName: fund.name,
        investorName: investor.name,
        investorEmail: investor.email,
        investorAddress: investor.address,
        callDate: capitalCall.callDate ?? capitalCall.createdAt,
        dueDate: capitalCall.dueDate,
        totalCallAmount: capitalCall.totalAmount,
        investorAmountDue: response.amountDue,
        investorAmountPaid: response.amountPaid,
        description: capitalCall.description,
        tenantName: "LendAutomate",
      });
      return {
        pdfBase64: pdfBuffer.toString("base64"),
        filename: `capital-call-${capitalCall.callNumber}-${investor.name.replace(/\s+/g, "-")}.pdf`,
      };
    }),

  // ── Pending Capital Calls Summary (dashboard widget) ──────────────────────
  getPendingCapitalCallsSummary: protectedProcedure
    .query(async ({ ctx }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const { capitalCalls: cc, funds: fundsTable } = await import("../../drizzle/schema");
      const { eq, and, sql, inArray } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db
        .select({
          id: cc.id,
          fundId: cc.fundId,
          fundName: fundsTable.name,
          totalAmount: cc.totalAmount,
          amountPaid: cc.amountPaid,
          status: cc.status,
          dueDate: cc.dueDate,
          callNumber: cc.callNumber,
        })
        .from(cc)
        .leftJoin(fundsTable, eq(cc.fundId, fundsTable.id))
        .where(
          and(
            eq(cc.tenantId, Number(ctx.user.tenantId!)),
            sql`${cc.status} IN ('issued', 'partially_funded')`,
          )
        )
        .orderBy(cc.dueDate);
      const totalOutstanding = rows.reduce((sum, r) => {
        const total = parseFloat(r.totalAmount ?? "0");
        const paid = parseFloat(r.amountPaid ?? "0");
        return sum + Math.max(0, total - paid);
      }, 0);
      const fundBreakdown = Object.values(
        rows.reduce<Record<number, { fundId: number; fundName: string; outstanding: number; callCount: number }>>((acc, r) => {
          const fid = r.fundId ?? 0;
          if (!acc[fid]) acc[fid] = { fundId: fid, fundName: r.fundName ?? "Unknown Fund", outstanding: 0, callCount: 0 };
          acc[fid].outstanding += Math.max(0, parseFloat(r.totalAmount ?? "0") - parseFloat(r.amountPaid ?? "0"));
          acc[fid].callCount += 1;
          return acc;
        }, {})
      );
      return { totalOutstanding, callCount: rows.length, fundBreakdown };
    }),
});
