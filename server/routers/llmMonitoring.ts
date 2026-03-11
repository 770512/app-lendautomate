import { protectedProcedure } from "../_core/trpc";
import { getLLMUsageTracker } from "../_core/llmUsageTracking";
import { getABTestingFramework } from "../_core/llmABTesting";
import { getLLMRateLimiter } from "../_core/llmRateLimiter";
import { getCostAlertService } from "../_core/llmCostAlerts";
import { z } from "zod";

export const llmMonitoringRouter = {
  /**
   * Get usage statistics for a time period
   */
  getUsageStats: protectedProcedure
    .input(z.object({ minutesAgo: z.number().min(1).max(1440).default(60) }))
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      const stats = tracker.getStats(input.minutesAgo);

      return {
        totalRequests: stats.totalRequests,
        successfulRequests: stats.successfulRequests,
        failedRequests: stats.failedRequests,
        successRate:
          stats.totalRequests > 0
            ? ((stats.successfulRequests / stats.totalRequests) * 100).toFixed(1)
            : "0",
        totalTokens: stats.totalTokens,
        averageLatencyMs: stats.averageLatencyMs.toFixed(0),
        groqRequests: stats.groqRequests,
        forgeRequests: stats.forgeRequests,
        groqFallbackCount: stats.groqFallbackCount,
        estimatedCost: stats.estimatedCost.toFixed(2),
      };
    }),

  /**
   * Get provider distribution
   */
  getProviderDistribution: protectedProcedure
    .input(z.object({ minutesAgo: z.number().min(1).max(1440).default(60) }))
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      const distribution = tracker.getProviderDistribution(input.minutesAgo);

      return {
        groqPercentage: distribution.groqPercentage.toFixed(1),
        forgePercentage: distribution.forgePercentage.toFixed(1),
        groqRequests: tracker.getStats(input.minutesAgo).groqRequests,
        forgeRequests: tracker.getStats(input.minutesAgo).forgeRequests,
      };
    }),

  /**
   * Get metrics for a specific use case
   */
  getUseCaseMetrics: protectedProcedure
    .input(
      z.object({
        useCase: z.string(),
        minutesAgo: z.number().min(1).max(1440).default(60),
      })
    )
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      const metrics = tracker.getUseCaseMetrics(input.useCase, input.minutesAgo);

      return {
        useCase: input.useCase,
        count: metrics.count,
        averageLatency: metrics.averageLatency.toFixed(0),
        successRate: metrics.successRate.toFixed(1),
        providers: metrics.providers,
      };
    }),

  /**
   * Get all use cases metrics
   */
  getAllUseCaseMetrics: protectedProcedure
    .input(z.object({ minutesAgo: z.number().min(1).max(1440).default(60) }))
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      const stats = tracker.getStats(input.minutesAgo);
      const metrics = tracker.exportMetrics(input.minutesAgo);

      // Group by use case
      const useCases = new Map<string, typeof metrics>();
      metrics.forEach((m) => {
        if (!useCases.has(m.useCase)) {
          useCases.set(m.useCase, []);
        }
        useCases.get(m.useCase)!.push(m);
      });

      return Array.from(useCases.entries()).map(([useCase, items]) => {
        const successful = items.filter((m) => m.success).length;
        const totalLatency = items.reduce((sum, m) => sum + m.latencyMs, 0);
        const totalTokens = items.reduce((sum, m) => sum + m.totalTokens, 0);

        return {
          useCase,
          count: items.length,
          successRate: ((successful / items.length) * 100).toFixed(1),
          averageLatency: (totalLatency / items.length).toFixed(0),
          totalTokens,
          groqCount: items.filter((m) => m.provider === "groq").length,
          forgeCount: items.filter((m) => m.provider === "forge").length,
        };
      });
    }),

  /**
   * Get A/B testing comparison for a use case
   */
  getABTestComparison: protectedProcedure
    .input(
      z.object({
        useCase: z.string(),
        hoursAgo: z.number().min(1).max(168).default(24),
      })
    )
    .query(({ input }) => {
      const testing = getABTestingFramework();
      const comparison = testing.compareProviders(input.useCase, input.hoursAgo);

      return {
        useCase: input.useCase,
        groqResults: comparison.groqResults.length,
        forgeResults: comparison.forgeResults.length,
        groqAverageLatency: comparison.summary.groqAverageLatency.toFixed(0),
        forgeAverageLatency: comparison.summary.forgeAverageLatency.toFixed(0),
        groqAverageQuality: comparison.summary.groqAverageQuality.toFixed(1),
        forgeAverageQuality: comparison.summary.forgeAverageQuality.toFixed(1),
        groqTotalCost: comparison.summary.groqTotalCost.toFixed(4),
        forgeTotalCost: comparison.summary.forgeTotalCost.toFixed(4),
        costSavings: comparison.summary.costSavings.toFixed(4),
        costSavingsPercentage: comparison.summary.costSavingsPercentage.toFixed(1),
        latencyDifference: comparison.summary.latencyDifference.toFixed(0),
        qualityDifference: comparison.summary.qualityDifference.toFixed(1),
        recommendation: comparison.summary.recommendation,
      };
    }),

  /**
   * Get all A/B test comparisons
   */
  getAllABTestComparisons: protectedProcedure
    .input(z.object({ hoursAgo: z.number().min(1).max(168).default(24) }))
    .query(({ input }) => {
      const testing = getABTestingFramework();
      const allComparisons = testing.getAllComparisons(input.hoursAgo);

      return Object.entries(allComparisons).map(([useCase, comparison]) => ({
        useCase,
        groqResults: comparison.groqResults.length,
        forgeResults: comparison.forgeResults.length,
        recommendation: comparison.summary.recommendation,
        costSavingsPercentage: comparison.summary.costSavingsPercentage.toFixed(1),
        groqAverageLatency: comparison.summary.groqAverageLatency.toFixed(0),
        forgeAverageLatency: comparison.summary.forgeAverageLatency.toFixed(0),
      }));
    }),

  /**
   * Get A/B testing summary statistics
   */
  getABTestSummary: protectedProcedure
    .input(z.object({ hoursAgo: z.number().min(1).max(168).default(24) }))
    .query(({ input }) => {
      const testing = getABTestingFramework();
      const stats = testing.getSummaryStats(input.hoursAgo);

      return {
        totalTests: stats.totalTests,
        groqTests: stats.groqTests,
        forgeTests: stats.forgeTests,
        averageCostSavings: stats.averageCostSavings.toFixed(4),
        averageLatencyDifference: stats.averageLatencyDifference.toFixed(0),
        recommendedProvider: stats.recommendedProvider,
      };
    }),

  /**
   * Get rate limit status
   */
  getRateLimitStatus: protectedProcedure
    .input(z.object({ provider: z.enum(["groq", "forge"]) }))
    .query(({ input, ctx }) => {
      const limiter = getLLMRateLimiter();
      const status = limiter.getStatus(input.provider, ctx.user.id);

      return {
        provider: input.provider,
        allowed: status.allowed,
        remaining: status.remaining,
        limit: status.limit,
        resetIn: status.resetIn,
        resetInSeconds: Math.ceil(status.resetIn / 1000),
      };
    }),

  /**
   * Get rate limiter statistics
   */
  getRateLimiterStats: protectedProcedure.query(() => {
    const limiter = getLLMRateLimiter();
    const stats = limiter.getStats();

    return {
      totalBuckets: stats.totalBuckets,
      groqBuckets: stats.groqBuckets,
      forgeBuckets: stats.forgeBuckets,
    };
  }),

  /**
   * Get dashboard summary (all metrics at once)
   */
  getDashboardSummary: protectedProcedure
    .input(z.object({ minutesAgo: z.number().min(1).default(60) }))
    .query(({ input, ctx }) => {
      const tracker = getLLMUsageTracker();
      const testing = getABTestingFramework();
      const limiter = getLLMRateLimiter();

      const stats = tracker.getStats(input.minutesAgo);
      const distribution = tracker.getProviderDistribution(input.minutesAgo);
      const abSummary = testing.getSummaryStats(24);
      const rateLimitStatus = limiter.getStatus("groq", ctx.user.id);

      return {
        usage: {
          totalRequests: stats.totalRequests,
          successRate: ((stats.successfulRequests / (stats.totalRequests || 1)) * 100).toFixed(1),
          groqPercentage: distribution.groqPercentage.toFixed(1),
          forgePercentage: distribution.forgePercentage.toFixed(1),
          estimatedCost: stats.estimatedCost.toFixed(2),
          averageLatency: stats.averageLatencyMs.toFixed(0),
        },
        abTesting: {
          totalTests: abSummary.totalTests,
          recommendedProvider: abSummary.recommendedProvider,
          averageCostSavings: abSummary.averageCostSavings.toFixed(4),
        },
        rateLimit: {
          groqRemaining: rateLimitStatus.remaining,
          groqLimit: rateLimitStatus.limit,
          groqResetIn: Math.ceil(rateLimitStatus.resetIn / 1000),
        },
      };
    }),

  /**
   * Get active cost alerts
   */
  getActiveAlerts: protectedProcedure.query(() => {
    const alertService = getCostAlertService();
    const alerts = alertService.getActiveAlerts();

    return alerts.map((alert) => ({
      id: alert.id,
      type: alert.type,
      severity: alert.severity,
      message: alert.message,
      timestamp: alert.timestamp.toISOString(),
      metrics: alert.metrics,
      actionRequired: alert.actionRequired,
    }));
  }),

  /**
   * Check alerts and return any new ones
   */
  checkAlerts: protectedProcedure.mutation(() => {
    const alertService = getCostAlertService();
    const newAlerts = alertService.checkAllAlerts();

    return newAlerts.map((alert) => ({
      id: alert.id,
      type: alert.type,
      severity: alert.severity,
      message: alert.message,
      timestamp: alert.timestamp.toISOString(),
      metrics: alert.metrics,
      actionRequired: alert.actionRequired,
    }));
  }),
};
