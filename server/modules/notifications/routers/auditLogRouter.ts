/**
 * Audit Log tRPC Router
 * Provides access to audit logs for users and admins
 */

import { router, protectedProcedure, adminProcedure } from "../../../_core/trpc";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  getUserAuditLogs,
  getAuditLogsByType,
  getAuditLogsForDateRange,
  exportAuditLogsToCSV,
  getAuditLogStatistics,
  countAuditLogs,
} from "../audit/auditLog.db";
import { getDb, requireDb } from "../../../db";
import { tenantSettings } from "../../../../drizzle/schema";

/**
 * Audit log router
 */
export const auditLogRouter = router({
  /**
   * Get user's own audit logs
   */
  getUserAuditLogs: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(1000).default(100),
        offset: z.number().min(0).default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const logs = await getUserAuditLogs(ctx.user.id, input.limit, input.offset);

        return {
          success: true,
          logs,
          count: logs.length,
        };
      } catch (error) {
        console.error("[AuditLogRouter] Error getting user audit logs:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Failed to get audit logs",
          logs: [],
          count: 0,
        };
      }
    }),

  /**
   * Export user's audit logs to CSV
   */
  exportUserAuditLogs: protectedProcedure.query(async ({ ctx }) => {
    try {
      const csv = await exportAuditLogsToCSV(ctx.user.id);

      return {
        success: true,
        csv,
        filename: `audit-logs-${ctx.user.id}-${new Date().toISOString().split("T")[0]}.csv`,
      };
    } catch (error) {
      console.error("[AuditLogRouter] Error exporting audit logs:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to export audit logs",
        csv: "",
        filename: "",
      };
    }
  }),

  /**
   * Admin: Get all audit logs by type
   */
  getAuditLogsByType: adminProcedure
    .input(
      z.object({
        type: z.enum([
          "preference_change",
          "delivery_attempt",
          "bounce_received",
          "complaint_received",
          "channel_disabled",
          "channel_enabled",
          "digest_sent",
          "digest_failed",
          "snooze_applied",
          "snooze_expired",
          "test_email_sent",
          "preference_reset",
        ]),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        limit: z.number().min(1).max(1000).default(100),
      })
    )
    .query(async ({ input }) => {
      try {
        const startDate = input.startDate ? new Date(input.startDate) : undefined;
        const endDate = input.endDate ? new Date(input.endDate) : undefined;

        const logs = await getAuditLogsByType(input.type, startDate, endDate, input.limit);

        return {
          success: true,
          logs,
          count: logs.length,
        };
      } catch (error) {
        console.error("[AuditLogRouter] Error getting audit logs by type:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Failed to get audit logs",
          logs: [],
          count: 0,
        };
      }
    }),

  /**
   * Admin: Get audit logs for date range
   */
  getAuditLogsForDateRange: adminProcedure
    .input(
      z.object({
        startDate: z.string(),
        endDate: z.string(),
        userId: z.string().optional(),
        limit: z.number().min(1).max(1000).default(100),
      })
    )
    .query(async ({ input }) => {
      try {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);

        const logs = await getAuditLogsForDateRange(
          startDate,
          endDate,
          input.userId,
          input.limit
        );

        return {
          success: true,
          logs,
          count: logs.length,
        };
      } catch (error) {
        console.error("[AuditLogRouter] Error getting audit logs for date range:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Failed to get audit logs",
          logs: [],
          count: 0,
        };
      }
    }),

  /**
   * Admin: Get audit log statistics
   */
  getAuditLogStatistics: adminProcedure
    .input(
      z.object({
        days: z.number().min(1).max(365).default(7),
      })
    )
    .query(async ({ input }) => {
      try {
        const stats = await getAuditLogStatistics(input.days);

        return {
          success: true,
          stats,
        };
      } catch (error) {
        console.error("[AuditLogRouter] Error getting audit log statistics:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Failed to get statistics",
          stats: null,
        };
      }
    }),

  /**
   * Admin: Export all audit logs to CSV — respects all active filters
   * (type, searchQuery, startDate, endDate) so compliance exports are complete.
   */
  exportAllAuditLogs: adminProcedure
    .input(
      z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        type: z.string().optional(),        // filter by log type ("all" or specific type)
        searchQuery: z.string().optional(), // free-text search across userId/action/details
        cursor: z.number().optional(),      // cursor-based pagination: start after this auditLog id
        offset: z.number().optional(),      // alternative offset for pagination
        afterId: z.number().optional(),     // alias for cursor
      })
    )
    .mutation(async ({ input }) => {
      try {
        const startDate = input.startDate ? new Date(input.startDate) : undefined;
        const endDate = input.endDate ? new Date(input.endDate) : undefined;
        const typeFilter = input.type && input.type !== "all" ? input.type : undefined;
        const searchFilter = input.searchQuery?.trim() || undefined;
        const cursorId = input.cursor ?? input.afterId ?? input.offset;

        const csv = await exportAuditLogsToCSV(
          undefined,
          startDate,
          endDate,
          typeFilter,
          searchFilter,
          cursorId,
        );

        const typeLabel = typeFilter ? `-${typeFilter}` : "";
        return {
          success: true,
          csv,
          filename: `audit-logs${typeLabel}-${new Date().toISOString().split("T")[0]}.csv`,
        };
      } catch (error) {
        console.error("[AuditLogRouter] Error exporting all audit logs:", error);
        return {
          success: false,
          error: error instanceof Error ? error.message : "Failed to export audit logs",
          csv: "",
          filename: "",
        };
      }
    }),

  /**
   * Admin: Get estimated record count for the current filter combination.
   * Used to show a badge next to the Export CSV button.
   */
  getAuditLogCount: adminProcedure
    .input(
      z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        type: z.string().optional(),
        searchQuery: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const startDate = input.startDate ? new Date(input.startDate) : undefined;
        const endDate = input.endDate ? new Date(input.endDate) : undefined;
        const count = await countAuditLogs(
          startDate,
          endDate,
          input.type && input.type !== "all" ? input.type : undefined,
          input.searchQuery?.trim() || undefined,
        );
        return { count };
      } catch (error) {
        console.error("[AuditLogRouter] Error counting audit logs:", error);
        return { count: 0 };
      }
    }),

  /**
   * Admin: Update the audit log retention period (auditLogRetentionDays) for the current tenant.
   */
  updateAuditLogRetentionDays: adminProcedure
    .input(
      z.object({
        tenantId: z.number(),
        auditLogRetentionDays: z.number().int().min(1).max(3650),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const db = await requireDb();
        await db
          .update(tenantSettings)
          .set({ auditLogRetentionDays: input.auditLogRetentionDays })
          .where(eq(tenantSettings.tenantId, input.tenantId));
        return { success: true };
      } catch (error) {
        console.error("[AuditLogRouter] Error updating retention days:", error);
        return { success: false };
      }
    }),
});
