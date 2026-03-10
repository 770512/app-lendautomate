import { protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  getDigestPreferences,
  updateDigestPreferences,
  getNotificationsForDigest,
  buildDigestContent,
  markDigestAsSent,
  calculateNextDigestTime,
  type DigestFrequency,
  type EmailDigest,
} from "../emailDigest.db";
import { notifyOwner } from "../_core/notification";

export const emailDigestRouter = {
  // Get digest preferences
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const prefs = await getDigestPreferences(ctx.user.id, ctx.user.tenantId);

      return {
        frequency: prefs?.digestFrequency || "disabled",
        digestTime: prefs?.digestTime || "09:00",
        lastDigestSentAt: prefs?.lastDigestSentAt,
        nextDigestAt: prefs?.nextDigestAt,
      };
    } catch (error) {
      console.error("[EmailDigest] Error fetching preferences:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch digest preferences",
      });
    }
  }),

  // Update digest preferences
  updatePreferences: protectedProcedure
    .input(
      z.object({
        frequency: z.enum(["daily", "weekly", "disabled"]),
        digestTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time format (HH:mm)"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const success = await updateDigestPreferences(
          ctx.user.id,
          ctx.user.tenantId,
          input.frequency as DigestFrequency,
          input.digestTime
        );

        if (!success) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to update digest preferences",
          });
        }

        const nextDigestAt = calculateNextDigestTime(
          input.frequency as DigestFrequency,
          input.digestTime
        );

        return {
          success: true,
          frequency: input.frequency,
          digestTime: input.digestTime,
          nextDigestAt,
          message: `Digest preferences updated to ${input.frequency}`,
        };
      } catch (error) {
        console.error("[EmailDigest] Error updating preferences:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update digest preferences",
        });
      }
    }),

  // Get digest preview
  getPreview: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const prefs = await getDigestPreferences(ctx.user.id, ctx.user.tenantId);
      if (!prefs) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Digest preferences not found",
        });
      }

      // Get notifications from last 24 hours
      const notifications = await getNotificationsForDigest(
        ctx.user.id,
        ctx.user.tenantId,
        Date.now() - 24 * 60 * 60 * 1000
      );

      const digest: EmailDigest = {
        userId: ctx.user.id,
        tenantId: ctx.user.tenantId,
        frequency: prefs.digestFrequency,
        digestTime: prefs.digestTime,
        notifications,
        totalCount: notifications.length,
        unreadCount: notifications.filter(n => !n.isRead).length,
        generatedAt: new Date(),
      };

      const content = buildDigestContent(digest);

      return {
        subject: content.subject,
        html: content.html,
        text: content.text,
        totalCount: digest.totalCount,
        unreadCount: digest.unreadCount,
        generatedAt: digest.generatedAt.toISOString(),
      };
    } catch (error) {
      console.error("[EmailDigest] Error generating preview:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to generate digest preview",
      });
    }
  }),

  // Send test digest email
  sendTestDigest: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const prefs = await getDigestPreferences(ctx.user.id, ctx.user.tenantId);
      if (!prefs) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Digest preferences not found",
        });
      }

      // Get notifications from last 24 hours
      const notifications = await getNotificationsForDigest(
        ctx.user.id,
        ctx.user.tenantId,
        Date.now() - 24 * 60 * 60 * 1000
      );

      const digest: EmailDigest = {
        userId: ctx.user.id,
        tenantId: ctx.user.tenantId,
        frequency: prefs.digestFrequency,
        digestTime: prefs.digestTime,
        notifications,
        totalCount: notifications.length,
        unreadCount: notifications.filter(n => !n.isRead).length,
        generatedAt: new Date(),
      };

      const content = buildDigestContent(digest);

      // Send test notification to owner
      const success = await notifyOwner({
        title: "Test Digest Email",
        content: `Test digest sent to ${ctx.user.id}. Subject: ${content.subject}`,
      });

      if (!success) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to send test digest",
        });
      }

      return {
        success: true,
        message: "Test digest sent successfully",
        subject: content.subject,
      };
    } catch (error) {
      console.error("[EmailDigest] Error sending test digest:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to send test digest",
      });
    }
  }),

  // Get digest frequency options
  getFrequencyOptions: protectedProcedure.query(async () => {
    return [
      {
        value: "daily",
        label: "Daily",
        description: "Receive digest every day at selected time",
      },
      {
        value: "weekly",
        label: "Weekly",
        description: "Receive digest every Monday at selected time",
      },
      {
        value: "disabled",
        label: "Disabled",
        description: "Don't receive digest emails",
      },
    ];
  }),

  // Get time options (hourly)
  getTimeOptions: protectedProcedure.query(async () => {
    const times = [];
    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const timeStr = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
        times.push({
          value: timeStr,
          label: new Date(`2000-01-01T${timeStr}`).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          }),
        });
      }
    }
    return times;
  }),
};
