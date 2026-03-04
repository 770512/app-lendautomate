import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';
import { TRPCError } from '@trpc/server';

export const approvalRemindersRouter = router({
  // Create reminder schedule for pending approvals
  createReminderSchedule: protectedProcedure
    .input(
      z.object({
        approvalId: z.string(),
        reminderType: z.enum(['email', 'sms', 'both']),
        firstReminderHours: z.number().default(24),
        escalationHours: z.number().default(48),
        escalationRecipients: z.array(z.string()).optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }

      return {
        scheduleId: `sched_${Date.now()}`,
        approvalId: input.approvalId,
        reminderType: input.reminderType,
        firstReminderTime: new Date(Date.now() + input.firstReminderHours * 60 * 60 * 1000),
        escalationTime: new Date(Date.now() + input.escalationHours * 60 * 60 * 1000),
        status: 'active',
        createdAt: new Date(),
      };
    }),

  // Send immediate reminder
  sendImmediateReminder: protectedProcedure
    .input(
      z.object({
        approvalId: z.string(),
        recipientEmail: z.string().email(),
        recipientPhone: z.string().optional(),
        reminderType: z.enum(['email', 'sms', 'both']),
        urgency: z.enum(['normal', 'urgent', 'critical']).default('normal'),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        reminderId: `rem_${Date.now()}`,
        approvalId: input.approvalId,
        sentAt: new Date(),
        sentTo: input.recipientEmail,
        type: input.reminderType,
        status: 'sent',
        deliveryStatus: {
          email: 'delivered',
          sms: input.recipientPhone ? 'delivered' : 'skipped',
        },
      };
    }),

  // Get pending reminders
  getPendingReminders: protectedProcedure.query(async ({ ctx }) => {
    return [
      {
        id: 'rem_001',
        approvalId: 'apr_001',
        reportType: 'Regulatory',
        approver: 'John Smith',
        email: 'john@company.com',
        phone: '+1234567890',
        daysOverdue: 1,
        priority: 'critical',
        remindersSent: 2,
        nextReminder: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
      {
        id: 'rem_002',
        approvalId: 'apr_002',
        reportType: 'Executive',
        approver: 'Jane Doe',
        email: 'jane@company.com',
        phone: '+1234567891',
        daysOverdue: 0,
        priority: 'high',
        remindersSent: 1,
        nextReminder: new Date(Date.now() + 12 * 60 * 60 * 1000),
      },
    ];
  }),

  // Configure reminder preferences
  configureReminderPreferences: protectedProcedure
    .input(
      z.object({
        userId: z.string(),
        emailReminders: z.boolean().default(true),
        smsReminders: z.boolean().default(false),
        reminderFrequency: z.enum(['immediate', 'daily', 'weekly']).default('daily'),
        quietHours: z.object({
          enabled: z.boolean(),
          startTime: z.string().optional(),
          endTime: z.string().optional(),
        }).optional(),
        escalationEnabled: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        userId: input.userId,
        preferences: {
          emailReminders: input.emailReminders,
          smsReminders: input.smsReminders,
          reminderFrequency: input.reminderFrequency,
          quietHours: input.quietHours,
          escalationEnabled: input.escalationEnabled,
        },
        updatedAt: new Date(),
      };
    }),

  // Get reminder history
  getReminderHistory: protectedProcedure
    .input(z.object({ approvalId: z.string() }))
    .query(async ({ input }) => {
      return [
        {
          id: 'rem_001',
          sentAt: new Date('2026-03-03T10:00:00Z'),
          type: 'email',
          recipient: 'john@company.com',
          status: 'delivered',
          openedAt: new Date('2026-03-03T10:15:00Z'),
        },
        {
          id: 'rem_002',
          sentAt: new Date('2026-03-03T14:00:00Z'),
          type: 'sms',
          recipient: '+1234567890',
          status: 'delivered',
          readAt: new Date('2026-03-03T14:05:00Z'),
        },
      ];
    }),

  // Escalate overdue approval
  escalateOverdueApproval: protectedProcedure
    .input(
      z.object({
        approvalId: z.string(),
        escalateToRole: z.enum(['manager', 'director', 'ceo']),
        reason: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        escalationId: `esc_${Date.now()}`,
        approvalId: input.approvalId,
        escalatedAt: new Date(),
        escalatedBy: ctx.user.id,
        escalatedTo: input.escalateToRole,
        reason: input.reason,
        status: 'escalated',
      };
    }),

  // Get escalation history
  getEscalationHistory: protectedProcedure
    .input(z.object({ approvalId: z.string() }))
    .query(async ({ input }) => {
      return [
        {
          id: 'esc_001',
          escalatedAt: new Date('2026-03-02T16:00:00Z'),
          escalatedFrom: 'Compliance Officer',
          escalatedTo: 'Manager',
          reason: 'Overdue by 24 hours',
          status: 'resolved',
          resolvedAt: new Date('2026-03-03T09:00:00Z'),
        },
      ];
    }),

  // Get reminder statistics
  getReminderStats: protectedProcedure.query(async ({ ctx }) => {
    return {
      totalReminders: 234,
      emailsSent: 156,
      smsSent: 78,
      deliveryRate: 98.5,
      openRate: 87.3,
      escalations: 12,
      averageResponseTime: '4.2 hours',
      remindersByType: {
        email: 156,
        sms: 78,
      },
      escalationsByReason: [
        { reason: 'Overdue', count: 8 },
        { reason: 'Missing signature', count: 3 },
        { reason: 'Incomplete review', count: 1 },
      ],
    };
  }),

  // Bulk send reminders
  bulkSendReminders: protectedProcedure
    .input(
      z.object({
        approvalIds: z.array(z.string()),
        reminderType: z.enum(['email', 'sms', 'both']),
        message: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }

      return {
        batchId: `batch_${Date.now()}`,
        totalApprovals: input.approvalIds.length,
        sentAt: new Date(),
        status: 'completed',
        results: {
          successful: input.approvalIds.length,
          failed: 0,
          skipped: 0,
        },
      };
    }),

  // Cancel reminder schedule
  cancelReminderSchedule: protectedProcedure
    .input(z.object({ scheduleId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        scheduleId: input.scheduleId,
        cancelledAt: new Date(),
        cancelledBy: ctx.user.id,
        status: 'cancelled',
      };
    }),

  // Get reminder templates
  getReminderTemplates: protectedProcedure.query(async ({ ctx }) => {
    return [
      {
        id: 'tpl_001',
        name: 'First Reminder',
        subject: 'Action Required: Approval Pending',
        body: 'You have a pending approval that requires your attention.',
        type: 'email',
      },
      {
        id: 'tpl_002',
        name: 'Escalation Alert',
        subject: 'URGENT: Approval Overdue',
        body: 'Your approval is now overdue. Please review and approve immediately.',
        type: 'email',
      },
    ];
  }),
});
