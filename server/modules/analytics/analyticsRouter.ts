import { z } from "zod";
import { publicProcedure, router } from "../../_core/trpc";
import {
  analyticsCollector,
  CacheAnalytics,
  WebSocketAnalytics,
  ResponseTimeAnalytics,
  AnalyticsDataPoint,
} from "./analyticsCollector";

/**
 * Analytics router for tRPC
 */
export const analyticsRouter = router({
  /**
   * Get cache analytics for specified period
   */
  getCacheAnalytics: publicProcedure
    .input(
      z.object({
        periodMinutes: z.number().int().positive().default(60),
      })
    )
    .query(({ input }): CacheAnalytics => {
      return analyticsCollector.getCacheAnalytics(input.periodMinutes);
    }),

  /**
   * Get WebSocket analytics
   */
  getWebSocketAnalytics: publicProcedure.query((): WebSocketAnalytics => {
    return analyticsCollector.getWebSocketAnalytics();
  }),

  /**
   * Get response time analytics
   */
  getResponseTimeAnalytics: publicProcedure.query((): ResponseTimeAnalytics => {
    return analyticsCollector.getResponseTimeAnalytics();
  }),

  /**
   * Get cache metrics history
   */
  getCacheMetricsHistory: publicProcedure
    .input(
      z.object({
        periodMinutes: z.number().int().positive().default(60),
      })
    )
    .query(({ input }): AnalyticsDataPoint[] => {
      return analyticsCollector.getCacheMetricsHistory(input.periodMinutes);
    }),

  /**
   * Get response time history
   */
  getResponseTimeHistory: publicProcedure
    .input(
      z.object({
        periodMinutes: z.number().int().positive().default(60),
      })
    )
    .query(({ input }): AnalyticsDataPoint[] => {
      return analyticsCollector.getResponseTimeHistory(input.periodMinutes);
    }),

  /**
   * Get WebSocket event frequency
   */
  getWebSocketEventFrequency: publicProcedure.query(
    (): Record<string, number> => {
      return analyticsCollector.getWebSocketEventFrequency();
    }
  ),

  /**
   * Get complete analytics summary
   */
  getSummary: publicProcedure.query(() => {
    return analyticsCollector.getSummary();
  }),

  /**
   * Get analytics for dashboard (all metrics at once)
   */
  getDashboardData: publicProcedure
    .input(
      z.object({
        periodMinutes: z.number().int().positive().default(60),
      })
    )
    .query(({ input }) => {
      return {
        cache: analyticsCollector.getCacheAnalytics(input.periodMinutes),
        websocket: analyticsCollector.getWebSocketAnalytics(),
        responseTime: analyticsCollector.getResponseTimeAnalytics(),
        cacheHistory: analyticsCollector.getCacheMetricsHistory(
          input.periodMinutes
        ),
        responseTimeHistory: analyticsCollector.getResponseTimeHistory(
          input.periodMinutes
        ),
        wsEventFrequency: analyticsCollector.getWebSocketEventFrequency(),
      };
    }),
});
