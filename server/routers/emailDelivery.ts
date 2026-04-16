/**
 * Email Delivery Tracking Router
 * tRPC procedures for tracking email delivery events and analytics
 */
import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import {
  recordEmailEvent,
  getCampaignStats,
  getCampaignEvents,
  getBounceEvents,
  getOpenEvents,
  getTenantEmailStats,
} from "../db/emailDelivery";

export const emailDeliveryRouter = router({
  /**
   * Record an email delivery event (sent, opened, clicked, bounced, etc.)
   * This is typically called by webhook handlers from email services
   */
  recordEvent: protectedProcedure
    .input(
      z.object({
        campaignId: z.number().optional(),
        emailId: z.string().min(1),
        recipientEmail: z.string().email(),
        eventType: z.enum(["sent", "delivered", "opened", "clicked", "bounced", "complained", "unsubscribed"]),
        metadata: z.record(z.string(), z.any()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      await recordEmailEvent(
        tenantId,
        input.campaignId ?? null,
        input.emailId,
        input.recipientEmail,
        input.eventType,
        input.metadata
      );
      return { recorded: true };
    }),

  /**
   * Get detailed stats for a specific campaign
   */
  getCampaignStats: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ ctx, input }) => {
      const stats = await getCampaignStats(input.campaignId);
      return stats;
    }),

  /**
   * Get delivery events for a campaign with pagination
   */
  getCampaignEvents: protectedProcedure
    .input(
      z.object({
        campaignId: z.number(),
        limit: z.number().default(100),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      const events = await getCampaignEvents(input.campaignId, input.limit, input.offset);
      return events;
    }),

  /**
   * Get bounce events for a campaign
   */
  getBounceEvents: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => {
      const bounces = await getBounceEvents(input.campaignId);
      return bounces;
    }),

  /**
   * Get open events for a campaign
   */
  getOpenEvents: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => {
      const opens = await getOpenEvents(input.campaignId);
      return opens;
    }),

  /**
   * Get tenant-wide email delivery statistics
   */
  getTenantStats: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    const stats = await getTenantEmailStats(tenantId);
    return stats;
  }),

  /**
   * Get bounce rate percentage for a campaign
   */
  getBounceRate: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => {
      const stats = await getCampaignStats(input.campaignId);
      if (!stats) return { bounceRate: "0%" };
      return { bounceRate: stats.bounceRate };
    }),

  /**
   * Get open rate percentage for a campaign
   */
  getOpenRate: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => {
      const stats = await getCampaignStats(input.campaignId);
      if (!stats) return { openRate: "0%" };
      return { openRate: stats.openRate };
    }),

  /**
   * Get click rate percentage for a campaign
   */
  getClickRate: protectedProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => {
      const stats = await getCampaignStats(input.campaignId);
      if (!stats) return { clickRate: "0%" };
      return { clickRate: stats.clickRate };
    }),
});
