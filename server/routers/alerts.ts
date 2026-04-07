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
      return createAlert({
        tenantId: ctx.tenant.id,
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
      return getAlerts({
        tenantId: ctx.tenant.id,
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
      return resolveAlert({
        tenantId: ctx.tenant.id,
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
      await deleteAlert({
        tenantId: ctx.tenant.id,
        alertId: input.alertId,
      });
      return { success: true };
    }),

  /**
   * Get alert preferences for the current user
   */
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    return getOrCreateAlertPreferences({
      tenantId: ctx.tenant.id,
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
      return updateAlertPreferences({
        tenantId: ctx.tenant.id,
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
      const result = await getAlerts({
        tenantId: ctx.tenant.id,
        userId: ctx.user.id,
        resolved: false,
        limit: input.limit ?? 10,
        offset: input.offset ?? 0,
      });
      return {
        alerts: result.alerts,
        total: result.total,
      };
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
      return shouldSendAlert({
        tenantId: ctx.tenant.id,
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
      return getAlertHistory({
        tenantId: ctx.tenant.id,
        alertId: input.alertId,
      });
    }),

  /**
   * Get count of unresolved alerts for the current user
   */
  getUnresolvedCount: protectedProcedure.query(async ({ ctx }) => {
    return getUnresolvedAlertCount({
      tenantId: ctx.tenant.id,
      userId: ctx.user.id,
    });
  }),
});
