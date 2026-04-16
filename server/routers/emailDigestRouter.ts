import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  sendUserDigestEmail,
  sendTestDigestEmail,
  sendScheduledDigests,
  getDigestStatistics,
} from "../email/emailDigestService";
import { isResendConfigured } from "../email/resend";

/**
 * Email Digest Router
 * Handles digest email sending and management
 */

export const emailDigestRouter = router({
  /**
   * Send test digest email
   */
  sendTestDigest: protectedProcedure.mutation(async ({ ctx }) => {
    try {
      if (!isResendConfigured()) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Email service not configured",
        });
      }

      const result = await sendTestDigestEmail(ctx.user.id, ctx.user.tenantId! || "");

      if (result.status === "failed") {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: result.error || "Failed to send test digest",
        });
      }

      return {
        success: true,
        message: `Test digest sent to ${ctx.user.email}`,
        notificationCount: result.notificationCount,
        messageId: result.id,
      };
    } catch (error) {
      console.error("[EmailDigest] Error sending test digest:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Failed to send test digest",
      });
    }
  }),

  /**
   * Send digest for specific user
   */
  sendDigestForUser: protectedProcedure
    .input(
      z.object({
        userId: z.string(),
        digestType: z.enum(["daily", "weekly"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        // Only admins can send digests for other users
        if (ctx.user.id !== input.userId && ctx.user.role !== "admin") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Only admins can send digests for other users",
          });
        }

        if (!isResendConfigured()) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Email service not configured",
          });
        }

        const result = await sendUserDigestEmail(input.userId, ctx.user.tenantId! || "", input.digestType);

        if (result.status === "failed") {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: result.error || "Failed to send digest",
          });
        }

        return {
          success: true,
          message: `${input.digestType} digest sent`,
          notificationCount: result.notificationCount,
          messageId: result.id,
        };
      } catch (error) {
        console.error("[EmailDigest] Error sending digest:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: error instanceof Error ? error.message : "Failed to send digest",
        });
      }
    }),

  /**
   * Send scheduled digests (admin only)
   */
  sendScheduledDigests: protectedProcedure
    .input(
      z.object({
        digestType: z.enum(["daily", "weekly"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        // Only admins can trigger scheduled digests
        if (ctx.user.role !== "admin") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Only admins can send scheduled digests",
          });
        }

        if (!isResendConfigured()) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Email service not configured",
          });
        }

        const result = await sendScheduledDigests(input.digestType);

        return {
          success: true,
          message: `Sent ${input.digestType} digests`,
          total: result.total,
          sent: result.sent,
          failed: result.failed,
        };
      } catch (error) {
        console.error("[EmailDigest] Error sending scheduled digests:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: error instanceof Error ? error.message : "Failed to send scheduled digests",
        });
      }
    }),

  /**
   * Get digest statistics
   */
  getStatistics: protectedProcedure
    .input(
      z.object({
        days: z.number().min(1).max(90).optional().default(7),
      })
    )
    .query(async ({ input }) => {
      try {
        const stats = await getDigestStatistics(input.days);

        return {
          success: true,
          data: stats,
        };
      } catch (error) {
        console.error("[EmailDigest] Error getting statistics:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch statistics",
        });
      }
    }),

  /**
   * Check if email service is configured
   */
  checkEmailService: protectedProcedure.query(async () => {
    return {
      configured: isResendConfigured(),
      status: isResendConfigured() ? "ready" : "unconfigured",
    };
  }),
});
