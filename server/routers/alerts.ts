import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  createAlert,
  getAlerts,
  resolveAlert,
  deleteAlert,
  getOrCreateAlertPreferences,
  updateAlertPreferences,
  shouldSendAlert,
  getAlertHistory,
  getUnresolvedAlertCount,
} from "../alerts";

export const alertsRouter = router({
  /**
   * Create a new alert
   */
  create: protectedProcedure
    .input(
      z.object({
        type: z.string().min(1),
        severity: z.enum(["low", "medium", "high", "critical"]),
        title: z.string().min(1).max(255),
        message: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      return createAlert({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        type: input.type,
        severity: input.severity,
        title: input.title,
        message: input.message,
      });
    }),

  /**
   * Get alerts for the current user with filtering and pagination
   */
  list: protectedProcedure
    .input(
      z.object({
        resolved: z.boolean().optional(),
        types: z.array(z.string()).optional(),
        severities: z.array(z.enum(["low", "medium", "high", "critical"])).optional(),
        limit: z.number().int().min(1).max(100).optional(),
        offset: z.number().int().min(0).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      return getAlerts({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        resolved: input.resolved,
        types: input.types,
        severities: input.severities,
        limit: input.limit,
        offset: input.offset,
      });
    }),

  /**
   * Resolve an alert
   */
  resolve: protectedProcedure
    .input(
      z.object({
        alertId: z.number().int(),
        resolutionNotes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      return resolveAlert({
        tenantId: ctx.user.tenantId!,
        alertId: input.alertId,
        resolvedBy: ctx.user.id,
        resolutionNotes: input.resolutionNotes,
      });
    }),

  /**
   * Delete an alert
   */
  delete: protectedProcedure
    .input(z.object({ alertId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      await deleteAlert({
        tenantId: ctx.user.tenantId!,
        alertId: input.alertId,
      });
      return { success: true };
    }),

  /**
   * Get alert preferences for the current user
   */
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user.tenantId!) throw new Error("No tenant context");
    return getOrCreateAlertPreferences({
      tenantId: ctx.user.tenantId!,
      userId: ctx.user.id,
    });
  }),

  /**
   * Update alert preferences
   */
  updatePreferences: protectedProcedure
    .input(
      z.object({
        enabledAlertTypes: z.array(z.string()).optional(),
        enabledSeverities: z.array(z.enum(["low", "medium", "high", "critical"])).optional(),
        inAppNotifications: z.boolean().optional(),
        emailNotifications: z.boolean().optional(),
        slackNotifications: z.boolean().optional(),
        slackWebhookUrl: z.string().url().optional(),
        digestFrequency: z.enum(["off", "daily", "weekly"]).optional(),
        quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        quietHoursTimezone: z.string().optional(),
        dndEnabled: z.boolean().optional(),
        dndUntil: z.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      return updateAlertPreferences({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        ...input,
      });
    }),

  /**
   * Get unresolved alerts for the current user (for header notification counter)
   */
  getUnresolvedAlerts: protectedProcedure
    .input(
      z.object({
        limit: z.number().int().min(1).max(100).optional(),
        offset: z.number().int().min(0).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        if (!ctx.user.tenantId!) {
          console.error("[getUnresolvedAlerts] No tenant context");
          return { alerts: [], total: 0 };
        }

        console.log("[getUnresolvedAlerts] Starting query", {
          tenantId: ctx.user.tenantId!,
          userId: ctx.user.id,
          limit: input.limit ?? 10,
          offset: input.offset ?? 0,
        });

        const result = await getAlerts({
          tenantId: ctx.user.tenantId!,
          userId: ctx.user.id,
          resolved: false,
          limit: input.limit ?? 10,
          offset: input.offset ?? 0,
        });

        console.log("[getUnresolvedAlerts] Query result", {
          alertCount: result.alerts?.length || 0,
          total: result.total,
          firstAlert: result.alerts?.[0] ? { id: result.alerts[0].id, title: result.alerts[0].title } : null,
        });

        // Ensure alerts array is valid
        if (!Array.isArray(result.alerts)) {
          console.error("[getUnresolvedAlerts] Invalid alerts array", { alerts: result.alerts });
          return {
            alerts: [],
            total: 0,
          };
        }

        return {
          alerts: result.alerts,
          total: result.total,
        };
      } catch (error) {
        console.error("[getUnresolvedAlerts] Error:", error);
        throw error;
      }
    }),

  /**
   * Check if an alert should be sent based on user preferences
   */
  shouldSend: protectedProcedure
    .input(
      z.object({
        alertType: z.string(),
        severity: z.enum(["low", "medium", "high", "critical"]),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      return shouldSendAlert({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        alertType: input.alertType,
        severity: input.severity,
      });
    }),

  /**
   * Get alert history for a specific alert
   */
  getHistory: protectedProcedure
    .input(z.object({ alertId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new Error("No tenant context");
      return getAlertHistory({
        tenantId: ctx.user.tenantId!,
        alertId: input.alertId,
      });
    }),

  /**
   * Get count of unresolved alerts for the current user
   */
  getUnresolvedCount: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user.tenantId!) throw new Error("No tenant context");
    return getUnresolvedAlertCount({
      tenantId: ctx.user.tenantId!,
      userId: ctx.user.id,
    });
  }),
});
