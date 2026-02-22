import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  loans, loanSchedule, paymentTransactions, deals, funds,
  investorSubscriptions, capitalCalls, users,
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

  // ── Portfolio KPIs (Sprint 15) ────────────────────────────────────────────
  portfolioKpis: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      // Weighted average metrics from active loans joined with deals for LTV
      const loanMetrics = await db
        .select({
          totalLoans: sql<string>`count(*)`,
          activeLoans: sql<string>`sum(case when ${loans.status} = 'active' then 1 else 0 end)`,
          delinquentLoans: sql<string>`sum(case when ${loans.status} in ('delinquent','default') then 1 else 0 end)`,
          totalPrincipal: sql<string>`coalesce(sum(${loans.currentPrincipal}), 0)`,
          activePrincipal: sql<string>`coalesce(sum(case when ${loans.status} = 'active' then ${loans.currentPrincipal} else 0 end), 0)`,
          weightedRate: sql<string>`coalesce(sum(cast(${loans.interestRate} as decimal(10,6)) * cast(${loans.currentPrincipal} as decimal(18,2))), 0)`,
          weightedTerm: sql<string>`coalesce(sum(cast(${loans.termMonths} as decimal(10,2)) * cast(${loans.currentPrincipal} as decimal(18,2))), 0)`,
          totalInterestPaid: sql<string>`coalesce(sum(${loans.totalInterestPaid}), 0)`,
          totalOriginalPrincipal: sql<string>`coalesce(sum(${loans.originalPrincipal}), 0)`,
        })
        .from(loans)
        .where(eq(loans.tenantId, tenantId));

      // Average LTV from deals (deals have LTV field)
      const ltvMetrics = await db
        .select({
          avgLtv: sql<string>`coalesce(avg(cast(${deals.ltv} as decimal(10,4))), 0)`,
          avgLoanAmount: sql<string>`coalesce(avg(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
          fundedCount: sql<string>`sum(case when ${deals.stage} = 'funded' then 1 else 0 end)`,
          totalCount: sql<string>`count(*)`,
        })
        .from(deals)
        .where(eq(deals.tenantId, tenantId));

      const m = loanMetrics[0];
      const l = ltvMetrics[0];
      const totalPrincipal = Number(m?.totalPrincipal ?? 0);
      const activePrincipal = Number(m?.activePrincipal ?? 0);
      const weightedRate = Number(m?.weightedRate ?? 0);
      const weightedTerm = Number(m?.weightedTerm ?? 0);
      const totalInterestPaid = Number(m?.totalInterestPaid ?? 0);
      const totalOriginalPrincipal = Number(m?.totalOriginalPrincipal ?? 0);
      const activeLoans = Number(m?.activeLoans ?? 0);
      const delinquentLoans = Number(m?.delinquentLoans ?? 0);
      const totalLoans = Number(m?.totalLoans ?? 0);
      const fundedCount = Number(l?.fundedCount ?? 0);
      const totalDeals = Number(l?.totalCount ?? 0);

      return {
        totalLoans,
        activeLoans,
        delinquentLoans,
        totalAUM: activePrincipal,
        avgLtv: Number(l?.avgLtv ?? 0),
        avgLoanAmount: Number(l?.avgLoanAmount ?? 0),
        // Weighted average interest rate (annualized %) — interestRate stored as e.g. 9.5000 = 9.5%
        wair: activePrincipal > 0 ? weightedRate / activePrincipal : 0,
        // Weighted average maturity in months
        wam: activePrincipal > 0 ? weightedTerm / activePrincipal : 0,
        // Portfolio yield: total interest paid / avg outstanding principal
        portfolioYield: totalOriginalPrincipal > 0 ? (totalInterestPaid / totalOriginalPrincipal) * 100 : 0,
        // Delinquency rate
        delinquencyRate: totalLoans > 0 ? (delinquentLoans / totalLoans) * 100 : 0,
        // Deal conversion rate (funded / total)
        conversionRate: totalDeals > 0 ? (fundedCount / totalDeals) * 100 : 0,
      };
    }),

  // ── Monthly Origination Trend (last 12 months) ────────────────────────────
  originationTrend: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      const twelveMonthsAgo = new Date();
      twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
      twelveMonthsAgo.setDate(1);
      twelveMonthsAgo.setHours(0, 0, 0, 0);

      const rows = await db
        .select({
          month: sql<string>`date_format(${loans.fundedDate}, '%Y-%m')`,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(${loans.originalPrincipal}), 0)`,
          avgRate: sql<string>`coalesce(avg(cast(${loans.interestRate} as decimal(10,6))), 0)`,
          avgLtv: sql<string>`coalesce(avg(cast(${deals.ltv} as decimal(10,4))), 0)`,
        })
        .from(loans)
        .leftJoin(deals, eq(deals.id, loans.dealId))
        .where(and(
          eq(loans.tenantId, tenantId),
          gte(loans.fundedDate, twelveMonthsAgo),
        ))
        .groupBy(sql`date_format(${loans.fundedDate}, '%Y-%m')`)
        .orderBy(sql`date_format(${loans.fundedDate}, '%Y-%m')`);

      return rows.map((r: any) => ({
        month: r.month,
        count: Number(r.count),
        totalAmount: Number(r.totalAmount),
        avgRate: Number(r.avgRate) * 100,
        avgLtv: Number(r.avgLtv),
      }));
    }),

  // ── Deal Stage Conversion Rates ───────────────────────────────────────────
  conversionRates: protectedProcedure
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
          avgDays: sql<string>`coalesce(avg(datediff(${deals.updatedAt}, ${deals.createdAt})), 0)`,
        })
        .from(deals)
        .where(and(
          eq(deals.tenantId, tenantId),
          gte(deals.createdAt, from),
          lte(deals.createdAt, to),
        ))
        .groupBy(deals.stage);

      const STAGE_ORDER = [
        "application", "processing", "underwriting", "approved",
        "conditional_approval", "clear_to_close", "closing", "funded",
      ];
      const stageMap = new Map(stageCounts.map(r => [r.stage as string, r]));
      const totalDeals = stageCounts.reduce((s, r) => s + Number(r.count), 0);

      return STAGE_ORDER.map(stage => {
        const r = stageMap.get(stage);
        const count = Number(r?.count ?? 0);
        return {
          stage,
          count,
          totalAmount: Number(r?.totalAmount ?? 0),
          avgDaysInStage: Number(r?.avgDays ?? 0),
          conversionPct: totalDeals > 0 ? Math.round((count / totalDeals) * 100) : 0,
        };
      });
    }),

  // ── Property State Distribution ───────────────────────────────────────────
  geographyBreakdown: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      const rows = await db
        .select({
          state: deals.propertyState,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
          avgLtv: sql<string>`coalesce(avg(cast(${deals.ltv} as decimal(10,4))), 0)`,
        })
        .from(deals)
        .where(and(
          eq(deals.tenantId, tenantId),
          sql`${deals.propertyState} is not null`,
        ))
        .groupBy(deals.propertyState)
        .orderBy(sql`count(*) desc`);

      return rows.map((r: any) => ({
        state: r.state || "Unknown",
        count: Number(r.count),
        totalAmount: Number(r.totalAmount),
        avgLtv: Number(r.avgLtv),
      }));
    }),

  // ── Period Comparison ─────────────────────────────────────────────────────
  // Returns KPI snapshots for two arbitrary date windows so the UI can show
  // delta indicators (current vs prior period).
  periodComparison: protectedProcedure
    .input(z.object({
      currentFrom: z.string(),
      currentTo:   z.string(),
      priorFrom:   z.string(),
      priorTo:     z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      async function periodKpis(from: Date, to: Date) {
        // Loans originated (funded) in the window
        const origRows = await db!
          .select({
            count:        sql<string>`count(*)`,
            totalAmount:  sql<string>`coalesce(sum(${loans.originalPrincipal}), 0)`,
            avgRate:      sql<string>`coalesce(avg(cast(${loans.interestRate} as decimal(10,6))), 0)`,
            avgLtv:       sql<string>`coalesce(avg(cast(${deals.ltv} as decimal(10,4))), 0)`,
            avgTermMonths:sql<string>`coalesce(avg(cast(${loans.termMonths} as decimal(10,2))), 0)`,
          })
          .from(loans)
          .leftJoin(deals, eq(deals.id, loans.dealId))
          .where(and(
            eq(loans.tenantId, tenantId),
            gte(loans.fundedDate, from),
            lte(loans.fundedDate, to),
          ));

        // Deals created in window
        const dealRows = await db!
          .select({
            total:   sql<string>`count(*)`,
            funded:  sql<string>`sum(case when ${deals.stage} = 'funded' then 1 else 0 end)`,
            totalAmt:sql<string>`coalesce(sum(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
          })
          .from(deals)
          .where(and(
            eq(deals.tenantId, tenantId),
            gte(deals.createdAt, from),
            lte(deals.createdAt, to),
          ));

        // Payments collected in window
        const pmtRows = await db!
          .select({
            totalCollected: sql<string>`coalesce(sum(${paymentTransactions.amount}), 0)`,
            totalInterest:  sql<string>`coalesce(sum(${paymentTransactions.allocatedInterest}), 0)`,
            totalPrincipal: sql<string>`coalesce(sum(${paymentTransactions.allocatedPrincipal}), 0)`,
          })
          .from(paymentTransactions)
          .where(and(
            eq(paymentTransactions.tenantId, tenantId),
            eq(paymentTransactions.status, 'posted'),
            gte(paymentTransactions.paymentDate, from),
            lte(paymentTransactions.paymentDate, to),
          ));

        const o = origRows[0];
        const d = dealRows[0];
        const p = pmtRows[0];
        const totalDeals = Number(d?.total ?? 0);
        const fundedDeals = Number(d?.funded ?? 0);

        return {
          loansOriginated:   Number(o?.count ?? 0),
          originationVolume: Number(o?.totalAmount ?? 0),
          avgRate:           Number(o?.avgRate ?? 0),
          avgLtv:            Number(o?.avgLtv ?? 0),
          avgTermMonths:     Number(o?.avgTermMonths ?? 0),
          dealsCreated:      totalDeals,
          dealsFunded:       fundedDeals,
          conversionRate:    totalDeals > 0 ? (fundedDeals / totalDeals) * 100 : 0,
          pipelineValue:     Number(d?.totalAmt ?? 0),
          totalCollected:    Number(p?.totalCollected ?? 0),
          totalInterest:     Number(p?.totalInterest ?? 0),
          totalPrincipal:    Number(p?.totalPrincipal ?? 0),
        };
      }

      const [current, prior] = await Promise.all([
        periodKpis(new Date(input.currentFrom), new Date(input.currentTo)),
        periodKpis(new Date(input.priorFrom),   new Date(input.priorTo)),
      ]);

      return { current, prior };
    }),

  // ── Product Mix Trend (monthly, last 12 months) ───────────────────────────
  productMixTrend: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      const twelveMonthsAgo = new Date();
      twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
      twelveMonthsAgo.setDate(1);
      twelveMonthsAgo.setHours(0, 0, 0, 0);

      const rows = await db
        .select({
          month: sql<string>`date_format(${loans.fundedDate}, '%Y-%m')`,
          productType: loans.productType,
          count: sql<string>`count(*)`,
          totalAmount: sql<string>`coalesce(sum(${loans.originalPrincipal}), 0)`,
        })
        .from(loans)
        .where(and(
          eq(loans.tenantId, tenantId),
          gte(loans.fundedDate, twelveMonthsAgo),
        ))
        .groupBy(sql`date_format(${loans.fundedDate}, '%Y-%m')`, loans.productType)
        .orderBy(sql`date_format(${loans.fundedDate}, '%Y-%m')`);

      // Pivot: group by month, collect product types
      const monthMap = new Map<string, Record<string, number>>();
      for (const r of rows as any[]) {
        if (!monthMap.has(r.month)) monthMap.set(r.month, {});
        monthMap.get(r.month)![r.productType] = Number(r.count);
      }

      return Array.from(monthMap.entries()).map(([month, products]) => ({ month, ...products }));
    }),

  // ── Loan Officer Performance ───────────────────────────────────────────────
  // Per-user breakdown of deals assigned as Loan Officer (assignedLO).
  // Supports two date windows for period comparison.
  loanOfficerPerformance: protectedProcedure
    .input(z.object({
      currentFrom: z.string(),
      currentTo:   z.string(),
      priorFrom:   z.string().optional(),
      priorTo:     z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      async function officerStats(from: Date, to: Date) {
        // Deals created in window grouped by assignedLO
        const dealRows = await db!
          .select({
            userId:      deals.assignedLO,
            userName:    users.name,
            userEmail:   users.email,
            totalDeals:  sql<string>`count(distinct ${deals.id})`,
            fundedDeals: sql<string>`sum(case when ${deals.stage} = 'funded' then 1 else 0 end)`,
            totalVolume: sql<string>`coalesce(sum(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
            fundedVolume:sql<string>`coalesce(sum(case when ${deals.stage} = 'funded' then cast(${deals.loanAmount} as decimal(18,2)) else 0 end), 0)`,
            avgLtv:      sql<string>`coalesce(avg(cast(${deals.ltv} as decimal(10,4))), 0)`,
            avgRate:     sql<string>`coalesce(avg(cast(${deals.interestRate} as decimal(10,6))), 0)`,
            avgLoanAmt:  sql<string>`coalesce(avg(cast(${deals.loanAmount} as decimal(18,2))), 0)`,
          })
          .from(deals)
          .leftJoin(users, eq(users.id, deals.assignedLO))
          .where(and(
            eq(deals.tenantId, tenantId),
            gte(deals.createdAt, from),
            lte(deals.createdAt, to),
          ))
          .groupBy(deals.assignedLO, users.name, users.email)
          .orderBy(sql`sum(case when ${deals.stage} = 'funded' then cast(${deals.loanAmount} as decimal(18,2)) else 0 end) desc`);

        return dealRows.map((r: any) => ({
          userId:       r.userId,
          userName:     r.userName ?? "Unassigned",
          userEmail:    r.userEmail ?? "",
          totalDeals:   Number(r.totalDeals),
          fundedDeals:  Number(r.fundedDeals),
          totalVolume:  Number(r.totalVolume),
          fundedVolume: Number(r.fundedVolume),
          avgLtv:       Number(r.avgLtv),
          avgRate:      Number(r.avgRate),
          avgLoanAmt:   Number(r.avgLoanAmt),
          conversionRate: Number(r.totalDeals) > 0
            ? (Number(r.fundedDeals) / Number(r.totalDeals)) * 100
            : 0,
        }));
      }

      const current = await officerStats(
        new Date(input.currentFrom),
        new Date(input.currentTo),
      );

      let prior: typeof current | null = null;
      if (input.priorFrom && input.priorTo) {
        prior = await officerStats(
          new Date(input.priorFrom),
          new Date(input.priorTo),
        );
      }

      return { current, prior };
    }),
});
