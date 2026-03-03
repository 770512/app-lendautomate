import { publicProcedure, protectedProcedure, adminProcedure } from '../_core/trpc';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

export const notificationCenterRouter = {
  // Get user notifications
  getNotifications: protectedProcedure
    .input(z.object({ limit: z.number().default(20), offset: z.number().default(0) }))
    .query(async ({ input }) => {
      return {
        total: 45,
        notifications: [
          {
            id: 'notif-001',
            type: 'violation_alert',
            title: 'Critical Compliance Violation',
            message: 'TRID disclosure missing on loan #12345',
            severity: 'critical',
            timestamp: '2026-03-03T10:30:00Z',
            read: false,
            actionUrl: '/violations/12345',
            channel: 'in-app',
          },
          {
            id: 'notif-002',
            type: 'regulatory_update',
            title: 'New CFPB Guidance Released',
            message: 'CFPB published new guidance on fair lending practices',
            severity: 'medium',
            timestamp: '2026-03-02T14:00:00Z',
            read: false,
            actionUrl: '/regulatory-updates',
            channel: 'email',
          },
          {
            id: 'notif-003',
            type: 'deadline_reminder',
            title: 'Filing Deadline Approaching',
            message: 'OCC quarterly report due in 5 days',
            severity: 'high',
            timestamp: '2026-03-01T09:00:00Z',
            read: true,
            actionUrl: '/deadlines',
            channel: 'sms',
          },
        ],
      };
    }),

  // Get notification preferences
  getNotificationPreferences: protectedProcedure.query(async () => {
    return {
      userId: 'user-123',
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
      quietHours: {
        enabled: true,
        startTime: '18:00',
        endTime: '08:00',
        timezone: 'America/New_York',
      },
    };
  }),

  // Update notification preferences
  updateNotificationPreferences: protectedProcedure
    .input(
      z.object({
        channels: z.record(z.object({ enabled: z.boolean(), quiet: z.boolean() })).optional(),
        notificationTypes: z.record(z.object({ enabled: z.boolean() })).optional(),
        quietHours: z.object({ enabled: z.boolean(), startTime: z.string(), endTime: z.string() }).optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        message: 'Notification preferences updated',
        updatedAt: new Date().toISOString(),
      };
    }),

  // Mark notification as read
  markAsRead: protectedProcedure
    .input(z.object({ notificationId: z.string() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        notificationId: input.notificationId,
        readAt: new Date().toISOString(),
      };
    }),

  // Mark all notifications as read
  markAllAsRead: protectedProcedure.mutation(async () => {
    return {
      success: true,
      markedCount: 12,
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
  getNotificationStatistics: protectedProcedure.query(async () => {
    return {
      unreadCount: 12,
      totalCount: 45,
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
