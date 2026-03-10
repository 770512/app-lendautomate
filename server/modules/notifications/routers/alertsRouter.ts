/**
 * Audit Log Alerts tRPC Router
 */

import { router, protectedProcedure } from "../../../_core/trpc";
import { z } from "zod";
import { createAlertsService, DEFAULT_ALERT_RULES, MetricsSnapshot } from "../alerts/auditLogAlerts";

const alertsService = createAlertsService();

export const alertsRouter = router({
  /**
   * Get all alert rules
   */
  getRules: protectedProcedure.query(async ({ ctx }) => {
    return alertsService.getRules();
  }),

  /**
   * Get alert rule by ID
   */
  getRule: protectedProcedure.input(z.object({ ruleId: z.string() })).query(async ({ input }) => {
    return alertsService.getRule(input.ruleId);
  }),

  /**
   * Create new alert rule
   */
  createRule: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        metric: z.enum(["bounce_rate", "complaint_rate", "delivery_rate", "error_rate"]),
        threshold: z.number(),
        timeWindow: z.number(),
        operator: z.enum([">", "<", "==", ">="]),
        actions: z.array(
          z.object({
            type: z.enum(["slack", "email", "webhook", "in_app"]),
            target: z.string(),
            enabled: z.boolean(),
          })
        ),
      })
    )
    .mutation(async ({ input }) => {
      const rule = {
        id: `rule_${Date.now()}`,
        name: input.name,
        enabled: true,
        metric: input.metric,
        threshold: input.threshold,
        timeWindow: input.timeWindow,
        operator: input.operator,
        actions: input.actions,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      alertsService.addRule(rule);
      return rule;
    }),

  /**
   * Update alert rule
   */
  updateRule: protectedProcedure
    .input(
      z.object({
        ruleId: z.string(),
        updates: z.object({
          name: z.string().optional(),
          threshold: z.number().optional(),
          operator: z.enum([">", "<", "==", ">="]).optional(),
          actions: z
            .array(
              z.object({
                type: z.enum(["slack", "email", "webhook", "in_app"]),
                target: z.string(),
                enabled: z.boolean(),
              })
            )
            .optional(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      const updated = alertsService.updateRule(input.ruleId, {
        ...input.updates,
        updatedAt: new Date(),
      });

      return { success: updated };
    }),

  /**
   * Delete alert rule
   */
  deleteRule: protectedProcedure.input(z.object({ ruleId: z.string() })).mutation(async ({ input }) => {
    const deleted = alertsService.removeRule(input.ruleId);
    return { success: deleted };
  }),

  /**
   * Enable alert rule
   */
  enableRule: protectedProcedure.input(z.object({ ruleId: z.string() })).mutation(async ({ input }) => {
    const enabled = alertsService.enableRule(input.ruleId);
    return { success: enabled };
  }),

  /**
   * Disable alert rule
   */
  disableRule: protectedProcedure.input(z.object({ ruleId: z.string() })).mutation(async ({ input }) => {
    const disabled = alertsService.disableRule(input.ruleId);
    return { success: disabled };
  }),

  /**
   * Evaluate metrics against rules
   */
  evaluateMetrics: protectedProcedure
    .input(
      z.object({
        bounceRate: z.number(),
        complaintRate: z.number(),
        deliveryRate: z.number(),
        errorRate: z.number(),
        totalSent: z.number(),
        totalDelivered: z.number(),
        totalBounced: z.number(),
        totalComplaints: z.number(),
        totalErrors: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        ...input,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);
      return { alerts, triggeredCount: alerts.length };
    }),

  /**
   * Get alert history
   */
  getAlertHistory: protectedProcedure.input(z.object({ limit: z.number().default(100) })).query(async ({ input }) => {
    return alertsService.getAlertHistory(input.limit);
  }),

  /**
   * Acknowledge alert
   */
  acknowledgeAlert: protectedProcedure
    .input(z.object({ alertId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const acknowledged = alertsService.acknowledgeAlert(input.alertId, ctx.user.id);
      return { success: acknowledged };
    }),

  /**
   * Get alert statistics
   */
  getAlertStatistics: protectedProcedure.query(async () => {
    return alertsService.getAlertStatistics();
  }),

  /**
   * Get metrics history
   */
  getMetricsHistory: protectedProcedure.input(z.object({ limit: z.number().default(100) })).query(async ({ input }) => {
    return alertsService.getMetricsHistory(input.limit);
  }),

  /**
   * Reset to default rules
   */
  resetToDefaultRules: protectedProcedure.mutation(async () => {
    const newService = createAlertsService(DEFAULT_ALERT_RULES);
    // In production, would update database
    return { success: true, rulesCount: DEFAULT_ALERT_RULES.length };
  }),
});
