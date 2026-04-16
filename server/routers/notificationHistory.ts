import { protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  searchNotifications,
  getSearchResultCount,
  getSearchStats,
  exportNotificationsAsCSV,
  getNotificationDetail,
  getNotificationTypes,
  deleteOldNotifications,
  type NotificationSearchParams,
} from "../notificationHistory.db";

export const notificationHistoryRouter = {
  // Search notifications
  search: protectedProcedure
    .input(
      z.object({
        query: z.string().optional(),
        types: z.array(z.string()).optional(),
        startDate: z.number().optional(),
        endDate: z.number().optional(),
        isRead: z.boolean().optional(),
        isArchived: z.boolean().optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const params: NotificationSearchParams = {
          userId: ctx.user.id,
          tenantId: ctx.user.tenantId!,
          query: input.query,
          types: input.types,
          startDate: input.startDate,
          endDate: input.endDate,
          isRead: input.isRead,
          isArchived: input.isArchived,
          limit: input.limit,
          offset: input.offset,
        };

        const [notifications, total] = await Promise.all([
          searchNotifications(params),
          getSearchResultCount(params),
        ]);

        return {
          notifications,
          total,
          limit: input.limit,
          offset: input.offset,
          hasMore: input.offset + input.limit < total,
        };
      } catch (error) {
        console.error("[NotificationHistory] Search error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to search notifications",
        });
      }
    }),

  // Get search statistics
  getStats: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const stats = await getSearchStats(ctx.user.id, ctx.user.tenantId!);
      return stats;
    } catch (error) {
      console.error("[NotificationHistory] Stats error:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch statistics",
      });
    }
  }),

  // Get notification types for filtering
  getTypes: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const types = await getNotificationTypes(ctx.user.id, ctx.user.tenantId!);
      return types;
    } catch (error) {
      console.error("[NotificationHistory] Types error:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch notification types",
      });
    }
  }),

  // Get notification detail
  getDetail: protectedProcedure
    .input(z.object({ notificationId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const notification = await getNotificationDetail(
          input.notificationId,
          ctx.user.id,
          ctx.user.tenantId!
        );

        if (!notification) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Notification not found",
          });
        }

        return notification;
      } catch (error) {
        console.error("[NotificationHistory] Detail error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch notification detail",
        });
      }
    }),

  // Export as CSV
  exportCSV: protectedProcedure
    .input(
      z.object({
        query: z.string().optional(),
        types: z.array(z.string()).optional(),
        startDate: z.number().optional(),
        endDate: z.number().optional(),
        isRead: z.boolean().optional(),
        isArchived: z.boolean().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const params: NotificationSearchParams = {
          userId: ctx.user.id,
          tenantId: ctx.user.tenantId!,
          query: input.query,
          types: input.types,
          startDate: input.startDate,
          endDate: input.endDate,
          isRead: input.isRead,
          isArchived: input.isArchived,
        };

        const csv = await exportNotificationsAsCSV(params);

        if (!csv) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to generate CSV",
          });
        }

        return {
          csv,
          filename: `notifications-${new Date().toISOString().split("T")[0]}.csv`,
        };
      } catch (error) {
        console.error("[NotificationHistory] Export error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to export notifications",
        });
      }
    }),

  // Get date range for filters
  getDateRange: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const stats = await getSearchStats(ctx.user.id, ctx.user.tenantId!);

      return {
        startDate: stats.dateRange.oldest,
        endDate: stats.dateRange.newest,
        startDateFormatted: new Date(stats.dateRange.oldest).toISOString().split("T")[0],
        endDateFormatted: new Date(stats.dateRange.newest).toISOString().split("T")[0],
      };
    } catch (error) {
      console.error("[NotificationHistory] Date range error:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch date range",
      });
    }
  }),

  // Delete old notifications
  deleteOld: protectedProcedure
    .input(z.object({ beforeDate: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const deleted = await deleteOldNotifications(
          ctx.user.id,
          ctx.user.tenantId!,
          input.beforeDate
        );

        return {
          success: true,
          deleted,
          message: `Deleted ${deleted} old notifications`,
        };
      } catch (error) {
        console.error("[NotificationHistory] Delete error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete notifications",
        });
      }
    }),
};
