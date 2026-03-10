import { router, publicProcedure, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  getNotificationMetrics,
  getSystemHealth,
  getMetricsTimeSeries,
  getFailureAnalysis,
  getMetricsForExport,
  getMetricsComparison,
  getUserNotificationStats,
} from "../adminMetrics.db";

/**
 * Admin-only procedure wrapper
 * Ensures only admin users can access these endpoints
 */
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user?.role !== "admin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only administrators can access this resource",
    });
  }
  return next({ ctx });
});

export const adminMetricsRouter = router({
  /**
   * Get notification metrics for dashboard
   */
  getMetrics: adminProcedure
    .input(
      z.object({
        startTime: z.number().optional(),
        endTime: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const metrics = await getNotificationMetrics(input.startTime, input.endTime);
        return {
          success: true,
          data: metrics,
        };
      } catch (error) {
        console.error("[AdminMetrics] Error getting metrics:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch metrics",
        });
      }
    }),

  /**
   * Get system health status
   */
  getSystemHealth: adminProcedure.query(async () => {
    try {
      const health = await getSystemHealth();
      return {
        success: true,
        data: health,
      };
    } catch (error) {
      console.error("[AdminMetrics] Error getting system health:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch system health",
      });
    }
  }),

  /**
   * Get metrics time series for charts
   */
  getTimeSeries: adminProcedure
    .input(
      z.object({
        intervalHours: z.number().min(1).max(168).optional().default(24),
      })
    )
    .query(async ({ input }) => {
      try {
        const timeSeries = await getMetricsTimeSeries(input.intervalHours);
        return {
          success: true,
          data: timeSeries,
        };
      } catch (error) {
        console.error("[AdminMetrics] Error getting time series:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch time series data",
        });
      }
    }),

  /**
   * Get failure analysis
   */
  getFailureAnalysis: adminProcedure.query(async () => {
    try {
      const analysis = await getFailureAnalysis();
      return {
        success: true,
        data: analysis,
      };
    } catch (error) {
      console.error("[AdminMetrics] Error getting failure analysis:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch failure analysis",
      });
    }
  }),

  /**
   * Export metrics as CSV
   */
  exportMetricsCSV: adminProcedure
    .input(
      z.object({
        startTime: z.number(),
        endTime: z.number(),
      })
    )
    .query(async ({ input }) => {
      try {
        const data = await getMetricsForExport(input.startTime, input.endTime);

        // Convert to CSV format
        const headers = ["ID", "User ID", "Tenant ID", "Title", "Type", "Priority", "Status", "Created At"];
        const rows = data.map(row => [
          row.id,
          row.userId,
          row.tenantId,
          row.title,
          row.type,
          row.priority,
          row.status,
          row.createdAt,
        ]);

        const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");

        return {
          success: true,
          data: csv,
          filename: `notification-metrics-${new Date().toISOString()}.csv`,
        };
      } catch (error) {
        console.error("[AdminMetrics] Error exporting CSV:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to export metrics",
        });
      }
    }),

  /**
   * Get metrics comparison
   */
  getComparison: adminProcedure.query(async () => {
    try {
      const comparison = await getMetricsComparison();
      return {
        success: true,
        data: comparison,
      };
    } catch (error) {
      console.error("[AdminMetrics] Error getting comparison:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch comparison data",
      });
    }
  }),

  /**
   * Get user notification statistics
   */
  getUserStats: adminProcedure
    .input(
      z.object({
        userId: z.string(),
      })
    )
    .query(async ({ input }) => {
      try {
        const stats = await getUserNotificationStats(input.userId);
        return {
          success: true,
          data: stats,
        };
      } catch (error) {
        console.error("[AdminMetrics] Error getting user stats:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch user statistics",
        });
      }
    }),

  /**
   * Get dashboard summary (all key metrics at once)
   */
  getDashboardSummary: adminProcedure.query(async () => {
    try {
      const [metrics, health, timeSeries, failures, comparison] = await Promise.all([
        getNotificationMetrics(),
        getSystemHealth(),
        getMetricsTimeSeries(24),
        getFailureAnalysis(),
        getMetricsComparison(),
      ]);

      return {
        success: true,
        data: {
          metrics,
          health,
          timeSeries,
          failures,
          comparison,
          timestamp: Date.now(),
        },
      };
    } catch (error) {
      console.error("[AdminMetrics] Error getting dashboard summary:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch dashboard summary",
      });
    }
  }),

  /**
   * Get real-time metrics (for polling)
   */
  getRealTimeMetrics: adminProcedure.query(async () => {
    try {
      const metrics = await getNotificationMetrics(Date.now() - 60 * 60 * 1000, Date.now()); // Last hour
      const health = await getSystemHealth();

      return {
        success: true,
        data: {
          metrics,
          health,
          timestamp: Date.now(),
        },
      };
    } catch (error) {
      console.error("[AdminMetrics] Error getting real-time metrics:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch real-time metrics",
      });
    }
  }),
});
