import { protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';

export const regulatoryDeadlineCalendarRouter = {
  // Get calendar events
  getCalendarEvents: protectedProcedure
    .input(
      z.object({
        startDate: z.string(),
        endDate: z.string(),
        filters: z.object({ regulator: z.string().optional(), reportType: z.string().optional() }).optional(),
      })
    )
    .query(async ({ input }) => {
      return [
        {
          id: 'event-001',
          title: 'CFPB Monthly Report Due',
          reportType: 'CFPB',
          regulator: 'CFPB',
          dueDate: '2026-04-01',
          reminderDate: '2026-03-25',
          description: 'Monthly compliance report submission to CFPB',
          priority: 'high',
          status: 'pending',
          submissionMethod: 'API',
          estimatedHours: 4,
        },
        {
          id: 'event-002',
          title: 'OCC Quarterly Report Due',
          reportType: 'OCC',
          regulator: 'OCC',
          dueDate: '2026-04-15',
          reminderDate: '2026-04-01',
          description: 'Quarterly compliance report to Office of the Comptroller of the Currency',
          priority: 'critical',
          status: 'pending',
          submissionMethod: 'Portal',
          estimatedHours: 8,
        },
        {
          id: 'event-003',
          title: 'State Regulator Filing',
          reportType: 'State',
          regulator: 'State Banking Commission',
          dueDate: '2026-05-01',
          reminderDate: '2026-04-15',
          description: 'State-level compliance filing',
          priority: 'medium',
          status: 'pending',
          submissionMethod: 'Email',
          estimatedHours: 6,
        },
      ];
    }),

  // Get upcoming deadlines
  getUpcomingDeadlines: protectedProcedure
    .input(z.object({ daysAhead: z.number().default(30) }))
    .query(async ({ input }) => {
      return [
        {
          id: 'deadline-001',
          title: 'CFPB Monthly Report',
          dueDate: '2026-04-01',
          daysRemaining: 29,
          priority: 'high',
          status: 'on-track',
          preparedPercentage: 45,
        },
        {
          id: 'deadline-002',
          title: 'OCC Quarterly Report',
          dueDate: '2026-04-15',
          daysRemaining: 43,
          priority: 'critical',
          status: 'on-track',
          preparedPercentage: 20,
        },
        {
          id: 'deadline-003',
          title: 'Training Certification Renewal',
          dueDate: '2026-03-20',
          daysRemaining: 17,
          priority: 'high',
          status: 'at-risk',
          preparedPercentage: 60,
        },
      ];
    }),

  // Create calendar event
  createCalendarEvent: adminProcedure
    .input(
      z.object({
        title: z.string(),
        reportType: z.string(),
        regulator: z.string(),
        dueDate: z.string(),
        reminderDate: z.string(),
        description: z.string(),
        priority: z.enum(['low', 'medium', 'high', 'critical']),
        submissionMethod: z.enum(['API', 'Portal', 'Email', 'Manual']),
        estimatedHours: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        eventId: 'event-' + Math.random().toString(36).substr(2, 9),
        title: input.title,
        dueDate: input.dueDate,
        createdAt: new Date().toISOString(),
      };
    }),

  // Update calendar event
  updateCalendarEvent: adminProcedure
    .input(
      z.object({
        eventId: z.string(),
        title: z.string().optional(),
        dueDate: z.string().optional(),
        reminderDate: z.string().optional(),
        status: z.enum(['pending', 'in-progress', 'completed', 'submitted']).optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        eventId: input.eventId,
        updatedAt: new Date().toISOString(),
      };
    }),

  // Get deadline statistics
  getDeadlineStatistics: protectedProcedure.query(async () => {
    return {
      totalDeadlines: 24,
      upcomingDeadlines: 8,
      completedDeadlines: 12,
      overdueDeadlines: 0,
      atRiskDeadlines: 2,
      onTrackDeadlines: 6,
      byRegulator: {
        CFPB: 12,
        OCC: 8,
        State: 4,
      },
      complianceRate: 0.95,
    };
  }),

  // Get deadline preparation status
  getDeadlinePreparationStatus: protectedProcedure
    .input(z.object({ eventId: z.string() }))
    .query(async ({ input }) => {
      return {
        eventId: input.eventId,
        title: 'CFPB Monthly Report',
        dueDate: '2026-04-01',
        overallProgress: 45,
        tasks: [
          {
            id: 'task-001',
            name: 'Data Collection',
            status: 'completed',
            progress: 100,
            dueDate: '2026-03-25',
          },
          {
            id: 'task-002',
            name: 'Data Validation',
            status: 'in-progress',
            progress: 60,
            dueDate: '2026-03-28',
          },
          {
            id: 'task-003',
            name: 'Report Generation',
            status: 'pending',
            progress: 0,
            dueDate: '2026-03-30',
          },
          {
            id: 'task-004',
            name: 'Review & Approval',
            status: 'pending',
            progress: 0,
            dueDate: '2026-03-31',
          },
          {
            id: 'task-005',
            name: 'Submission',
            status: 'pending',
            progress: 0,
            dueDate: '2026-04-01',
          },
        ],
      };
    }),

  // Set deadline reminder
  setDeadlineReminder: protectedProcedure
    .input(
      z.object({
        eventId: z.string(),
        reminderType: z.enum(['email', 'sms', 'push', 'in-app']),
        daysBeforeDue: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        eventId: input.eventId,
        reminderType: input.reminderType,
        daysBeforeDue: input.daysBeforeDue,
        reminderDate: '2026-03-25',
        setAt: new Date().toISOString(),
      };
    }),

  // Get regulatory calendar
  getRegulatoryCalendar: protectedProcedure.query(async () => {
    return {
      year: 2026,
      regulators: [
        {
          name: 'CFPB',
          color: '#FF6B6B',
          deadlines: 12,
          nextDeadline: '2026-04-01',
        },
        {
          name: 'OCC',
          color: '#4ECDC4',
          deadlines: 8,
          nextDeadline: '2026-04-15',
        },
        {
          name: 'State Banking Commission',
          color: '#45B7D1',
          deadlines: 4,
          nextDeadline: '2026-05-01',
        },
      ],
      months: [
        {
          month: 'April',
          deadlines: 5,
          criticalDeadlines: 2,
        },
        {
          month: 'May',
          deadlines: 3,
          criticalDeadlines: 1,
        },
        {
          month: 'June',
          deadlines: 4,
          criticalDeadlines: 1,
        },
      ],
    };
  }),

  // Get deadline submission history
  getDeadlineSubmissionHistory: adminProcedure.query(async () => {
    return [
      {
        id: 'submission-001',
        title: 'CFPB Monthly Report - March 2026',
        submittedDate: '2026-04-01',
        dueDate: '2026-04-01',
        status: 'submitted',
        confirmationNumber: 'CONF-2026-001234',
        regulator: 'CFPB',
      },
      {
        id: 'submission-002',
        title: 'OCC Quarterly Report - Q4 2025',
        submittedDate: '2026-01-15',
        dueDate: '2026-01-15',
        status: 'submitted',
        confirmationNumber: 'CONF-2026-001233',
        regulator: 'OCC',
      },
      {
        id: 'submission-003',
        title: 'State Banking Report - Q1 2026',
        submittedDate: '2026-02-28',
        dueDate: '2026-03-01',
        status: 'submitted',
        confirmationNumber: 'CONF-2026-001232',
        regulator: 'State',
      },
    ];
  }),

  // Get deadline alerts
  getDeadlineAlerts: protectedProcedure.query(async () => {
    return [
      {
        id: 'alert-001',
        type: 'approaching',
        title: 'CFPB Report Due in 29 Days',
        message: 'CFPB monthly report is due on April 1, 2026',
        severity: 'medium',
        actionUrl: '/deadlines/event-001',
      },
      {
        id: 'alert-002',
        type: 'at-risk',
        title: 'Training Certification at Risk',
        message: 'Staff training certification expires in 17 days',
        severity: 'high',
        actionUrl: '/training',
      },
      {
        id: 'alert-003',
        type: 'upcoming',
        title: 'OCC Report Preparation Starting',
        message: 'Begin preparation for Q2 OCC report due April 15',
        severity: 'low',
        actionUrl: '/deadlines/event-002',
      },
    ];
  }),

  // Export calendar
  exportCalendar: adminProcedure
    .input(z.object({ format: z.enum(['ics', 'csv', 'pdf']), year: z.number().optional() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        format: input.format,
        fileName: `regulatory-calendar-2026.${input.format}`,
        downloadUrl: `/exports/regulatory-calendar-2026.${input.format}`,
        generatedAt: new Date().toISOString(),
        eventCount: 24,
      };
    }),
};
