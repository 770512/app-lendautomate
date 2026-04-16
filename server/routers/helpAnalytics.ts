import { router, protectedProcedure, adminProcedure, publicProcedure } from "../_core/trpc";
import { getDb, requireDb } from '../db';
import { tutorialRequests, users, helpAnalytics } from '../../drizzle/schema';
import { desc, count, eq, gte, sql } from 'drizzle-orm';
import { z } from "zod";
import { SignJWT, jwtVerify } from 'jose';
import { ENV } from '../_core/env';

import {
  trackHelpAnalytic,
  getHelpAnalyticsByTenant,
  getHelpMetrics,
  getTopHelpPages,
  getHelpContent,
  getAllHelpContent,
  getHelpContentByPage,
  createHelpContent,
  updateHelpContent,
  deleteHelpContent,
  toggleHelpContentActive,
} from "../db.help";

export const helpAnalyticsRouter = router({
  // Track help section view/interaction
  trackEvent: protectedProcedure
    .input(
      z.object({
        pageId: z.string(),
        helpSectionId: z.string(),
        eventType: z.enum(["view", "expand", "click", "close", "search"]),
        timeSpent: z.number().optional(),
        searchQuery: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await trackHelpAnalytic({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        pageId: input.pageId,
        helpSectionId: input.helpSectionId,
        eventType: input.eventType,
        timeSpent: input.timeSpent || 0,
        searchQuery: input.searchQuery,
        ipAddress: (ctx.req.ip || ctx.req.headers["x-forwarded-for"] || "unknown"),
        userAgent: (ctx.req.headers["user-agent"] || "unknown"),
      });
      return { success: true };
    }),

  // Get help analytics metrics (admin only)
  getMetrics: adminProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      return getHelpMetrics(ctx.user.tenantId!, input.startDate, input.endDate);
    }),

  // Get top help pages (admin only)
  getTopPages: adminProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ ctx, input }) => {
      return getTopHelpPages(ctx.user.tenantId!, input.limit);
    }),

  // Get all analytics records (admin only)
  getAllAnalytics: adminProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      return getHelpAnalyticsByTenant(ctx.user.tenantId!, input.startDate, input.endDate);
    }),

  // Export analytics to CSV (admin only)
  exportAnalyticsCSV: adminProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const records = await getHelpAnalyticsByTenant(ctx.user.tenantId!, input.startDate, input.endDate);
      
      // Generate CSV header
      const headers = ["ID", "Page", "Help Section", "Event Type", "Time Spent (s)", "Search Query", "User ID", "Created At"];
      const rows = records.map(r => [
        r.id,
        r.pageId,
        r.helpSectionId,
        r.eventType,
        r.timeSpent || 0,
        r.searchQuery || "",
        r.userId || "",
        r.createdAt?.toISOString() || "",
      ]);
      
      const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      
      return {
        csv,
        filename: `help-analytics-${new Date().toISOString().split("T")[0]}.csv`,
      };
    }),

  // ─────────────────────────────────────────────
  // HELP CONTENT MANAGEMENT (Admin only)
  // ─────────────────────────────────────────────

  // Get help content for a specific page
  getContent: protectedProcedure
    .input(
      z.object({
        pageId: z.string(),
        templateId: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      return getHelpContent(ctx.user.tenantId!, input.pageId, input.templateId);
    }),

  // Get all help content (admin only)
  getAllContent: adminProcedure
    .query(async ({ ctx }) => {
      return getAllHelpContent(ctx.user.tenantId!);
    }),

  // Get help content by page (admin only)
  getContentByPage: adminProcedure
    .input(z.object({ pageId: z.string() }))
    .query(async ({ ctx, input }) => {
      return getHelpContentByPage(ctx.user.tenantId!, input.pageId);
    }),

  // Create help content (admin only)
  createContent: adminProcedure
    .input(
      z.object({
        templateId: z.string(),
        pageId: z.string(),
        title: z.string(),
        description: z.string().optional(),
        tips: z.array(z.string()).optional(),
        shortcuts: z.array(z.object({ key: z.string(), description: z.string() })).optional(),
        relatedResources: z.array(z.object({ title: z.string(), url: z.string(), type: z.string() })).optional(),
        videoUrl: z.string().optional(),
        videoTitle: z.string().optional(),
        documentationUrl: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const result = await createHelpContent({
        tenantId: ctx.user.tenantId!,
        templateId: input.templateId,
        pageId: input.pageId,
        title: input.title,
        description: input.description,
        tips: input.tips || [],
        shortcuts: input.shortcuts || [],
        relatedResources: input.relatedResources || [],
        videoUrl: input.videoUrl,
        videoTitle: input.videoTitle,
        documentationUrl: input.documentationUrl,
        createdBy: ctx.user.id,
        updatedBy: ctx.user.id,
      });
      return { success: true, id: (result as any).insertId };
    }),

  // Update help content (admin only)
  updateContent: adminProcedure
    .input(
      z.object({
        id: z.number(),
        title: z.string().optional(),
        description: z.string().optional(),
        tips: z.array(z.string()).optional(),
        shortcuts: z.array(z.object({ key: z.string(), description: z.string() })).optional(),
        relatedResources: z.array(z.object({ title: z.string(), url: z.string(), type: z.string() })).optional(),
        videoUrl: z.string().optional(),
        videoTitle: z.string().optional(),
        documentationUrl: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      await updateHelpContent(id, {
        ...data,
        updatedBy: ctx.user.id,
      });
      return { success: true };
    }),

  // Delete help content (admin only)
  deleteContent: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await deleteHelpContent(input.id);
      return { success: true };
    }),

  // Toggle help content active status (admin only)
  toggleContentActive: adminProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await toggleHelpContentActive(input.id, input.isActive);
      return { success: true };
    }),

  // ─────────────────────────────────────────────
  // TUTORIAL REQUEST TRACKING
  // ─────────────────────────────────────────────
  // Log a tutorial request click from the Help Panel
  logTutorialRequest: protectedProcedure
    .input(z.object({
      pageRoute: z.string().max(255),
      videoTitle: z.string().max(255),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.insert(tutorialRequests).values({
        userId: ctx.user.id,
        tenantId: ctx.user.tenantId! ?? null,
        pageRoute: input.pageRoute,
        videoTitle: input.videoTitle,
      });
      return { success: true };
    }),

  // ─────────────────────────────────────────────
  // DIGEST UNSUBSCRIBE
  // ─────────────────────────────────────────────

  /** Generate a signed unsubscribe token for a user (used by cron jobs) */
  generateUnsubToken: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Only super_admins can generate tokens for others; users can generate for themselves
      if (ctx.user.role !== 'super_admin' && ctx.user.id !== input.userId) {
        throw new Error('Forbidden');
      }
      const secret = new TextEncoder().encode(ENV.cookieSecret);
      const token = await new SignJWT({ userId: input.userId, purpose: 'digest-unsubscribe' })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('90d')
        .sign(secret);
      return { token };
    }),

  /** Get current user's digest email preference */
  getDigestPreferences: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      const [row] = await db
        .select({ digestEmailEnabled: users.digestEmailEnabled })
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);
      return { digestEmailEnabled: row?.digestEmailEnabled ?? true };
    }),

  /** Re-subscribe current user to digest emails (requires login) */
  resubscribeDigest: protectedProcedure
    .mutation(async ({ ctx }) => {
      const db = await requireDb();
      await db.update(users)
        .set({ digestEmailEnabled: true })
        .where(eq(users.id, ctx.user.id));
      return { success: true, message: 'You have been re-subscribed to weekly digest emails.' };
    }),

  /** One-click unsubscribe via signed token (public — no login required) */
  unsubscribeDigest: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      const secret = new TextEncoder().encode(ENV.cookieSecret);
      let payload: { userId?: number; purpose?: string };
      try {
        const result = await jwtVerify(input.token, secret);
        payload = result.payload as { userId?: number; purpose?: string };
      } catch {
        throw new Error('Invalid or expired unsubscribe token');
      }
      if (payload.purpose !== 'digest-unsubscribe' || !payload.userId) {
        throw new Error('Invalid token purpose');
      }
      const db = await requireDb();
      await db.update(users)
        .set({ digestEmailEnabled: false })
        .where(eq(users.id, payload.userId));
      return { success: true, message: 'You have been unsubscribed from digest emails.' };
    }),

  // Get top requested tutorials (super admin view)
  getTopTutorialRequests: adminProcedure
    .input(z.object({
      days: z.number().min(1).max(365).default(30),
      limit: z.number().min(1).max(100).default(20),
    }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const results = await db
        .select({
          pageRoute: tutorialRequests.pageRoute,
          videoTitle: tutorialRequests.videoTitle,
          requestCount: count(tutorialRequests.id),
          lastRequestedAt: sql<string>`MAX(${tutorialRequests.requestedAt})`,
        })
        .from(tutorialRequests)
        .where(gte(tutorialRequests.requestedAt, since))
        .groupBy(tutorialRequests.pageRoute, tutorialRequests.videoTitle)
        .orderBy(desc(count(tutorialRequests.id)))
        .limit(input.limit);
      return {
        results: results.map(r => ({
          pageRoute: r.pageRoute,
          videoTitle: r.videoTitle,
          requestCount: Number(r.requestCount),
          lastRequestedAt: r.lastRequestedAt,
        })),
        totalRequests: results.reduce((s, r) => s + Number(r.requestCount), 0),
      };
    }),

  // ─────────────────────────────────────────────
  // TOP SEARCH QUERIES (UX-67)
  // ─────────────────────────────────────────────
  /** Returns the most-searched queries in the help panel, optionally filtered by time range */
  topSearchQueries: adminProcedure
    .input(z.object({
      days: z.number().min(1).max(365).default(30),
      limit: z.number().min(1).max(50).default(10),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const rows = await db
        .select({
          query: helpAnalytics.searchQuery,
          searchCount: count(helpAnalytics.id),
          lastSearchedAt: sql<string>`MAX(${helpAnalytics.createdAt})`,
        })
        .from(helpAnalytics)
        .where(
          sql`${helpAnalytics.eventType} = 'search'
            AND ${helpAnalytics.searchQuery} IS NOT NULL
            AND ${helpAnalytics.searchQuery} != ''
            AND ${helpAnalytics.createdAt} >= ${since}
            AND ${helpAnalytics.tenantId} = ${ctx.user.tenantId! ?? 0}`
        )
        .groupBy(helpAnalytics.searchQuery)
        .orderBy(desc(count(helpAnalytics.id)))
        .limit(input.limit);
      return {
        queries: rows.map(r => ({
          query: r.query ?? '',
          searchCount: Number(r.searchCount),
          lastSearchedAt: r.lastSearchedAt,
        })),
        totalSearches: rows.reduce((s, r) => s + Number(r.searchCount), 0),
        days: input.days,
      };
    }),
});
