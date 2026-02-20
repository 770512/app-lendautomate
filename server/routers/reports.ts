import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  loans, loanSchedule, paymentTransactions, deals, funds,
  investorSubscriptions, capitalCalls,
} from "../../drizzle/schema";
import { eq, and, gte, lte, lt, sql, isNull } from "drizzle-orm";

export const reportsRouter = router({

  // ── Loan Portfolio ────────────────────────────────────────────────────────
  loanPortfolio: protectedProcedure
    .input(z.object({
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const now = new Date();
      const from = input.fromDate ? new Date(input.fromDate) : new Date(now.getFullYear(), 0, 1);
      const to = input.toDate ? new Date(input.toDate) : now;

      const statusBreakdown = await db
        .select({
          status: loans.status,
          count: sql<string>`count(*)`,
          totalPrincipal: sql<string>`coalesce(sum(${loans.currentPrincipal}), 0)`,
        })
        .from(loans)
        .where(eq(loans.tenantId, tenantId))
        .groupBy(loans.status);

      const monthlyOriginations = await db
        .select({
          month: sql<string>`date_format(${loans.fundedDate}, '%Y-%m')`,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(${loans.originalPrincipal}), 0)`,
        })
        .from(loans)
        .where(and(
          eq(loans.tenantId, tenantId),
          gte(loans.fundedDate, from),
          lte(loans.fundedDate, to),
        ))
        .groupBy(sql`date_format(${loans.fundedDate}, '%Y-%m')`)
        .orderBy(sql`date_format(${loans.fundedDate}, '%Y-%m')`);

      const productBreakdown = await db
        .select({
          productType: loans.productType,
          count: sql<string>`count(*)`,
          totalPrincipal: sql<string>`coalesce(sum(${loans.currentPrincipal}), 0)`,
        })
        .from(loans)
        .where(eq(loans.tenantId, tenantId))
        .groupBy(loans.productType);

      const monthlyCollections = await db
        .select({
          month: sql<string>`date_format(${paymentTransactions.effectiveDate}, '%Y-%m')`,
          totalCollected: sql<string>`coalesce(sum(${paymentTransactions.amount}), 0)`,
          count: sql<string>`count(*)`,
        })
        .from(paymentTransactions)
        .where(and(
          eq(paymentTransactions.tenantId, tenantId),
          gte(paymentTransactions.effectiveDate, from),
          lte(paymentTransactions.effectiveDate, to),
          eq(paymentTransactions.status, "posted"),
        ))
        .groupBy(sql`date_format(${paymentTransactions.effectiveDate}, '%Y-%m')`)
        .orderBy(sql`date_format(${paymentTransactions.effectiveDate}, '%Y-%m')`);

      const delinquencyBuckets = await db
        .select({
          bucket: sql<string>`
            case
              when datediff(now(), ${loanSchedule.dueDate}) between 1 and 30 then '1-30'
              when datediff(now(), ${loanSchedule.dueDate}) between 31 and 60 then '31-60'
              when datediff(now(), ${loanSchedule.dueDate}) between 61 and 90 then '61-90'
              else '90+'
            end`,
          count: sql<string>`count(distinct ${loanSchedule.loanId})`,
          totalOutstanding: sql<string>`coalesce(sum(${loanSchedule.principalDue} + ${loanSchedule.interestDue}), 0)`,
        })
        .from(loanSchedule)
        .where(and(
          eq(loanSchedule.tenantId, tenantId),
          sql`${loanSchedule.status} = 'overdue'`,
          lt(loanSchedule.dueDate, now),
        ))
        .groupBy(sql`
          case
            when datediff(now(), ${loanSchedule.dueDate}) between 1 and 30 then '1-30'
            when datediff(now(), ${loanSchedule.dueDate}) between 31 and 60 then '31-60'
            when datediff(now(), ${loanSchedule.dueDate}) between 61 and 90 then '61-90'
            else '90+'
          end`) as Array<{ bucket: string; count: string; totalOutstanding: string }>;

      return {
        statusBreakdown: statusBreakdown.map((r: { status: string; count: string; totalPrincipal: string }) => ({
          status: r.status, count: Number(r.count), totalPrincipal: Number(r.totalPrincipal),
        })),
        monthlyOriginations: monthlyOriginations.map((r: { month: string; count: string; totalAmount: string }) => ({
          month: r.month, count: Number(r.count), totalAmount: Number(r.totalAmount),
        })),
        productBreakdown: productBreakdown.map((r: { productType: string; count: string; totalPrincipal: string }) => ({
          productType: r.productType, count: Number(r.count), totalPrincipal: Number(r.totalPrincipal),
        })),
        monthlyCollections: monthlyCollections.map((r: { month: string; totalCollected: string; count: string }) => ({
          month: r.month, totalCollected: Number(r.totalCollected), count: Number(r.count),
        })),
        delinquencyBuckets: delinquencyBuckets.map((r: { bucket: string; count: string; totalOutstanding: string }) => ({
          bucket: r.bucket, count: Number(r.count), totalOutstanding: Number(r.totalOutstanding),
        })),
      };
    }),

  // ── Fund Performance ─────────────────────────────────────────────────────
  fundPerformance: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      const fundList = await db
        .select({
          id: funds.id,
          name: funds.name,
          targetSize: funds.targetSize,
          totalNav: funds.totalNav,
          navPerUnit: funds.navPerUnit,
          status: funds.status,
          committedCapital: funds.committedCapital,
          calledCapital: funds.calledCapital,
          investorCount: sql<string>`count(distinct ${investorSubscriptions.investorId})`,
          totalCommitted: sql<string>`coalesce(sum(${investorSubscriptions.committedAmount}), 0)`,
          totalFunded: sql<string>`coalesce(sum(${investorSubscriptions.fundedAmount}), 0)`,
        })
        .from(funds)
        .leftJoin(investorSubscriptions, and(
          eq(investorSubscriptions.fundId, funds.id),
          eq(investorSubscriptions.status, "active"),
        ))
        .where(eq(funds.tenantId, tenantId))
        .groupBy(
          funds.id, funds.name, funds.targetSize, funds.totalNav,
          funds.navPerUnit, funds.status, funds.committedCapital, funds.calledCapital,
        );

      const callStats = await db
        .select({
          fundId: capitalCalls.fundId,
          totalAmount: sql<string>`coalesce(sum(${capitalCalls.totalAmount}), 0)`,
          totalPaid: sql<string>`coalesce(sum(${capitalCalls.amountPaid}), 0)`,
          callCount: sql<string>`count(*)`,
        })
        .from(capitalCalls)
        .where(eq(capitalCalls.tenantId, tenantId))
        .groupBy(capitalCalls.fundId) as Array<{ fundId: number; totalAmount: string; totalPaid: string; callCount: string }>;

      const callMap = new Map(callStats.map((r: { fundId: number; totalAmount: string; totalPaid: string; callCount: string }) => [r.fundId, r]));

      return fundList.map((f: any) => {
        const calls = callMap.get(f.id);
        const totalCalled = Number(calls?.totalAmount ?? 0);
        const totalCollected = Number(calls?.totalPaid ?? 0);
        return {
          id: f.id,
          name: f.name,
          status: f.status,
          targetSize: Number(f.targetSize ?? 0),
          totalNav: Number(f.totalNav ?? 0),
          navPerUnit: Number(f.navPerUnit ?? 1),
          investorCount: Number(f.investorCount),
          totalCommitted: Number(f.totalCommitted),
          totalFunded: Number(f.totalFunded),
          committedCapital: Number(f.committedCapital ?? 0),
          calledCapital: Number(f.calledCapital ?? 0),
          capitalCallCount: Number(calls?.callCount ?? 0),
          totalCapitalCalled: totalCalled,
          totalCapitalCollected: totalCollected,
          collectionRate: totalCalled > 0 ? Math.round((totalCollected / totalCalled) * 100) : 0,
        };
      });
    }),

  // ── Pipeline Funnel ──────────────────────────────────────────────────────
  pipelineFunnel: protectedProcedure
    .input(z.object({
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const now = new Date();
      const from = input.fromDate ? new Date(input.fromDate) : new Date(now.getFullYear(), 0, 1);
      const to = input.toDate ? new Date(input.toDate) : now;

      const stageCounts = await db
        .select({
          stage: deals.stage,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
        })
        .from(deals)
        .where(and(
          eq(deals.tenantId, tenantId),
          gte(deals.createdAt, from),
          lte(deals.createdAt, to),
        ))
        .groupBy(deals.stage);

      const productDist = await db
        .select({
          productType: deals.productType,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
        })
        .from(deals)
        .where(and(
          eq(deals.tenantId, tenantId),
          gte(deals.createdAt, from),
          lte(deals.createdAt, to),
        ))
        .groupBy(deals.productType);

      const monthlyDeals = await db
        .select({
          month: sql<string>`date_format(${deals.createdAt}, '%Y-%m')`,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
        })
        .from(deals)
        .where(and(
          eq(deals.tenantId, tenantId),
          gte(deals.createdAt, from),
          lte(deals.createdAt, to),
        ))
        .groupBy(sql`date_format(${deals.createdAt}, '%Y-%m')`)
        .orderBy(sql`date_format(${deals.createdAt}, '%Y-%m')`);

      const STAGE_ORDER = [
        "application", "processing", "underwriting", "approved",
        "conditional_approval", "clear_to_close", "closing", "funded",
        "withdrawn", "declined",
      ] as const;
      const stageMap = new Map(stageCounts.map(r => [r.stage, r]));

      return {
        funnel: STAGE_ORDER.map(stage => {
          const r = stageMap.get(stage);
          return { stage, count: Number(r?.count ?? 0), totalAmount: Number(r?.totalAmount ?? 0) };
        }),
        productDist: productDist.map((r: { productType: string; count: string; totalAmount: string }) => ({
          productType: r.productType, count: Number(r.count), totalAmount: Number(r.totalAmount),
        })),
        monthlyDeals: monthlyDeals.map((r: { month: string; count: string; totalAmount: string }) => ({
          month: r.month, count: Number(r.count), totalAmount: Number(r.totalAmount),
        })),
      };
    }),
});
