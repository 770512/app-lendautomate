import { protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  getSoundPreference,
  updateSoundPreference,
  getAvailableSounds,
  requestNotificationPermission,
  sendBrowserNotification,
  type SoundType,
} from "../notificationSounds.db";

export const notificationSoundsRouter = {
  // Get available sound options
  getSoundOptions: protectedProcedure.query(async () => {
    const sounds = getAvailableSounds();
    return {
      sounds: sounds.map(s => ({
        value: s.value,
        label: s.label,
        description: s.description,
      })),
    };
  }),

  // Get user's sound preference
  getSoundPreference: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    const preference = await getSoundPreference(ctx.user.id, ctx.user.tenantId!);
    return preference || { soundEnabled: true, soundType: "chime" };
  }),

  // Update sound preference
  updateSoundPreference: protectedProcedure
    .input(
      z.object({
        soundEnabled: z.boolean(),
        soundType: z.enum(["chime", "bell", "alert", "beep", "none"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      const success = await updateSoundPreference(
        ctx.user.id,
        ctx.user.tenantId!,
        input.soundEnabled,
        input.soundType as SoundType
      );

      if (!success) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update sound preference",
        });
      }

      return {
        success: true,
        message: "Sound preference updated",
        preference: {
          soundEnabled: input.soundEnabled,
          soundType: input.soundType,
        },
      };
    }),

  // Request browser notification permission
  requestNotificationPermission: protectedProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user?.id) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    // Note: This is a client-side operation, but we include it for API consistency
    // The actual permission request happens in the browser
    return {
      success: true,
      message: "Permission request initiated",
      instruction: "Check browser for permission prompt",
    };
  }),

  // Send test notification (with sound)
  sendTestNotification: protectedProcedure
    .input(
      z.object({
        soundType: z.enum(["chime", "bell", "alert", "beep", "none"]),
        title: z.string().optional(),
        message: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      const title = input.title || "Test Notification";
      const message = input.message || "This is a test notification with sound";

      // Log test notification
      console.log(`[NotificationSounds] Test notification sent to user ${ctx.user.id}:`, {
        title,
        message,
        soundType: input.soundType,
      });

      return {
        success: true,
        message: "Test notification sent",
        notification: {
          title,
          body: message,
          soundType: input.soundType,
          timestamp: new Date().toISOString(),
        },
      };
    }),

  // Get notification permission status
  getNotificationPermissionStatus: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    // Note: This is a client-side operation, but we include it for API consistency
    return {
      supported: true,
      instruction: "Check Notification.permission in browser",
      possibleValues: ["default", "granted", "denied"],
    };
  }),
};
