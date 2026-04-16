import { protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  groupNotificationsByCategory,
  sortGroupsByPriority,
  getAllCategoryCounts,
  type NotificationCategory,
} from "../notificationGrouping.db";
import { getLenderNotifications } from "../notifications.db";

export const notificationGroupingRouter = {
  // Get grouped notifications
  getGroupedNotifications: protectedProcedure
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
        // Fetch notifications
        const notifications = await getLenderNotifications(
          ctx.user.id,
          ctx.user.tenantId!,
          input.limit,
          input.offset
        );

        if (!notifications) {
          return {
            groups: [],
            totalCount: 0,
            unreadCount: 0,
          };
        }

        // Group and sort
        const grouped = groupNotificationsByCategory(notifications);
        const sortedGroups = sortGroupsByPriority(grouped.groups);

        return {
          groups: sortedGroups,
          totalCount: grouped.totalCount,
          unreadCount: grouped.unreadCount,
        };
      } catch (error) {
        console.error("[NotificationGrouping] Error fetching grouped notifications:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch grouped notifications",
        });
      }
    }),

  // Get category counts
  getCategoryCounts: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    try {
      const notifications = await getLenderNotifications(
        ctx.user.id,
        ctx.user.tenantId!,
        1000,
        0
      );

      if (!notifications) {
        return {
          compliance: 0,
          payments: 0,
          system: 0,
          messages: 0,
        };
      }

      return getAllCategoryCounts(notifications);
    } catch (error) {
      console.error("[NotificationGrouping] Error fetching category counts:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch category counts",
      });
    }
  }),

  // Get notifications by category
  getNotificationsByCategory: protectedProcedure
    .input(
      z.object({
        category: z.enum(["compliance", "payments", "system", "messages"]),
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      try {
        const notifications = await getLenderNotifications(
          ctx.user.id,
          ctx.user.tenantId!,
          input.limit + input.offset,
          0
        );

        if (!notifications) {
          return {
            notifications: [],
            total: 0,
            unread: 0,
          };
        }

        // Filter by category
        const filtered = notifications.filter((n: any) => {
          const type = n.type?.toLowerCase() || "";
          switch (input.category) {
            case "compliance":
              return (
                type.includes("compliance") ||
                type.includes("violation") ||
                type.includes("regulatory")
              );
            case "payments":
              return (
                type.includes("payment") ||
                type.includes("invoice") ||
                type.includes("fee")
              );
            case "system":
              return (
                type.includes("system") ||
                type.includes("update") ||
                type.includes("alert")
              );
            case "messages":
              return (
                type.includes("message") ||
                type.includes("comment") ||
                type.includes("mention")
              );
            default:
              return false;
          }
        });

        // Apply pagination
        const paginated = filtered.slice(input.offset, input.offset + input.limit);
        const unread = filtered.filter((n: any) => !n.isRead).length;

        return {
          notifications: paginated,
          total: filtered.length,
          unread,
        };
      } catch (error) {
        console.error("[NotificationGrouping] Error fetching category notifications:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch category notifications",
        });
      }
    }),
};
