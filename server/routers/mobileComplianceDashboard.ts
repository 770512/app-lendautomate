import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const mobileComplianceDashboardRouter = router({
  // Get mobile dashboard summary
  getMobileDashboardSummary: protectedProcedure.query(async ({ ctx }) => {
    return {
      user: {
        name: ctx.user.name,
        role: 'Compliance Officer',
        avatar: 'https://api.mortgageautomator.com/avatars/user-001.jpg',
      },
      summary: {
        activeAlerts: 5,
        pendingReview: 12,
        resolvedToday: 8,
        complianceScore: 94.5,
      },
      lastUpdated: new Date(),
      syncStatus: 'synced',
    };
  }),

  // Get critical alerts for mobile
  getCriticalAlerts: protectedProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ ctx, input }) => {
      return {
        alerts: [
          {
            id: 'alert-001',
            type: 'violation',
            severity: 'critical',
            title: 'Fair Lending Violation Detected',
            description: 'Pricing disparity detected in loan LOAN-2024-001',
            loanId: 'LOAN-2024-001',
            borrowerName: 'John Smith',
            timestamp: new Date(Date.now() - 300000),
            actionRequired: true,
            actions: ['Review', 'Remediate', 'Escalate'],
          },
          {
            id: 'alert-002',
            type: 'disclosure',
            severity: 'high',
            title: 'Missing TRID Disclosure',
            description: 'Loan LOAN-2024-002 missing required disclosure',
            loanId: 'LOAN-2024-002',
            borrowerName: 'Jane Doe',
            timestamp: new Date(Date.now() - 600000),
            actionRequired: true,
            actions: ['Send Disclosure', 'Mark Sent', 'Escalate'],
          },
          {
            id: 'alert-003',
            type: 'deadline',
            severity: 'high',
            title: 'Regulatory Filing Deadline',
            description: 'CFPB quarterly report due in 2 days',
            loanId: null,
            borrowerName: null,
            timestamp: new Date(Date.now() - 900000),
            actionRequired: true,
            actions: ['View Report', 'Submit', 'Extend'],
          },
          {
            id: 'alert-004',
            type: 'training',
            severity: 'medium',
            title: 'Certification Expiring Soon',
            description: 'Your Fair Lending certification expires in 30 days',
            loanId: null,
            borrowerName: null,
            timestamp: new Date(Date.now() - 1200000),
            actionRequired: false,
            actions: ['Renew', 'View Details'],
          },
          {
            id: 'alert-005',
            type: 'violation',
            severity: 'medium',
            title: 'Documentation Incomplete',
            description: 'Loan LOAN-2024-003 missing required documents',
            loanId: 'LOAN-2024-003',
            borrowerName: 'Michael Johnson',
            timestamp: new Date(Date.now() - 1500000),
            actionRequired: true,
            actions: ['Request Documents', 'Mark Complete', 'Escalate'],
          },
        ],
        total: 5,
        unread: 3,
      };
    }),

  // Get pending violations for mobile
  getPendingViolations: protectedProcedure
    .input(z.object({ limit: z.number().default(20), offset: z.number().default(0) }))
    .query(async ({ ctx, input }) => {
      return {
        violations: [
          {
            id: 'viol-001',
            type: 'Fair Lending',
            severity: 'critical',
            loanId: 'LOAN-2024-001',
            borrowerName: 'John Smith',
            detectedAt: new Date(Date.now() - 300000),
            status: 'pending-review',
            assignedTo: ctx.user.name,
            estimatedResolutionTime: '2 hours',
          },
          {
            id: 'viol-002',
            type: 'Disclosure Error',
            severity: 'high',
            loanId: 'LOAN-2024-002',
            borrowerName: 'Jane Doe',
            detectedAt: new Date(Date.now() - 600000),
            status: 'pending-remediation',
            assignedTo: ctx.user.name,
            estimatedResolutionTime: '1 hour',
          },
          {
            id: 'viol-003',
            type: 'Documentation',
            severity: 'medium',
            loanId: 'LOAN-2024-003',
            borrowerName: 'Michael Johnson',
            detectedAt: new Date(Date.now() - 1500000),
            status: 'pending-review',
            assignedTo: 'Sarah Johnson',
            estimatedResolutionTime: '4 hours',
          },
        ],
        total: 12,
        pending: 12,
      };
    }),

  // Quick action: Review violation
  reviewViolation: protectedProcedure
    .input(z.object({ violationId: z.string(), notes: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        violationId: input.violationId,
        status: 'reviewed',
        reviewedAt: new Date(),
        reviewedBy: ctx.user.name,
      };
    }),

  // Quick action: Approve remediation
  approveRemediation: protectedProcedure
    .input(z.object({ violationId: z.string(), remediationType: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        violationId: input.violationId,
        remediationType: input.remediationType,
        approvedAt: new Date(),
        approvedBy: ctx.user.name,
        estimatedCompletionTime: '1 hour',
      };
    }),

  // Get mobile-optimized loan details
  getMobileLoanDetails: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        loan: {
          id: input.loanId,
          borrowerName: 'John Smith',
          loanAmount: 350000,
          loanType: 'Conventional',
          status: 'Processing',
          complianceStatus: 'Non-Compliant',
          complianceScore: 72.5,
          violations: [
            {
              id: 'viol-001',
              type: 'Fair Lending',
              severity: 'critical',
              status: 'pending-review',
            },
          ],
          timeline: [
            { date: '2026-02-15', event: 'Application Submitted', status: 'completed' },
            { date: '2026-02-20', event: 'Initial Review', status: 'completed' },
            { date: '2026-02-25', event: 'Compliance Check', status: 'in-progress' },
            { date: '2026-03-05', event: 'Closing', status: 'pending' },
          ],
          nextAction: 'Review Fair Lending Violation',
          estimatedTimeToResolve: '2 hours',
        },
      };
    }),

  // Get mobile-optimized officer workload
  getOfficerWorkload: protectedProcedure.query(async ({ ctx }) => {
    return {
      officer: {
        name: ctx.user.name,
        role: 'Compliance Officer',
      },
      workload: {
        assignedViolations: 8,
        pendingReview: 5,
        inProgress: 3,
        completedToday: 12,
        averageResolutionTime: '2.5 hours',
      },
      performanceMetrics: {
        complianceRate: 94.5,
        averageReviewTime: '45 minutes',
        violationsResolved: 156,
        trainingStatus: 'Current',
      },
      recentActivity: [
        {
          timestamp: new Date(Date.now() - 300000),
          action: 'Reviewed violation VIOL-001',
          loanId: 'LOAN-2024-001',
        },
        {
          timestamp: new Date(Date.now() - 600000),
          action: 'Approved remediation for VIOL-002',
          loanId: 'LOAN-2024-002',
        },
        {
          timestamp: new Date(Date.now() - 1200000),
          action: 'Completed training module',
          loanId: null,
        },
      ],
    };
  }),

  // Get offline-ready data
  getOfflineData: protectedProcedure.query(async ({ ctx }) => {
    return {
      cacheVersion: 'v1.0.0',
      lastSyncTime: new Date(),
      data: {
        violations: [
          {
            id: 'viol-001',
            type: 'Fair Lending',
            loanId: 'LOAN-2024-001',
            status: 'pending-review',
          },
          {
            id: 'viol-002',
            type: 'Disclosure Error',
            loanId: 'LOAN-2024-002',
            status: 'pending-remediation',
          },
        ],
        loans: [
          {
            id: 'LOAN-2024-001',
            borrowerName: 'John Smith',
            status: 'Processing',
            complianceScore: 72.5,
          },
          {
            id: 'LOAN-2024-002',
            borrowerName: 'Jane Doe',
            status: 'Processing',
            complianceScore: 85.0,
          },
        ],
        alerts: [
          {
            id: 'alert-001',
            type: 'violation',
            severity: 'critical',
            title: 'Fair Lending Violation',
          },
        ],
      },
      expiresAt: new Date(Date.now() + 3600000),
    };
  }),

  // Sync offline changes
  syncOfflineChanges: protectedProcedure
    .input(
      z.object({
        changes: z.array(
          z.object({
            type: z.enum(['review', 'remediate', 'escalate']),
            violationId: z.string(),
            timestamp: z.string(),
            notes: z.string().optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        changesSynced: input.changes.length,
        syncedAt: new Date(),
        conflicts: [],
      };
    }),

  // Get mobile notifications
  getMobileNotifications: protectedProcedure
    .input(z.object({ limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      return {
        notifications: [
          {
            id: 'notif-001',
            type: 'alert',
            title: 'Critical Violation Detected',
            message: 'Fair Lending violation in loan LOAN-2024-001',
            timestamp: new Date(Date.now() - 300000),
            read: false,
            actionUrl: '/violations/viol-001',
          },
          {
            id: 'notif-002',
            type: 'reminder',
            title: 'Pending Review',
            message: '5 violations awaiting your review',
            timestamp: new Date(Date.now() - 600000),
            read: false,
            actionUrl: '/violations',
          },
          {
            id: 'notif-003',
            type: 'info',
            title: 'Remediation Completed',
            message: 'Violation VIOL-002 has been remediated',
            timestamp: new Date(Date.now() - 1200000),
            read: true,
            actionUrl: '/violations/viol-002',
          },
        ],
        unreadCount: 2,
      };
    }),

  // Mark notification as read
  markNotificationAsRead: protectedProcedure
    .input(z.object({ notificationId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        notificationId: input.notificationId,
        readAt: new Date(),
      };
    }),

  // Get mobile-friendly statistics
  getMobileStatistics: protectedProcedure.query(async ({ ctx }) => {
    return {
      statistics: {
        today: {
          violationsDetected: 3,
          violationsResolved: 8,
          loansReviewed: 12,
          complianceScore: 94.5,
        },
        thisWeek: {
          violationsDetected: 18,
          violationsResolved: 42,
          loansReviewed: 67,
          averageComplianceScore: 91.2,
        },
        thisMonth: {
          violationsDetected: 76,
          violationsResolved: 168,
          loansReviewed: 245,
          averageComplianceScore: 89.8,
        },
        trends: [
          { date: '2026-02-27', violations: 12, resolved: 10 },
          { date: '2026-02-28', violations: 14, resolved: 12 },
          { date: '2026-03-01', violations: 18, resolved: 15 },
          { date: '2026-03-02', violations: 16, resolved: 14 },
          { date: '2026-03-03', violations: 16, resolved: 17 },
        ],
      },
    };
  }),

  // Get touch-friendly action menu
  getActionMenu: protectedProcedure
    .input(z.object({ violationId: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        actions: [
          {
            id: 'action-review',
            label: 'Review',
            icon: 'eye',
            color: 'blue',
            description: 'Review violation details',
          },
          {
            id: 'action-remediate',
            label: 'Remediate',
            icon: 'check',
            color: 'green',
            description: 'Approve remediation action',
          },
          {
            id: 'action-escalate',
            label: 'Escalate',
            icon: 'alert',
            color: 'red',
            description: 'Escalate to manager',
          },
          {
            id: 'action-notes',
            label: 'Add Notes',
            icon: 'edit',
            color: 'gray',
            description: 'Add review notes',
          },
          {
            id: 'action-share',
            label: 'Share',
            icon: 'share',
            color: 'purple',
            description: 'Share with team',
          },
        ],
      };
    }),

  // Get mobile app settings
  getMobileAppSettings: protectedProcedure.query(async ({ ctx }) => {
    return {
      settings: {
        notifications: {
          enabled: true,
          criticalOnly: false,
          soundEnabled: true,
          vibrationEnabled: true,
        },
        offline: {
          enabled: true,
          autoSync: true,
          syncInterval: 5,
        },
        display: {
          theme: 'light',
          fontSize: 'medium',
          compactMode: false,
        },
        privacy: {
          biometricAuth: true,
          autoLock: true,
          autoLockTimeout: 5,
        },
      },
    };
  }),

  // Update mobile app settings
  updateMobileAppSettings: protectedProcedure
    .input(
      z.object({
        notifications: z.object({ enabled: z.boolean().optional() }).optional(),
        offline: z.object({ enabled: z.boolean().optional() }).optional(),
        display: z.object({ theme: z.enum(['light', 'dark']).optional() }).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        settings: input,
        updatedAt: new Date(),
      };
    }),
});
