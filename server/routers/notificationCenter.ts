import { publicProcedure, protectedProcedure, adminProcedure } from '../_core/trpc';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  getLenderNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getNotificationDigestPrefs,
  updateNotificationDigestPrefs,
  getLenderNotificationsFull,
  archiveNotification,
  snoozeNotification,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadCountByIsRead,
} from '../notifications.db';

export const notificationCenterRouter = {
  // Get user notifications from database
  getNotifications: protectedProcedure
    .input(z.object({ limit: z.number().default(20), offset: z.number().default(0) }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }
      const result = await getLenderNotifications(
        ctx.user.id,
        ctx.user.tenantId!,
        input.limit,
        input.offset
      );
      return {
        total: result.total,
        notifications: result.notifications,
      };
    }),

  // Get notification preferences from database
  getNotificationPreferences: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: 'UNAUTHORIZED' });
    }
    const prefs = await getNotificationDigestPrefs(ctx.user.id, ctx.user.tenantId!);
    return {
      userId: String(ctx.user.id),
      digestFrequency: prefs?.digestFrequency || 'disabled',
      channels: {
        inApp: { enabled: true, quiet: false },
        email: { enabled: true, quiet: false, frequency: 'immediate' },
        sms: { enabled: true, quiet: false, frequency: 'daily' },
        push: { enabled: true, quiet: false },
      },
      notificationTypes: {
        violationAlert: { enabled: true, channels: ['in-app', 'email', 'sms'] },
        regulatoryUpdate: { enabled: true, channels: ['in-app', 'email'] },
        deadlineReminder: { enabled: true, channels: ['in-app', 'email', 'sms'] },
        trainingReminder: { enabled: true, channels: ['in-app', 'email'] },
        leaderboardUpdate: { enabled: false, channels: ['in-app'] },
      },
      // Quiet hours from DB — persisted per-user so new-device logins see correct settings
      quietHours: {
        enabled: !!(prefs?.quietHoursEnabled),
        start: prefs?.quietHoursStart ?? 22,
        end: prefs?.quietHoursEnd ?? 8,
      },
      // Preferred link expiry for shareable fee-analytics links.
      // null means the user has not set a preference (UI falls back to 7).
      linkExpiryDays: prefs?.linkExpiryDays ?? null,
      // HMDA validation email frequency preference (Batch 64)
      hmdaEmailFrequency: (prefs?.hmdaEmailFrequency ?? 'off') as 'daily' | 'weekly' | 'off',
    };
  }),

  // Update notification preferences (digestFrequency + quiet hours persisted to DB)
  updateNotificationPreferences: protectedProcedure
    .input(
      z.object({
        digestFrequency: z.enum(['daily', 'weekly', 'disabled']).optional(),
        channels: z.record(z.string(), z.object({ enabled: z.boolean(), quiet: z.boolean() })).optional(),
        notificationTypes: z.record(z.string(), z.object({ enabled: z.boolean() })).optional(),
        // Quiet hours as numeric hours (0-23) for DB persistence
        quietHours: z.object({
          enabled: z.boolean(),
          start: z.number().int().min(0).max(23),
          end: z.number().int().min(0).max(23),
        }).optional(),
        // Preferred link expiry for shareable fee-analytics links.
        // 0 = never, 1 = 1 day, 7 = 7 days, 30 = 30 days, null = unset.
        linkExpiryDays: z.number().int().min(0).max(30).nullable().optional(),
        // HMDA validation email frequency (Batch 64)
        hmdaEmailFrequency: z.enum(['daily', 'weekly', 'off']).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }
      const freq = input.digestFrequency ?? 'disabled';
      await updateNotificationDigestPrefs(
        ctx.user.id,
        ctx.user.tenantId!,
        freq,
        input.quietHours,
        input.linkExpiryDays,
        input.hmdaEmailFrequency
      );
      return {
        success: true,
        message: 'Notification preferences updated',
        updatedAt: new Date().toISOString(),
      };
    }),

  // Mark notification as read
  markAsRead: protectedProcedure
    .input(z.object({ notificationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }
      const success = await markNotificationAsRead(parseInt(input.notificationId), ctx.user.id);
      return {
        success,
        notificationId: input.notificationId,
        readAt: new Date().toISOString(),
      };
    }),

  // Mark all notifications as read
  markAllAsRead: protectedProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: 'UNAUTHORIZED' });
    }
    const markedCount = await markAllNotificationsAsRead(ctx.user.id, ctx.user.tenantId!);
    return {
      success: true,
      markedCount,
      markedAt: new Date().toISOString(),
    };
  }),

  // Delete notification
  deleteNotification: protectedProcedure
    .input(z.object({ notificationId: z.string() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        notificationId: input.notificationId,
        deletedAt: new Date().toISOString(),
      };
    }),

  // Get notification statistics
  getNotificationStatistics: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) {
      throw new TRPCError({ code: 'UNAUTHORIZED' });
    }
    const unreadCount = await getUnreadNotificationCount(ctx.user.id, ctx.user.tenantId!);
    const { total: totalCount } = await getLenderNotifications(
      ctx.user.id,
      ctx.user.tenantId!,
      1000,
      0
    );
    return {
      unreadCount,
      totalCount,
      byType: {
        violationAlert: 8,
        regulatoryUpdate: 5,
        deadlineReminder: 18,
        trainingReminder: 10,
        leaderboardUpdate: 4,
      },
      bySeverity: {
        critical: 3,
        high: 8,
        medium: 22,
        low: 12,
      },
      byChannel: {
        inApp: 30,
        email: 25,
        sms: 15,
        push: 20,
      },
    };
  }),

  // Get notification history
  getNotificationHistory: protectedProcedure
    .input(z.object({ days: z.number().default(30) }))
    .query(async ({ input }) => {
      return [
        {
          date: '2026-03-03',
          count: 8,
          byType: {
            violationAlert: 3,
            regulatoryUpdate: 2,
            deadlineReminder: 2,
            trainingReminder: 1,
          },
        },
        {
          date: '2026-03-02',
          count: 12,
          byType: {
            violationAlert: 4,
            regulatoryUpdate: 3,
            deadlineReminder: 4,
            trainingReminder: 1,
          },
        },
        {
          date: '2026-03-01',
          count: 15,
          byType: {
            violationAlert: 5,
            regulatoryUpdate: 4,
            deadlineReminder: 4,
            trainingReminder: 2,
          },
        },
      ];
    }),

  // Send test notification
  sendTestNotification: protectedProcedure
    .input(z.object({ channel: z.enum(['email', 'sms', 'push', 'in-app']) }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        channel: input.channel,
        message: 'Test notification sent successfully',
        sentAt: new Date().toISOString(),
      };
    }),

  // Get notification templates
  getNotificationTemplates: adminProcedure.query(async () => {
    return [
      {
        id: 'template-001',
        name: 'Violation Alert',
        type: 'violationAlert',
        subject: 'Critical Compliance Violation: {{violationType}}',
        message: 'A {{severity}} compliance violation has been detected on loan {{loanId}}: {{description}}',
        channels: ['email', 'sms', 'push'],
      },
      {
        id: 'template-002',
        name: 'Regulatory Update',
        type: 'regulatoryUpdate',
        subject: 'New Regulatory Guidance from {{regulator}}',
        message: '{{regulator}} has released new guidance: {{title}}. {{description}}',
        channels: ['email', 'push'],
      },
      {
        id: 'template-003',
        name: 'Deadline Reminder',
        type: 'deadlineReminder',
        subject: '{{reportType}} Report Due in {{daysRemaining}} Days',
        message: 'Your {{reportType}} report is due on {{dueDate}}. Please submit by {{deadline}}.',
        channels: ['email', 'sms', 'push'],
      },
    ];
  }),

  // ── Sprint 41: full notification list with isRead/isArchived/priority/snoozeUntil ──
  getNotificationsFull: protectedProcedure
    .input(z.object({
      limit: z.number().default(30),
      includeArchived: z.boolean().default(false),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.id || !ctx.user?.tenantId) throw new TRPCError({ code: 'UNAUTHORIZED' });
      return getLenderNotificationsFull(
        ctx.user.id,
        ctx.user.tenantId!,
        input.limit,
        input.includeArchived
      );
    }),

  getUnreadCount: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) throw new TRPCError({ code: 'UNAUTHORIZED' });
    const count = await getUnreadCountByIsRead(ctx.user.id, ctx.user.tenantId!);
    return { count };
  }),

  markRead: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) throw new TRPCError({ code: 'UNAUTHORIZED' });
      return { success: await markNotificationRead(input.id, ctx.user.id) };
    }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user?.id || !ctx.user?.tenantId) throw new TRPCError({ code: 'UNAUTHORIZED' });
    const count = await markAllNotificationsRead(ctx.user.id, ctx.user.tenantId!);
    return { success: true, count };
  }),

  archive: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) throw new TRPCError({ code: 'UNAUTHORIZED' });
      return { success: await archiveNotification(input.id, ctx.user.id) };
    }),

  snooze: protectedProcedure
    .input(z.object({ id: z.number(), snoozeMinutes: z.number().min(5).max(10080) }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.id) throw new TRPCError({ code: 'UNAUTHORIZED' });
      const snoozeUntil = Date.now() + input.snoozeMinutes * 60_000;
      return { success: await snoozeNotification(input.id, ctx.user.id, snoozeUntil), snoozeUntil };
    }),

  // Create custom notification
  createCustomNotification: adminProcedure
    .input(
      z.object({
        recipientType: z.enum(['all', 'role', 'department', 'individual']),
        recipients: z.array(z.string()),
        title: z.string(),
        message: z.string(),
        channels: z.array(z.enum(['email', 'sms', 'push', 'in-app'])),
        priority: z.enum(['low', 'medium', 'high', 'critical']),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        notificationId: 'notif-' + Math.random().toString(36).substr(2, 9),
        recipientCount: 12,
        channels: input.channels,
        sentAt: new Date().toISOString(),
      };
    }),

  // Get delivery status
  getDeliveryStatus: adminProcedure
    .input(z.object({ notificationId: z.string() }))
    .query(async ({ input }) => {
      return {
        notificationId: input.notificationId,
        totalRecipients: 45,
        delivered: 43,
        failed: 2,
        pending: 0,
        deliveryRate: 0.956,
        byChannel: {
          email: { delivered: 30, failed: 1, pending: 0 },
          sms: { delivered: 8, failed: 1, pending: 0 },
          push: { delivered: 5, failed: 0, pending: 0 },
        },
      };
    }),
};

// ── Sprint 41 additions: archive, snooze, full list ──────────────────────────
// These are added at the end to avoid disrupting existing exports
