import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { AnalyticsService } from './analytics.service';
import { logger } from '../_core/logger';

/**
 * Analytics Domain tRPC Routers
 * Comprehensive API for analytics and reporting
 */

// ─────────────────────────────────────────────
// VALIDATION SCHEMAS
// ─────────────────────────────────────────────

const DateRangeSchema = z.object({
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  period: z.enum(['7days', '30days', '90days', 'all']).optional(),
});

// ─────────────────────────────────────────────
// REMINDER ANALYTICS ROUTER
// ─────────────────────────────────────────────
const reminderAnalyticsRouter = router({
  getSummary: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const summary = await analyticsService.getReminderSummary(ctx.user.tenantId!, input);
        return { success: true, data: summary };
      } catch (error) {
        logger.error('Error getting reminder summary', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),

  getBreakdown: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const breakdown = await analyticsService.getReminderBreakdown(ctx.user.tenantId!, input);
        return { success: true, data: breakdown };
      } catch (error) {
        logger.error('Error getting reminder breakdown', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),

  getTrends: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const trends = await analyticsService.getReminderTrends(ctx.user.tenantId!, input);
        return { success: true, data: trends };
      } catch (error) {
        logger.error('Error getting reminder trends', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),

  getMetrics: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const metrics = await analyticsService.getReminderMetrics(ctx.user.tenantId!, input);
        return { success: true, data: metrics };
      } catch (error) {
        logger.error('Error getting reminder metrics', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),
});

// ─────────────────────────────────────────────
// FEE ANALYTICS ROUTER
// ─────────────────────────────────────────────
const feeAnalyticsRouter = router({
  getSummary: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const summary = await analyticsService.getFeeSummary(ctx.user.tenantId!, input);
        return { success: true, data: summary };
      } catch (error) {
        logger.error('Error getting fee summary', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),

  getBreakdown: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const breakdown = await analyticsService.getFeeBreakdown(ctx.user.tenantId!, input);
        return { success: true, data: breakdown };
      } catch (error) {
        logger.error('Error getting fee breakdown', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),

  getTrends: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const trends = await analyticsService.getFeeTrends(ctx.user.tenantId!, input);
        return { success: true, data: trends };
      } catch (error) {
        logger.error('Error getting fee trends', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),

  getMetrics: protectedProcedure
    .input(DateRangeSchema)
    .query(async ({ input, ctx }) => {
      try {
        const analyticsService = new AnalyticsService();
        const metrics = await analyticsService.getFeeMetrics(ctx.user.tenantId!, input);
        return { success: true, data: metrics };
      } catch (error) {
        logger.error('Error getting fee metrics', { error, tenantId: ctx.user.tenantId! });
        throw error;
      }
    }),
});

// ─────────────────────────────────────────────
// COMBINED ANALYTICS ROUTER
// ─────────────────────────────────────────────
export const analyticsRouter = router({
  reminders: reminderAnalyticsRouter,
  fees: feeAnalyticsRouter,
});
