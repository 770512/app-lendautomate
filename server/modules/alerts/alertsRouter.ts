import { z } from "zod";
import { publicProcedure, router } from "../../_core/trpc";
import { requireDb } from "../../db";
import {
  alertThresholds,
  alertLogs,
  alertSuppressions,
} from "../../../drizzle/schema";
import { eq, and, gt, lt } from "drizzle-orm";
import { AlertMonitor } from "./alertMonitor";
import { EmailNotificationService } from "./emailNotificationService";
import { TRPCError } from "@trpc/server";

/**
 * Alert management router for tRPC
 */
export const alertsRouter = router({
  /**
   * Get alert threshold configuration for current tenant
   */
  getThresholds: publicProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!ctx.user?.tenantId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Not authenticated",
      });
    }

    const config = await db.query.alertThresholds.findFirst({
      where: eq(alertThresholds.tenantId, Number(ctx.user.tenantId!)),
    });

    if (!config) {
      // Return default configuration if not set
      return {
        id: null,
        tenantId: ctx.user.tenantId!,
        cacheHitRateMin: "80",
        cacheHitRateEnabled: true,
        responseTimeP95Max: 500,
        responseTimeP99Max: 1000,
        responseTimeEnabled: true,
        slowRequestsMax: 10,
        slowRequestsEnabled: true,
        alertCooldownMinutes: 60,
        emailRecipients: "",
        enableEmailNotifications: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    return config;
  }),

  /**
   * Update alert threshold configuration
   */
  updateThresholds: publicProcedure
    .input(
      z.object({
        cacheHitRateMin: z.string().optional(),
        cacheHitRateEnabled: z.boolean().optional(),
        responseTimeP95Max: z.number().int().positive().optional(),
        responseTimeP99Max: z.number().int().positive().optional(),
        responseTimeEnabled: z.boolean().optional(),
        slowRequestsMax: z.number().int().positive().optional(),
        slowRequestsEnabled: z.boolean().optional(),
        alertCooldownMinutes: z.number().int().positive().optional(),
        emailRecipients: z.string().optional(),
        enableEmailNotifications: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!ctx.user?.tenantId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        });
      }

      // Check if config exists
      const existing = await db.query.alertThresholds.findFirst({
        where: eq(alertThresholds.tenantId, Number(ctx.user.tenantId!)),
      });

      if (existing) {
        const db = await requireDb();
        // Update existing
        await db
          .update(alertThresholds)
          .set({
            ...input,
            updatedAt: new Date(),
          })
          .where(eq(alertThresholds.tenantId, Number(ctx.user.tenantId!)));
      } else {
        // Create new
        await db.insert(alertThresholds).values({
          tenantId: ctx.user.tenantId!,
          cacheHitRateMin: input.cacheHitRateMin || "80",
          cacheHitRateEnabled: input.cacheHitRateEnabled ?? true,
          responseTimeP95Max: input.responseTimeP95Max || 500,
          responseTimeP99Max: input.responseTimeP99Max || 1000,
          responseTimeEnabled: input.responseTimeEnabled ?? true,
          slowRequestsMax: input.slowRequestsMax || 10,
          slowRequestsEnabled: input.slowRequestsEnabled ?? true,
          alertCooldownMinutes: input.alertCooldownMinutes || 60,
          emailRecipients: input.emailRecipients || "",
          enableEmailNotifications: input.enableEmailNotifications ?? false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }

      return { success: true };
    }),

  /**
   * Manually trigger alert checks
   */
  runChecks: publicProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user?.tenantId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Not authenticated",
      });
    }

    const alerts = await AlertMonitor.runAllChecks(ctx.user.tenantId!);

    // Log and send notifications for each triggered alert
    for (const alert of alerts) {
      const alertLogId = await AlertMonitor.logAlert(ctx.user.tenantId!, alert);
      await EmailNotificationService.sendNotificationsForAlert(
        ctx.user.tenantId!,
        alertLogId,
        alert
      );
    }

    return {
      alertsTriggered: alerts.length,
      alerts: alerts,
    };
  }),

  /**
   * Get recent alerts
   */
  getAlerts: publicProcedure
    .input(
      z.object({
        limitMinutes: z.number().int().positive().default(1440),
        limit: z.number().int().positive().default(50),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!ctx.user?.tenantId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        });
      }

      const cutoffTime = new Date(Date.now() - input.limitMinutes * 60 * 1000);

      const alerts = await db.query.alertLogs.findMany({
        where: and(
          eq(alertLogs.tenantId, Number(ctx.user.tenantId!)),
          gt(alertLogs.createdAt, cutoffTime)
        ),
        orderBy: (logs: any) => [logs.createdAt],
        limit: input.limit,
      });

      return alerts;
    }),

  /**
   * Get alert statistics
   */
  getStats: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.tenantId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Not authenticated",
      });
    }

    const stats = await AlertMonitor.getAlertStats(ctx.user.tenantId!);
    const notificationStats = await EmailNotificationService.getNotificationStats(
      ctx.user.tenantId!
    );

    return {
      ...stats,
      ...notificationStats,
    };
  }),

  /**
   * Create alert suppression (maintenance window)
   */
  createSuppression: publicProcedure
    .input(
      z.object({
        alertType: z.enum([
          "cache_hit_rate_low",
          "response_time_high",
          "slow_requests_high",
        ]),
        durationMinutes: z.number().int().positive(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!ctx.user?.tenantId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        });
      }

      const now = new Date();
      const endTime = new Date(now.getTime() + input.durationMinutes * 60 * 1000);

      await db.insert(alertSuppressions).values({
        tenantId: ctx.user.tenantId!,
        alertType: input.alertType as any,
        startTime: now,
        endTime: endTime,
        reason: input.reason,
        createdBy: ctx.user.id,
        createdAt: new Date(),
      });

      return { success: true, endTime };
    }),

  /**
   * List active alert suppressions
   */
  listSuppressions: publicProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!ctx.user?.tenantId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Not authenticated",
      });
    }

    const now = new Date();

    const suppressions = await db.query.alertSuppressions.findMany({
      where: and(
        eq(alertSuppressions.tenantId, Number(ctx.user.tenantId!)),
        lt(alertSuppressions.startTime, now),
        gt(alertSuppressions.endTime, now)
      ),
      orderBy: (s: any) => [s.endTime],
    });

    return suppressions;
  }),

  /**
   * Cancel alert suppression
   */
  cancelSuppression: publicProcedure
    .input(z.object({ suppressionId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!ctx.user?.tenantId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        });
      }

      const suppression = await db.query.alertSuppressions.findFirst({
        where: eq(alertSuppressions.id, input.suppressionId),
      });

      if (!suppression || suppression.tenantId !== ctx.user.tenantId!) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Suppression not found",
        });
      }

      // Delete the suppression
      await db
        .delete(alertSuppressions)
        .where(eq(alertSuppressions.id, input.suppressionId));

      return { success: true };
    }),

  /**
   * Get suppression history
   */
  getSuppressionHistory: publicProcedure
    .input(z.object({ limitDays: z.number().int().positive().default(30) }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!ctx.user?.tenantId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Not authenticated",
        });
      }

      const cutoffTime = new Date(Date.now() - input.limitDays * 24 * 60 * 60 * 1000);

      const suppressions = await db.query.alertSuppressions.findMany({
        where: and(
          eq(alertSuppressions.tenantId, Number(ctx.user.tenantId!)),
          gt(alertSuppressions.createdAt, cutoffTime)
        ),
        orderBy: (s: any) => [s.createdAt],
        limit: 100,
      });

      return suppressions;
    }),

  /**
   * Retry failed notifications
   */
  retryFailedNotifications: publicProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user?.tenantId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Not authenticated",
      });
    }

    await EmailNotificationService.retryFailedNotifications(3);

    return { success: true };
  }),
});
