import { router, adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import {
  getAggregationAlert,
  getActiveAggregationAlerts,
  resolveAggregationAlert,
} from '../crons/feedbackAggregationDetection';

/**
 * Aggregation alerts router
 * Provides admin procedures for managing feedback aggregation alerts
 */

export const aggregationAlertsRouter = router({
  /**
   * Get all active aggregation alerts
   */
  getActiveAlerts: adminProcedure.query(async () => {
    try {
      const alerts = getActiveAggregationAlerts();
      return {
        success: true,
        alerts: alerts.map((alert) => ({
          id: alert.id,
          errorMessage: alert.errorMessage,
          userCount: alert.userCount,
          feedbackCount: alert.feedbackIds.length,
          severity: alert.severity,
          status: alert.status,
          createdAt: alert.createdAt.toISOString(),
          resolvedAt: alert.resolvedAt?.toISOString() || null,
        })),
      };
    } catch (error) {
      console.error('[AggregationAlerts] Error fetching active alerts:', error);
      return {
        success: false,
        alerts: [],
        error: 'Failed to fetch alerts',
      };
    }
  }),

  /**
   * Get specific aggregation alert details
   */
  getAlertDetails: adminProcedure
    .input(z.object({ alertId: z.string() }))
    .query(async ({ input }) => {
      try {
        const alert = getAggregationAlert(input.alertId);

        if (!alert) {
          return {
            success: false,
            alert: null,
            error: 'Alert not found',
          };
        }

        return {
          success: true,
          alert: {
            id: alert.id,
            errorMessage: alert.errorMessage,
            userCount: alert.userCount,
            feedbackIds: alert.feedbackIds,
            severity: alert.severity,
            status: alert.status,
            createdAt: alert.createdAt.toISOString(),
            resolvedAt: alert.resolvedAt?.toISOString() || null,
          },
        };
      } catch (error) {
        console.error('[AggregationAlerts] Error fetching alert details:', error);
        return {
          success: false,
          alert: null,
          error: 'Failed to fetch alert details',
        };
      }
    }),

  /**
   * Mark aggregation alert as resolved
   */
  resolveAlert: adminProcedure
    .input(z.object({ alertId: z.string() }))
    .mutation(async ({ input }) => {
      try {
        resolveAggregationAlert(input.alertId);

        return {
          success: true,
          message: 'Alert marked as resolved',
        };
      } catch (error) {
        console.error('[AggregationAlerts] Error resolving alert:', error);
        return {
          success: false,
          error: 'Failed to resolve alert',
        };
      }
    }),

  /**
   * Get aggregation statistics
   */
  getStatistics: adminProcedure.query(async () => {
    try {
      const alerts = getActiveAggregationAlerts();

      const stats = {
        totalActiveAlerts: alerts.length,
        criticalAlerts: alerts.filter((a) => a.severity === 'critical').length,
        highAlerts: alerts.filter((a) => a.severity === 'high').length,
        mediumAlerts: alerts.filter((a) => a.severity === 'medium').length,
        totalAffectedUsers: alerts.reduce((sum, a) => sum + a.userCount, 0),
        topErrors: alerts
          .sort((a, b) => b.userCount - a.userCount)
          .slice(0, 5)
          .map((a) => ({
            errorMessage: a.errorMessage,
            userCount: a.userCount,
            severity: a.severity,
          })),
      };

      return {
        success: true,
        statistics: stats,
      };
    } catch (error) {
      console.error('[AggregationAlerts] Error fetching statistics:', error);
      return {
        success: false,
        statistics: null,
        error: 'Failed to fetch statistics',
      };
    }
  }),

  /**
   * Get alerts by severity
   */
  getAlertsBySeverity: adminProcedure
    .input(z.object({ severity: z.enum(['critical', 'high', 'medium']) }))
    .query(async ({ input }) => {
      try {
        const alerts = getActiveAggregationAlerts().filter(
          (a) => a.severity === input.severity,
        );

        return {
          success: true,
          alerts: alerts.map((a) => ({
            id: a.id,
            errorMessage: a.errorMessage,
            userCount: a.userCount,
            feedbackCount: a.feedbackIds.length,
            severity: a.severity,
            createdAt: a.createdAt.toISOString(),
          })),
        };
      } catch (error) {
        console.error('[AggregationAlerts] Error fetching alerts by severity:', error);
        return {
          success: false,
          alerts: [],
          error: 'Failed to fetch alerts',
        };
      }
    }),
});
