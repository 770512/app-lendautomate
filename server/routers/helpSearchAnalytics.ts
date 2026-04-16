import { z } from "zod";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { helpSearchAnalytics } from "../../drizzle/schema";
import { eq, and, gte, desc, sql, count, isNotNull } from "drizzle-orm";
import { sendHelpContentGapDigest } from "../help-content-gap-cron";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function daysAgoDate(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

export const helpSearchAnalyticsRouter = router({
  // ─── Track a search query (called from HelpPanel) ─────────────────────────
  trackSearch: protectedProcedure
    .input(
      z.object({
        query: z.string().min(1).max(512),
        resultCount: z.number().int().min(0),
        source: z.enum(["guide", "global", "pinned"]).default("guide"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.insert(helpSearchAnalytics).values({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        query: input.query.trim().toLowerCase(),
        resultCount: input.resultCount,
        source: input.source,
      });
      return { success: true };
    }),

  // ─── Track a section click (called from HelpPanel) ────────────────────────
  trackSectionClick: protectedProcedure
    .input(
      z.object({
        query: z.string().max(512).optional(),
        clickedRoute: z.string().max(128),
        clickedSection: z.string().max(255),
        source: z.enum(["guide", "global", "pinned"]).default("guide"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.insert(helpSearchAnalytics).values({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        query: (input.query ?? "").trim().toLowerCase(),
        resultCount: 1,
        clickedRoute: input.clickedRoute,
        clickedSection: input.clickedSection,
        source: input.source,
      });
      return { success: true };
    }),

  // ─── Admin: Get analytics dashboard data ─────────────────────────────────
  getDashboard: adminProcedure
    .input(
      z.object({
        days: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const since = daysAgoDate(input.days);
      const tenantId = ctx.user.tenantId!;

      // Top search queries (by frequency)
      const topQueries = await db
        .select({
          query: helpSearchAnalytics.query,
          searchCount: count(helpSearchAnalytics.id),
          avgResults: sql<number>`AVG(${helpSearchAnalytics.resultCount})`,
        })
        .from(helpSearchAnalytics)
        .where(
          and(
            eq(helpSearchAnalytics.tenantId, tenantId),
            gte(helpSearchAnalytics.timestamp, since),
            sql`LENGTH(${helpSearchAnalytics.query}) > 0`
          )
        )
        .groupBy(helpSearchAnalytics.query)
        .orderBy(desc(count(helpSearchAnalytics.id)))
        .limit(20);

      // Zero-result queries
      const zeroResultQueries = await db
        .select({
          query: helpSearchAnalytics.query,
          searchCount: count(helpSearchAnalytics.id),
        })
        .from(helpSearchAnalytics)
        .where(
          and(
            eq(helpSearchAnalytics.tenantId, tenantId),
            gte(helpSearchAnalytics.timestamp, since),
            eq(helpSearchAnalytics.resultCount, 0),
            sql`LENGTH(${helpSearchAnalytics.query}) > 0`
          )
        )
        .groupBy(helpSearchAnalytics.query)
        .orderBy(desc(count(helpSearchAnalytics.id)))
        .limit(20);

      // Most-clicked sections
      const topSections = await db
        .select({
          route: helpSearchAnalytics.clickedRoute,
          section: helpSearchAnalytics.clickedSection,
          clickCount: count(helpSearchAnalytics.id),
        })
        .from(helpSearchAnalytics)
        .where(
          and(
            eq(helpSearchAnalytics.tenantId, tenantId),
            gte(helpSearchAnalytics.timestamp, since),
            isNotNull(helpSearchAnalytics.clickedSection)
          )
        )
        .groupBy(helpSearchAnalytics.clickedRoute, helpSearchAnalytics.clickedSection)
        .orderBy(desc(count(helpSearchAnalytics.id)))
        .limit(20);

      // Summary stats
      const [stats] = await db
        .select({
          totalSearches: count(helpSearchAnalytics.id),
          uniqueQueries: sql<number>`COUNT(DISTINCT ${helpSearchAnalytics.query})`,
          zeroResultCount: sql<number>`SUM(CASE WHEN ${helpSearchAnalytics.resultCount} = 0 THEN 1 ELSE 0 END)`,
          clickThroughCount: sql<number>`SUM(CASE WHEN ${helpSearchAnalytics.clickedSection} IS NOT NULL THEN 1 ELSE 0 END)`,
        })
        .from(helpSearchAnalytics)
        .where(
          and(
            eq(helpSearchAnalytics.tenantId, tenantId),
            gte(helpSearchAnalytics.timestamp, since),
            sql`LENGTH(${helpSearchAnalytics.query}) > 0`
          )
        );

      return {
        topQueries: topQueries.map((q) => ({
          query: q.query,
          count: Number(q.searchCount),
          avgResults: Math.round(Number(q.avgResults) * 10) / 10,
        })),
        zeroResultQueries: zeroResultQueries.map((q) => ({
          query: q.query,
          count: Number(q.searchCount),
        })),
        topSections: topSections.map((s) => ({
          route: s.route ?? "",
          section: s.section ?? "",
          count: Number(s.clickCount),
        })),
        stats: {
          totalSearches: Number(stats?.totalSearches ?? 0),
          uniqueQueries: Number(stats?.uniqueQueries ?? 0),
          zeroResultCount: Number(stats?.zeroResultCount ?? 0),
          clickThroughCount: Number(stats?.clickThroughCount ?? 0),
        },
        days: input.days,
      };
    }),

  // ─── Admin: Manually trigger help content gap digest ─────────────────────
  triggerContentGapDigest: adminProcedure.mutation(async ({ ctx }) => {
    try {
      await sendHelpContentGapDigest();
      return { success: true, message: "Help content gap digest sent successfully" };
    } catch (error) {
      console.error("[triggerContentGapDigest] Error:", error);
      throw new Error("Failed to send help content gap digest: " + (error instanceof Error ? error.message : String(error)));
    }
  }),
});
