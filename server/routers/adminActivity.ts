import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { TRPCError } from '@trpc/server';

const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== 'admin') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next({ ctx });
});

export const adminActivityRouter = router({
  // Get activity logs with filters
  getActivityLogs: adminProcedure
    .input(
      z.object({
        skip: z.number().default(0),
        take: z.number().default(20),
        action: z.string().optional(),
        status: z.enum(['success', 'error']).optional(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      // Mock implementation
      const mockActivities = [
        {
          id: '1',
          admin: 'Admin User',
          action: 'Updated Rule',
          resource: 'Rule #42',
          timestamp: new Date(Date.now() - 3600000),
          changes: {
            before: { threshold: 80 },
            after: { threshold: 75 },
          },
          status: 'success' as const,
          ipAddress: '192.168.1.1',
        },
        {
          id: '2',
          admin: 'Admin User',
          action: 'Created User',
          resource: 'User: john@example.com',
          timestamp: new Date(Date.now() - 7200000),
          status: 'success' as const,
          ipAddress: '192.168.1.1',
        },
      ];

      let filtered = mockActivities;
      if (input.action) {
        filtered = filtered.filter((a) =>
          a.action.toLowerCase().includes(input.action!.toLowerCase())
        );
      }
      if (input.status) {
        filtered = filtered.filter((a) => a.status === input.status);
      }

      return {
        activities: filtered.slice(input.skip, input.skip + input.take),
        total: filtered.length,
      };
    }),

  // Log admin action
  logAction: adminProcedure
    .input(
      z.object({
        action: z.string(),
        resource: z.string(),
        changes: z.record(z.any()).optional(),
        status: z.enum(['success', 'error']),
        ipAddress: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Mock implementation - replace with actual database insert
      return {
        id: Date.now().toString(),
        admin: ctx.user.email,
        ...input,
        timestamp: new Date(),
      };
    }),

  // Get activity statistics
  getActivityStats: adminProcedure.query(async () => {
    return {
      totalActivities: 42,
      successCount: 40,
      errorCount: 2,
      activitiesThisMonth: 15,
      activitiesThisWeek: 8,
      topActions: [
        { action: 'Updated Rule', count: 12 },
        { action: 'Created User', count: 8 },
        { action: 'Deployed Rules', count: 5 },
      ],
    };
  }),

  // Export activity log as CSV
  exportActivityLog: adminProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      // Mock implementation
      return {
        data: 'Admin,Action,Resource,Timestamp,Status\nAdmin User,Updated Rule,Rule #42,2025-03-03T10:00:00Z,success',
        filename: `activity-log-${new Date().toISOString().split('T')[0]}.csv`,
      };
    }),

  // Get activity by date range
  getActivityByDateRange: adminProcedure
    .input(
      z.object({
        startDate: z.date(),
        endDate: z.date(),
      })
    )
    .query(async ({ input }) => {
      // Mock implementation
      return [
        {
          date: input.startDate,
          count: 5,
          successCount: 5,
          errorCount: 0,
        },
      ];
    }),

  // Get admin activity summary
  getAdminActivitySummary: adminProcedure
    .input(z.object({ adminId: z.string().optional() }))
    .query(async ({ input }) => {
      // Mock implementation
      return {
        totalActions: 42,
        successRate: 95.2,
        averageActionsPerDay: 2.1,
        lastActivityTime: new Date(),
        mostFrequentAction: 'Updated Rule',
      };
    }),

  // Delete activity log entry (admin only)
  deleteActivityLog: adminProcedure.input(z.string()).mutation(async ({ input }) => {
    return { success: true, deletedId: input };
  }),

  // Archive old activity logs
  archiveOldLogs: adminProcedure
    .input(z.object({ olderThanDays: z.number().default(90) }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        archivedCount: 120,
        message: `Archived ${120} activity logs older than ${input.olderThanDays} days`,
      };
    }),
});
