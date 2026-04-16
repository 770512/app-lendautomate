import { protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  snoozeNotificationByPreset,
  snoozeNotificationByDuration,
  unsnoozeNotification,
  getSnoozedNotifications,
  getSnoozedCount,
  getSnoozeInfo,
  formatRemainingSnoozeTime,
  SNOOZE_PRESETS,
  type SnoozeOption,
} from "../notificationSnooze.db";

export const notificationSnoozeRouter = {
  // Get snooze presets
  getSnoozePresets: protectedProcedure.query(async () => {
    return SNOOZE_PRESETS.map(preset => ({
      id: preset.id,
      label: preset.label,
      durationMs: preset.durationMs,
      description: preset.description,
    }));
  }),

  // Snooze notification by preset
  snoozeByPreset: protectedProcedure
    .input(
      z.object({
        notificationId: z.number(),
        preset: z.enum(["1h", "4h", "1d"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const success = await snoozeNotificationByPreset(
          input.notificationId,
          input.preset as SnoozeOption
        );

        if (!success) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to snooze notification",
          });
        }

        return { success: true, message: `Notification snoozed for ${input.preset}` };
      } catch (error) {
        console.error("[NotificationSnooze] Error snoozing notification:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to snooze notification",
        });
      }
    }),

  // Snooze notification by custom duration
  snoozeByDuration: protectedProcedure
    .input(
      z.object({
        notificationId: z.number(),
        durationMs: z.number().positive("Duration must be positive"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const success = await snoozeNotificationByDuration(
          input.notificationId,
          input.durationMs
        );

        if (!success) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to snooze notification",
          });
        }

        const hours = Math.floor(input.durationMs / (60 * 60 * 1000));
        const minutes = Math.floor((input.durationMs % (60 * 60 * 1000)) / (60 * 1000));

        return {
          success: true,
          message: `Notification snoozed for ${hours}h ${minutes}m`,
        };
      } catch (error) {
        console.error("[NotificationSnooze] Error snoozing notification:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to snooze notification",
        });
      }
    }),

  // Unsnooze notification
  unsnooze: protectedProcedure
    .input(z.object({ notificationId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const success = await unsnoozeNotification(input.notificationId);

        if (!success) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to unsnooze notification",
          });
        }

        return { success: true, message: "Notification unsnoozed" };
      } catch (error) {
        console.error("[NotificationSnooze] Error unsnoozing notification:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to unsnooze notification",
        });
      }
    }),

  // Get snoozed notifications
  getSnoozedNotifications: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const notifications = await getSnoozedNotifications(
          ctx.user.id,
          ctx.user.tenantId!
        );

        // Add snooze info to each notification
        const withSnoozeInfo = notifications.map(notif => ({
          ...notif,
          snoozeInfo: {
            snoozeUntil: notif.snoozeUntil ? new Date(notif.snoozeUntil) : null,
            remainingMs: notif.snoozeUntil ? notif.snoozeUntil - Date.now() : 0,
            remainingFormatted: notif.snoozeUntil
              ? formatRemainingSnoozeTime(notif.snoozeUntil - Date.now())
              : "",
          },
        }));

        return {
          notifications: withSnoozeInfo.slice(input.offset, input.offset + input.limit),
          total: withSnoozeInfo.length,
        };
      } catch (error) {
        console.error("[NotificationSnooze] Error fetching snoozed notifications:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch snoozed notifications",
        });
      }
    }),

  // Get snoozed count
  getSnoozedCount: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const count = await getSnoozedCount(ctx.user.id, ctx.user.tenantId!);
      return { count };
    } catch (error) {
      console.error("[NotificationSnooze] Error fetching snoozed count:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch snoozed count",
      });
    }
  }),

  // Get snooze info for a specific notification
  getSnoozeInfo: protectedProcedure
    .input(z.object({ notificationId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const info = await getSnoozeInfo(input.notificationId);

        if (!info) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Notification not found",
          });
        }

        return {
          isSnoozed: info.isSnoozed,
          snoozeUntil: info.snoozeUntil,
          remainingMs: info.remainingMs,
          remainingFormatted: info.remainingMs
            ? formatRemainingSnoozeTime(info.remainingMs)
            : "",
        };
      } catch (error) {
        console.error("[NotificationSnooze] Error fetching snooze info:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch snooze info",
        });
      }
    }),
};
