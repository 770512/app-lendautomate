import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import { db } from '../db';
import { ruleAuditLog } from '../../drizzle/schema';
import { TRPCError } from '@trpc/server';

/**
 * Rule Audit Log Router
 * 
 * Features:
 * - Track all rule changes (create, update, delete)
 * - Store before/after values
 * - Record admin user and timestamp
 * - Generate compliance reports
 */

export interface AuditLogEntry {
  id: string;
  ruleId: string;
  action: 'created' | 'updated' | 'deleted' | 'activated' | 'deactivated';
  adminId: string;
  adminName: string;
  beforeValues?: Record<string, any>;
  afterValues?: Record<string, any>;
  changeDescription: string;
  timestamp: Date;
}

export const ruleAuditLogRouter = router({
  /**
   * Log a rule change
   */
  logRuleChange: adminProcedure
    .input(
      z.object({
        ruleId: z.string(),
        action: z.enum(['created', 'updated', 'deleted', 'activated', 'deactivated']),
        beforeValues: z.record(z.any()).optional(),
        afterValues: z.record(z.any()).optional(),
        changeDescription: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const logId = `audit_${Date.now()}`;

        await db.insert(ruleAuditLog).values({
          id: logId,
          ruleId: input.ruleId,
          action: input.action,
          adminId: ctx.user?.id || 'system',
          adminName: ctx.user?.name || 'System',
          beforeValues: input.beforeValues ? JSON.stringify(input.beforeValues) : null,
          afterValues: input.afterValues ? JSON.stringify(input.afterValues) : null,
          changeDescription: input.changeDescription,
          timestamp: new Date(),
        });

        console.log(`[Audit Log] Rule change logged: ${input.ruleId} - ${input.action}`);

        return {
          success: true,
          logId,
        };
      } catch (error) {
        console.error('[Audit Log] Error logging change:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to log rule change',
        });
      }
    }),

  /**
   * Get audit log for a specific rule
   */
  getRuleAuditLog: protectedProcedure
    .input(
      z.object({
        ruleId: z.string(),
        limit: z.number().default(100),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      try {
        const logs = await db.query.ruleAuditLog.findMany({
          where: (logs, { eq }) => eq(logs.ruleId, input.ruleId),
          orderBy: (logs, { desc }) => [desc(logs.timestamp)],
          limit: input.limit,
          offset: input.offset,
        });

        return {
          success: true,
          logs: logs.map((l) => ({
            id: l.id,
            ruleId: l.ruleId,
            action: l.action,
            adminId: l.adminId,
            adminName: l.adminName,
            beforeValues: l.beforeValues ? JSON.parse(l.beforeValues) : null,
            afterValues: l.afterValues ? JSON.parse(l.afterValues) : null,
            changeDescription: l.changeDescription,
            timestamp: l.timestamp,
          })),
        };
      } catch (error) {
        console.error('[Audit Log] Error getting audit log:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get audit log',
        });
      }
    }),

  /**
   * Get all audit logs with filtering
   */
  getAllAuditLogs: protectedProcedure
    .input(
      z.object({
        action: z.enum(['created', 'updated', 'deleted', 'activated', 'deactivated']).optional(),
        adminId: z.string().optional(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
        limit: z.number().default(500),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input }) => {
      try {
        const logs = await db.query.ruleAuditLog.findMany({
          where: (logs, { and, eq, gte, lte }) =>
            and(
              input.action ? eq(logs.action, input.action) : undefined,
              input.adminId ? eq(logs.adminId, input.adminId) : undefined,
              input.startDate ? gte(logs.timestamp, input.startDate) : undefined,
              input.endDate ? lte(logs.timestamp, input.endDate) : undefined
            ),
          orderBy: (logs, { desc }) => [desc(logs.timestamp)],
          limit: input.limit,
          offset: input.offset,
        });

        return {
          success: true,
          logs: logs.map((l) => ({
            id: l.id,
            ruleId: l.ruleId,
            action: l.action,
            adminId: l.adminId,
            adminName: l.adminName,
            changeDescription: l.changeDescription,
            timestamp: l.timestamp,
          })),
        };
      } catch (error) {
        console.error('[Audit Log] Error getting all logs:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get audit logs',
        });
      }
    }),

  /**
   * Get audit log statistics
   */
  getAuditStats: protectedProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const logs = await db.query.ruleAuditLog.findMany(
          input.startDate || input.endDate
            ? {
                where: (logs, { and, gte, lte }) =>
                  and(
                    input.startDate ? gte(logs.timestamp, input.startDate) : undefined,
                    input.endDate ? lte(logs.timestamp, input.endDate) : undefined
                  ),
              }
            : {}
        );

        const stats = {
          total: logs.length,
          byAction: {
            created: logs.filter((l) => l.action === 'created').length,
            updated: logs.filter((l) => l.action === 'updated').length,
            deleted: logs.filter((l) => l.action === 'deleted').length,
            activated: logs.filter((l) => l.action === 'activated').length,
            deactivated: logs.filter((l) => l.action === 'deactivated').length,
          },
          byAdmin: {} as Record<string, number>,
          uniqueAdmins: new Set<string>(),
          uniqueRules: new Set<string>(),
        };

        logs.forEach((log) => {
          stats.byAdmin[log.adminName] = (stats.byAdmin[log.adminName] || 0) + 1;
          stats.uniqueAdmins.add(log.adminId);
          stats.uniqueRules.add(log.ruleId);
        });

        return {
          success: true,
          stats: {
            total: stats.total,
            byAction: stats.byAction,
            byAdmin: stats.byAdmin,
            uniqueAdmins: stats.uniqueAdmins.size,
            uniqueRules: stats.uniqueRules.size,
          },
        };
      } catch (error) {
        console.error('[Audit Log] Error getting stats:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get audit stats',
        });
      }
    }),

  /**
   * Export audit log as CSV
   */
  exportAuditLog: protectedProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const logs = await db.query.ruleAuditLog.findMany(
          input.startDate || input.endDate
            ? {
                where: (logs, { and, gte, lte }) =>
                  and(
                    input.startDate ? gte(logs.timestamp, input.startDate) : undefined,
                    input.endDate ? lte(logs.timestamp, input.endDate) : undefined
                  ),
              }
            : {}
        );

        // Generate CSV
        const headers = [
          'Timestamp',
          'Rule ID',
          'Action',
          'Admin',
          'Description',
          'Before Values',
          'After Values',
        ];

        const rows = logs.map((l) => [
          l.timestamp.toISOString(),
          l.ruleId,
          l.action,
          l.adminName,
          l.changeDescription,
          l.beforeValues || '',
          l.afterValues || '',
        ]);

        const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

        return {
          success: true,
          csv,
          filename: `rule-audit-log-${new Date().toISOString().split('T')[0]}.csv`,
        };
      } catch (error) {
        console.error('[Audit Log] Error exporting:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to export audit log',
        });
      }
    }),

  /**
   * Get rule change history (before/after comparison)
   */
  getRuleChangeHistory: protectedProcedure
    .input(z.object({ ruleId: z.string() }))
    .query(async ({ input }) => {
      try {
        const logs = await db.query.ruleAuditLog.findMany({
          where: (logs, { eq }) => eq(logs.ruleId, input.ruleId),
          orderBy: (logs, { asc }) => [asc(logs.timestamp)],
        });

        const history = logs.map((l) => ({
          timestamp: l.timestamp,
          action: l.action,
          admin: l.adminName,
          description: l.changeDescription,
          changes: {
            before: l.beforeValues ? JSON.parse(l.beforeValues) : null,
            after: l.afterValues ? JSON.parse(l.afterValues) : null,
          },
        }));

        return {
          success: true,
          history,
          totalChanges: history.length,
        };
      } catch (error) {
        console.error('[Audit Log] Error getting change history:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get change history',
        });
      }
    }),

  /**
   * Get admin activity summary
   */
  getAdminActivity: protectedProcedure
    .input(
      z.object({
        days: z.number().default(30),
      })
    )
    .query(async ({ input }) => {
      try {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - input.days);

        const logs = await db.query.ruleAuditLog.findMany({
          where: (logs, { gte }) => gte(logs.timestamp, startDate),
        });

        const activity: Record<
          string,
          {
            name: string;
            total: number;
            byAction: Record<string, number>;
          }
        > = {};

        logs.forEach((log) => {
          if (!activity[log.adminId]) {
            activity[log.adminId] = {
              name: log.adminName,
              total: 0,
              byAction: {},
            };
          }
          activity[log.adminId].total++;
          activity[log.adminId].byAction[log.action] =
            (activity[log.adminId].byAction[log.action] || 0) + 1;
        });

        return {
          success: true,
          activity: Object.values(activity).sort((a, b) => b.total - a.total),
        };
      } catch (error) {
        console.error('[Audit Log] Error getting admin activity:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get admin activity',
        });
      }
    }),
});
