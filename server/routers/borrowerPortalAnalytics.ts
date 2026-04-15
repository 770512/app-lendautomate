/**
 * Borrower Portal Analytics Router — Batch 28
 * Provides lender-side visibility into borrower portal engagement:
 * - Login frequency per borrower
 * - Support ticket volume trends
 * - Document submission rates
 * - Activity feed heatmap (events per day)
 */
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getDb } from "../db";
import {
  borrowerAccessLog, borrowerSupportRequests, borrowerSubmittedDocs,
  borrowerActivityLog, loans, borrowerReengagementLog,
} from "../../drizzle/schema";
import { eq, and, desc, asc, sql, gte, count } from "drizzle-orm";

const RANGE_DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user?.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
  }
  return next({ ctx });
});

export const borrowerPortalAnalyticsRouter = router({

  // ── loginFrequency: logins per borrower over the last N days ────────────────
  getLoginTrend: adminProcedure
    .input(z.object({
      range: z.enum(["7d", "30d", "90d"]).default("30d"),
    }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const db = await getDb();
      if (!db) return [];
      const since = Date.now() - input.days * 86_400_000;
      const rows = await db
        .select({
          loanId:       borrowerAccessLog.loanId,
          borrowerEmail: borrowerAccessLog.borrowerEmail,
          loginCount:   sql<number>`COUNT(*)`.as("loginCount"),
          lastLoginAt:  sql<number>`MAX(${borrowerAccessLog.createdAt})`.as("lastLoginAt"),
        })
        .from(borrowerAccessLog)
        .where(and(
          eq(borrowerAccessLog.tenantId, input.tenantId),
          gte(borrowerAccessLog.createdAt, since),
        ))
        .groupBy(borrowerAccessLog.loanId, borrowerAccessLog.borrowerEmail)
        .orderBy(sql`loginCount DESC`)
        .limit(200);

      // Enrich with loan number
      const loanIds = [...new Set(rows.map(r => r.loanId))];
      let loanMap: Record<number, string> = {};
      if (loanIds.length > 0) {
        const loanRows = await db
          .select({ id: loans.id, loanNumber: loans.loanNumber })
          .from(loans)
          .where(sql`${loans.id} IN (${sql.join(loanIds.map(id => sql`${id}`), sql`, `)})`);
        loanMap = Object.fromEntries(loanRows.map(l => [l.id, l.loanNumber]));
      }
      return rows.map(r => ({
        loanId:        r.loanId,
        loanNumber:    loanMap[r.loanId] ?? `#${r.loanId}`,
        borrowerEmail: r.borrowerEmail,
        loginCount:    Number(r.loginCount),
        lastLoginAt:   Number(r.lastLoginAt),
      }));
    }),

  // ── ticketTrends: support ticket counts grouped by week ─────────────────────
  getTicketTrend: adminProcedure
    .input(z.object({
      range: z.enum(["7d", "30d", "90d"]).default("30d"),
    }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const db = await getDb();
      if (!db) return [];
      const since = Date.now() - input.days * 86_400_000;
      // Group by ISO week (Monday-based) using MySQL YEARWEEK
      const rows = await db
        .select({
          week:        sql<string>`DATE_FORMAT(FROM_UNIXTIME(${borrowerSupportRequests.createdAt} / 1000), '%Y-%u')`.as("week"),
          total:       sql<number>`COUNT(*)`.as("total"),
          open:        sql<number>`SUM(CASE WHEN ${borrowerSupportRequests.status} = 'open' THEN 1 ELSE 0 END)`.as("open"),
          resolved:    sql<number>`SUM(CASE WHEN ${borrowerSupportRequests.status} IN ('resolved','closed') THEN 1 ELSE 0 END)`.as("resolved"),
        })
        .from(borrowerSupportRequests)
        .where(and(
          eq(borrowerSupportRequests.tenantId, input.tenantId),
          gte(borrowerSupportRequests.createdAt, since),
        ))
        .groupBy(sql`week`)
        .orderBy(sql`week ASC`)
        .limit(54);
      return rows.map(r => ({
        week:     r.week,
        total:    Number(r.total),
        open:     Number(r.open),
        resolved: Number(r.resolved),
      }));
    }),

  // ── docSubmissionRates: submitted docs per loan with acceptance rate ─────────
  getDocSubmissionRate: adminProcedure
    .input(z.object({
      range: z.enum(["7d", "30d", "90d"]).default("30d"),
    }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const db = await getDb();
      if (!db) return [];
      const since = Date.now() - input.days * 86_400_000;
      const rows = await db
        .select({
          loanId:   borrowerSubmittedDocs.loanId,
          total:    sql<number>`COUNT(*)`.as("total"),
          accepted: sql<number>`SUM(CASE WHEN ${borrowerSubmittedDocs.status} = 'accepted' THEN 1 ELSE 0 END)`.as("accepted"),
          pending:  sql<number>`SUM(CASE WHEN ${borrowerSubmittedDocs.status} = 'pending' THEN 1 ELSE 0 END)`.as("pending"),
          rejected: sql<number>`SUM(CASE WHEN ${borrowerSubmittedDocs.status} = 'rejected' THEN 1 ELSE 0 END)`.as("rejected"),
        })
        .from(borrowerSubmittedDocs)
        .where(and(
          eq(borrowerSubmittedDocs.tenantId, input.tenantId),
          gte(borrowerSubmittedDocs.uploadedAt, since),
        ))
        .groupBy(borrowerSubmittedDocs.loanId)
        .orderBy(sql`total DESC`)
        .limit(200);

      const loanIds = [...new Set(rows.map(r => r.loanId))];
      let loanMap: Record<number, { loanNumber: string; borrowerEmail: string | null }> = {};
      if (loanIds.length > 0) {
        const loanRows = await db
          .select({ id: loans.id, loanNumber: loans.loanNumber, borrowerEmail: loans.borrowerEmail })
          .from(loans)
          .where(sql`${loans.id} IN (${sql.join(loanIds.map(id => sql`${id}`), sql`, `)})`);
        loanMap = Object.fromEntries(loanRows.map(l => [l.id, { loanNumber: l.loanNumber, borrowerEmail: l.borrowerEmail ?? null }]));
      }
      return rows.map(r => ({
        loanId:        r.loanId,
        loanNumber:    loanMap[r.loanId]?.loanNumber ?? `#${r.loanId}`,
        borrowerEmail: loanMap[r.loanId]?.borrowerEmail ?? null,
        total:         Number(r.total),
        accepted:      Number(r.accepted),
        pending:       Number(r.pending),
        rejected:      Number(r.rejected),
        acceptanceRate: r.total > 0 ? Math.round((Number(r.accepted) / Number(r.total)) * 100) : 0,
      }));
    }),

  // ── activityHeatmap: events per calendar day for the last N days ─────────────
  getActivityHeatmap: adminProcedure
    .input(z.object({
      range: z.enum(["7d", "30d", "90d"]).default("30d"),
    }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const db = await getDb();
      if (!db) return [];
      const since = Date.now() - input.days * 86_400_000;
      const rows = await db
        .select({
          day:   sql<string>`DATE(FROM_UNIXTIME(${borrowerActivityLog.createdAt} / 1000))`.as("day"),
          count: sql<number>`COUNT(*)`.as("count"),
        })
        .from(borrowerActivityLog)
        .where(and(
          eq(borrowerActivityLog.tenantId, input.tenantId),
          gte(borrowerActivityLog.createdAt, since),
        ))
        .groupBy(sql`day`)
        .orderBy(sql`day ASC`)
        .limit(400);
      return rows.map(r => ({ day: r.day, count: Number(r.count) }));
    }),

  // ── summary: aggregate KPIs for the analytics dashboard header ──────────────
  getSummary: adminProcedure
    .input(z.object({
      range: z.enum(["7d", "30d", "90d"]).default("30d"),
    }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const db = await getDb();
      if (!db) return { totalLogins: 0, uniqueBorrowers: 0, openTickets: 0, docsSubmitted: 0, activeLoans: 0, darkBorrowers: 0, totalActiveBorrowers: 0, totalDocsSubmitted: 0 };
      const since = Date.now() - days * 86_400_000;

      const [loginStats] = await db
        .select({
          totalLogins:     sql<number>`COUNT(*)`.as("totalLogins"),
          uniqueBorrowers: sql<number>`COUNT(DISTINCT ${borrowerAccessLog.borrowerEmail})`.as("uniqueBorrowers"),
        })
        .from(borrowerAccessLog)
        .where(and(eq(borrowerAccessLog.tenantId, input.tenantId), gte(borrowerAccessLog.createdAt, since)));

      const [ticketStats] = await db
        .select({ openTickets: sql<number>`COUNT(*)`.as("openTickets") })
        .from(borrowerSupportRequests)
        .where(and(
          eq(borrowerSupportRequests.tenantId, input.tenantId),
          sql`${borrowerSupportRequests.status} IN ('open','in_progress')`,
        ));

      const [docStats] = await db
        .select({ docsSubmitted: sql<number>`COUNT(*)`.as("docsSubmitted") })
        .from(borrowerSubmittedDocs)
        .where(and(eq(borrowerSubmittedDocs.tenantId, input.tenantId), gte(borrowerSubmittedDocs.uploadedAt, since)));

      const [loanStats] = await db
        .select({ activeLoans: sql<number>`COUNT(*)`.as("activeLoans") })
        .from(loans)
        .where(and(eq(loans.tenantId, input.tenantId), sql`${loans.status} = 'active'`));

      return {
        totalLogins:           Number(loginStats?.totalLogins ?? 0),
        uniqueBorrowers:       Number(loginStats?.uniqueBorrowers ?? 0),
        openTickets:           Number(ticketStats?.openTickets ?? 0),
        docsSubmitted:         Number(docStats?.docsSubmitted ?? 0),
        totalDocsSubmitted:    Number(docStats?.docsSubmitted ?? 0),
        activeLoans:           Number(loanStats?.activeLoans ?? 0),
        totalActiveBorrowers:  Number(loginStats?.uniqueBorrowers ?? 0),
        darkBorrowers:         0,
        tenantId,
      };
    }),
  // ── getDarkBorrowers: borrowers with no login in the last N days ─────────────
  getDarkBorrowers: adminProcedure
    .input(z.object({
      range: z.enum(["7d", "30d", "90d"]).default("30d"),
    }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const db = await getDb();
      if (!db) return [];
      const since = Date.now() - days * 86_400_000;
      const activeLoans = await db
        .select({ id: loans.id, loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName, borrowerEmail: loans.borrowerEmail })
        .from(loans)
        .where(and(eq(loans.tenantId, tenantId), sql`${loans.status} = 'active'`))
        .limit(200);
      if (activeLoans.length === 0) return [];
      const lastLogins = await db
        .select({ loanId: borrowerAccessLog.loanId, lastLogin: sql<number>`MAX(${borrowerAccessLog.createdAt})`.as("lastLogin") })
        .from(borrowerAccessLog)
        .where(eq(borrowerAccessLog.tenantId, tenantId))
        .groupBy(borrowerAccessLog.loanId);
      const lastLoginMap = new Map(lastLogins.map(r => [r.loanId, Number(r.lastLogin)]));
      const now = Date.now();
      return activeLoans
        .map(loan => {
          const lastLogin = lastLoginMap.get(loan.id) ?? null;
          const daysInactive = lastLogin ? Math.floor((now - lastLogin) / 86_400_000) : null;
          return { loanId: loan.id, loanNumber: loan.loanNumber, borrowerName: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(), borrowerEmail: loan.borrowerEmail, lastLogin, daysInactive };
        })
        .filter(r => r.lastLogin == null || r.lastLogin < since)
        .sort((a, b) => (a.lastLogin ?? 0) - (b.lastLogin ?? 0))
        .slice(0, 100);
    }),
  // ─── Batch 30: Re-engagement history with login-after join ──────────────────
  getReEngagementHistory: adminProcedure
    .input(z.object({ range: z.enum(["7d", "30d", "90d"]).default("30d") }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId!;
      const days = RANGE_DAYS[input.range] ?? 30;
      const since = Date.now() - days * 86_400_000;
      // Fetch all re-engagement emails sent in the window
      const rows = await db
        .select({
          id:             borrowerReengagementLog.id,
          loanId:         borrowerReengagementLog.loanId,
          borrowerEmail:  borrowerReengagementLog.borrowerEmail,
          sentAt:         borrowerReengagementLog.sentAt,
          emailDelivered: borrowerReengagementLog.emailDelivered,
          sentByUserId:   borrowerReengagementLog.sentByUserId,
          loanNumber:     loans.loanNumber,
          borrowerName:   sql<string>`CONCAT(COALESCE(${loans.borrowerFirstName},''), ' ', COALESCE(${loans.borrowerLastName},'')))`.as("borrowerName"),
        })
        .from(borrowerReengagementLog)
        .leftJoin(loans, eq(loans.id, borrowerReengagementLog.loanId))
        .where(and(
          eq(borrowerReengagementLog.tenantId, tenantId),
          gte(borrowerReengagementLog.sentAt, since),
        ))
        .orderBy(desc(borrowerReengagementLog.sentAt))
        .limit(200);
      if (rows.length === 0) return [];
      // For each row, check if the borrower logged in AFTER the email was sent
      const loanIds = [...new Set(rows.map(r => r.loanId))];
      const loginAfter = await db
        .select({
          loanId:       borrowerAccessLog.loanId,
          firstLoginAt: sql<number>`MIN(${borrowerAccessLog.loggedInAt})`.as("firstLoginAt"),
        })
        .from(borrowerAccessLog)
        .where(and(
          eq(borrowerAccessLog.tenantId, tenantId),
          sql`${borrowerAccessLog.loanId} IN (${sql.raw(loanIds.join(","))})`,
        ))
        .groupBy(borrowerAccessLog.loanId);
      const loginMap = new Map(loginAfter.map(r => [r.loanId, Number(r.firstLoginAt)]));
      const mappedRows = rows.map(r => ({
        ...r,
        borrowerName: (r.borrowerName ?? "").trim(),
        loggedInAfter: loginMap.has(r.loanId) && loginMap.get(r.loanId)! > r.sentAt,
        firstLoginAfterSend: loginMap.has(r.loanId) && loginMap.get(r.loanId)! > r.sentAt
          ? loginMap.get(r.loanId)!
          : null,
      }));
      // Compute 7-day conversion rate: % of rows where borrower logged in within 7 days of send
      const sevenDaysMs = 7 * 86_400_000;
      const converted7d = mappedRows.filter(r =>
        r.loggedInAfter &&
        r.firstLoginAfterSend !== null &&
        (r.firstLoginAfterSend - r.sentAt) <= sevenDaysMs
      ).length;
      const conversionRate7d = mappedRows.length > 0
        ? Math.round((converted7d / mappedRows.length) * 100)
        : 0;
      return { rows: mappedRows, conversionRate7d, totalSent: mappedRows.length, converted7d };
    }),

  // ─── Batch 30: Per-borrower login heatmap (90-day daily buckets) ────────────
  getBorrowerLoginHeatmap: adminProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId!;
      const since90 = Date.now() - 90 * 86_400_000;
      const rows = await db
        .select({
          dayBucket: sql<string>`DATE(FROM_UNIXTIME(${borrowerAccessLog.loggedInAt} / 1000))`.as("dayBucket"),
          count:     sql<number>`COUNT(*)`.as("count"),
        })
        .from(borrowerAccessLog)
        .where(and(
          eq(borrowerAccessLog.tenantId, tenantId),
          eq(borrowerAccessLog.loanId, input.loanId),
          gte(borrowerAccessLog.loggedInAt, since90),
        ))
        .groupBy(sql`DATE(FROM_UNIXTIME(${borrowerAccessLog.loggedInAt} / 1000))`)
        .orderBy(asc(sql`DATE(FROM_UNIXTIME(${borrowerAccessLog.loggedInAt} / 1000))`));
      return rows.map(r => ({ date: r.dayBucket, count: Number(r.count) }));
    }),

});
