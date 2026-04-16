/**
 * Email Analytics Router
 * tRPC procedures for email campaign analytics and metrics
 */
import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { emailCampaigns, emailDeliveryEvents } from "../../drizzle/schema";
import { eq, and, gte, lte, desc, count, sql } from "drizzle-orm";

export const emailAnalyticsRouter = router({
  /**
   * Get all campaigns for a tenant with pagination and filtering
   */
  listCampaigns: protectedProcedure
    .input(
      z.object({
        campaignType: z.enum(["digest", "notification", "reminder", "alert", "marketing"]).optional(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
        limit: z.number().default(20),
        offset: z.number().default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      let query = db
        .select()
        .from(emailCampaigns)
        .where(eq(emailCampaigns.tenantId, tenantId));

      if (input.campaignType) {
        query = query.where(eq(emailCampaigns.campaignType, input.campaignType));
      }

      if (input.startDate) {
        query = query.where(gte(emailCampaigns.createdAt, input.startDate));
      }

      if (input.endDate) {
        query = query.where(lte(emailCampaigns.createdAt, input.endDate));
      }

      const campaigns = await query
        .orderBy(desc(emailCampaigns.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return campaigns.map(c => ({
        id: c.id,
        campaignType: c.campaignType,
        subject: c.subject,
        sentCount: c.sentCount || 0,
        deliveredCount: c.deliveredCount || 0,
        bounceCount: c.bounceCount || 0,
        openCount: c.openCount || 0,
        clickCount: c.clickCount || 0,
        complaintCount: c.complaintCount || 0,
        unsubscribeCount: c.unsubscribeCount || 0,
        bounceRate: c.sentCount ? ((c.bounceCount || 0) / c.sentCount * 100).toFixed(2) : "0",
        openRate: c.deliveredCount ? ((c.openCount || 0) / c.deliveredCount * 100).toFixed(2) : "0",
        clickRate: c.deliveredCount ? ((c.clickCount || 0) / c.deliveredCount * 100).toFixed(2) : "0",
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }));
    }),

  /**
   * Get detailed metrics for a specific campaign
   */
  getCampaignMetrics: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const campaign = await db
        .select()
        .from(emailCampaigns)
        .where(eq(emailCampaigns.id, input.campaignId))
        .limit(1);

      if (campaign.length === 0) {
        return null;
      }

      const c = campaign[0];
      return {
        id: c.id,
        campaignType: c.campaignType,
        subject: c.subject,
        sentCount: c.sentCount || 0,
        deliveredCount: c.deliveredCount || 0,
        bounceCount: c.bounceCount || 0,
        openCount: c.openCount || 0,
        clickCount: c.clickCount || 0,
        complaintCount: c.complaintCount || 0,
        unsubscribeCount: c.unsubscribeCount || 0,
        bounceRate: c.sentCount ? ((c.bounceCount || 0) / c.sentCount * 100).toFixed(2) : "0",
        openRate: c.deliveredCount ? ((c.openCount || 0) / c.deliveredCount * 100).toFixed(2) : "0",
        clickRate: c.deliveredCount ? ((c.clickCount || 0) / c.deliveredCount * 100).toFixed(2) : "0",
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    }),

  /**
   * Get delivery trend data (time series of sent/delivered/bounced counts)
   */
  getDeliveryTrends: protectedProcedure
    .input(
      z.object({
        campaignId: z.number().optional(),
        days: z.number().default(30),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      
      let startDate: Date;
      let endDate: Date;

      if (input.startDate && input.endDate) {
        startDate = input.startDate;
        endDate = input.endDate;
      } else {
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - input.days);
      }

      let query = db
        .select({
          date: sql<string>`DATE(${emailDeliveryEvents.timestamp})`,
          eventType: emailDeliveryEvents.eventType,
          count: count(),
        })
        .from(emailDeliveryEvents)
        .where(
          and(
            eq(emailDeliveryEvents.tenantId, tenantId),
            gte(emailDeliveryEvents.timestamp, startDate)
          )
        )
        .groupBy(sql`DATE(${emailDeliveryEvents.timestamp})`, emailDeliveryEvents.eventType);

      if (input.campaignId) {
        query = query.where(eq(emailDeliveryEvents.campaignId, input.campaignId));
      }

      const results = await query.orderBy(sql`DATE(${emailDeliveryEvents.timestamp})`);

      // Transform results into time series format
      const trendMap = new Map<string, Record<string, number>>();
      for (const row of results) {
        const date = row.date;
        if (!trendMap.has(date)) {
          trendMap.set(date, {
            date,
            sent: 0,
            delivered: 0,
            opened: 0,
            clicked: 0,
            bounced: 0,
            complained: 0,
            unsubscribed: 0,
          });
        }
        const dayData = trendMap.get(date)!;
        dayData[row.eventType] = row.count;
      }

      return Array.from(trendMap.values());
    }),

  /**
   * Get summary statistics for all campaigns
   */
  getSummaryStats: protectedProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      let query = db
        .select()
        .from(emailCampaigns)
        .where(eq(emailCampaigns.tenantId, tenantId));

      if (input.startDate) {
        query = query.where(gte(emailCampaigns.createdAt, input.startDate));
      }

      if (input.endDate) {
        query = query.where(lte(emailCampaigns.createdAt, input.endDate));
      }

      const campaigns = await query;

    const totalSent = campaigns.reduce((sum, c) => sum + (c.sentCount || 0), 0);
    const totalDelivered = campaigns.reduce((sum, c) => sum + (c.deliveredCount || 0), 0);
    const totalBounced = campaigns.reduce((sum, c) => sum + (c.bounceCount || 0), 0);
    const totalOpened = campaigns.reduce((sum, c) => sum + (c.openCount || 0), 0);
    const totalClicked = campaigns.reduce((sum, c) => sum + (c.clickCount || 0), 0);
    const totalComplaints = campaigns.reduce((sum, c) => sum + (c.complaintCount || 0), 0);
    const totalUnsubscribed = campaigns.reduce((sum, c) => sum + (c.unsubscribeCount || 0), 0);

    return {
      totalCampaigns: campaigns.length,
      totalSent,
      totalDelivered,
      totalBounced,
      totalOpened,
      totalClicked,
      totalComplaints,
      totalUnsubscribed,
      overallBounceRate: totalSent ? ((totalBounced / totalSent) * 100).toFixed(2) : "0",
      overallOpenRate: totalDelivered ? ((totalOpened / totalDelivered) * 100).toFixed(2) : "0",
      overallClickRate: totalDelivered ? ((totalClicked / totalDelivered) * 100).toFixed(2) : "0",
      campaignsByType: {
        digest: campaigns.filter(c => c.campaignType === "digest").length,
        notification: campaigns.filter(c => c.campaignType === "notification").length,
        reminder: campaigns.filter(c => c.campaignType === "reminder").length,
        alert: campaigns.filter(c => c.campaignType === "alert").length,
        marketing: campaigns.filter(c => c.campaignType === "marketing").length,
      },
    };
  }),

  /**
   * Get bounce events for a campaign
   */
  getBounceDetails: protectedProcedure
    .input(
      z.object({
        campaignId: z.number(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const bounces = await db
        .select()
        .from(emailDeliveryEvents)
        .where(
          and(
            eq(emailDeliveryEvents.campaignId, input.campaignId),
            eq(emailDeliveryEvents.eventType, "bounced")
          )
        )
        .orderBy(desc(emailDeliveryEvents.timestamp))
        .limit(input.limit)
        .offset(input.offset);

      return bounces.map(b => ({
        id: b.id,
        recipientEmail: b.recipientEmail,
        timestamp: b.timestamp,
        metadata: b.metadata ? JSON.parse(String(b.metadata)) : {},
      }));
    }),

  /**
   * Get open events for a campaign
   */
  getOpenDetails: protectedProcedure
    .input(
      z.object({
        campaignId: z.number(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const opens = await db
        .select()
        .from(emailDeliveryEvents)
        .where(
          and(
            eq(emailDeliveryEvents.campaignId, input.campaignId),
            eq(emailDeliveryEvents.eventType, "opened")
          )
        )
        .orderBy(desc(emailDeliveryEvents.timestamp))
        .limit(input.limit)
        .offset(input.offset);

      return opens.map(o => ({
        id: o.id,
        recipientEmail: o.recipientEmail,
        timestamp: o.timestamp,
      }));
    }),

  /**
   * Get click events for a campaign
   */
  getClickDetails: protectedProcedure
    .input(
      z.object({
        campaignId: z.number(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const clicks = await db
        .select()
        .from(emailDeliveryEvents)
        .where(
          and(
            eq(emailDeliveryEvents.campaignId, input.campaignId),
            eq(emailDeliveryEvents.eventType, "clicked")
          )
        )
        .orderBy(desc(emailDeliveryEvents.timestamp))
        .limit(input.limit)
        .offset(input.offset);

      return clicks.map(c => ({
        id: c.id,
        recipientEmail: c.recipientEmail,
        timestamp: c.timestamp,
        metadata: c.metadata ? JSON.parse(String(c.metadata)) : {},
      }));
    }),

  /**
   * Export campaigns with metrics as CSV
   */
  exportCampaignsAsCSV: protectedProcedure
    .input(
      z.object({
        campaignType: z.enum(["digest", "notification", "reminder", "alert", "marketing"]).optional(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      let query = db
        .select()
        .from(emailCampaigns)
        .where(eq(emailCampaigns.tenantId, tenantId));

      if (input.campaignType) {
        query = query.where(eq(emailCampaigns.campaignType, input.campaignType));
      }

      if (input.startDate) {
        query = query.where(gte(emailCampaigns.createdAt, input.startDate));
      }

      if (input.endDate) {
        query = query.where(lte(emailCampaigns.createdAt, input.endDate));
      }

      const campaigns = await query.orderBy(desc(emailCampaigns.createdAt));

      // Format campaigns for CSV export
      const csvData = campaigns.map(c => ({
        "Campaign ID": c.id,
        "Campaign Type": c.campaignType,
        "Subject": c.subject,
        "Sent": c.sentCount || 0,
        "Delivered": c.deliveredCount || 0,
        "Bounced": c.bounceCount || 0,
        "Bounce Rate %": c.sentCount ? ((c.bounceCount || 0) / c.sentCount * 100).toFixed(2) : "0",
        "Opened": c.openCount || 0,
        "Open Rate %": c.deliveredCount ? ((c.openCount || 0) / c.deliveredCount * 100).toFixed(2) : "0",
        "Clicked": c.clickCount || 0,
        "Click Rate %": c.deliveredCount ? ((c.clickCount || 0) / c.deliveredCount * 100).toFixed(2) : "0",
        "Complained": c.complaintCount || 0,
        "Unsubscribed": c.unsubscribeCount || 0,
        "Created At": c.createdAt ? new Date(c.createdAt).toISOString() : "",
        "Updated At": c.updatedAt ? new Date(c.updatedAt).toISOString() : "",
      }));

      // Convert to CSV format
      if (csvData.length === 0) {
        return "";
      }

      const headers = Object.keys(csvData[0]);
      const csvContent = [
        headers.join(","),
        ...csvData.map(row =>
          headers
            .map(header => {
              const value = row[header as keyof typeof row];
              const stringValue = String(value ?? "");
              if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
                return `"${stringValue.replace(/"/g, '""')}"`;
              }
              return stringValue;
            })
            .join(",")
        ),
      ].join("\n");

      return csvContent;
    }),
});
