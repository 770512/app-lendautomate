import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';

export interface MobileAlert {
  id: string;
  loanId: string;
  flagType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  createdAt: Date;
  read: boolean;
  actionRequired: boolean;
}

export interface OfflineLoanData {
  loanId: string;
  applicantName: string;
  loanAmount: number;
  interestRate: number;
  flags: Array<{
    id: string;
    type: string;
    severity: string;
  }>;
  riskScore: number;
  status: string;
  lastSyncedAt: Date;
}

export interface MobileAction {
  id: string;
  loanId: string;
  action: 'approve' | 'reject' | 'flag_resolved' | 'request_info';
  notes: string;
  timestamp: Date;
  syncedAt?: Date;
  synced: boolean;
}

export const mobileComplianceAppRouter = router({
  // Get real-time alerts for mobile
  getMobileAlerts: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(50),
        offset: z.number().default(0),
        unreadOnly: z.boolean().default(false),
      })
    )
    .query(async ({ input, ctx }) => {
      return {
        alerts: [
          {
            id: 'alert-001',
            loanId: 'LOAN-001',
            flagType: 'pricing_disparity',
            severity: 'high',
            title: 'Pricing Disparity Flagged',
            description: 'APR 0.5% higher than comparable applicants',
            createdAt: new Date(Date.now() - 3600000),
            read: false,
            actionRequired: true,
          },
          {
            id: 'alert-002',
            loanId: 'LOAN-002',
            flagType: 'fair_lending',
            severity: 'critical',
            title: 'Fair Lending Concern',
            description: 'Potential disparate treatment detected',
            createdAt: new Date(Date.now() - 7200000),
            read: false,
            actionRequired: true,
          },
          {
            id: 'alert-003',
            loanId: 'LOAN-003',
            flagType: 'documentation_missing',
            severity: 'medium',
            title: 'Documentation Required',
            description: 'Employment verification not provided',
            createdAt: new Date(Date.now() - 86400000),
            read: true,
            actionRequired: false,
          },
        ],
        total: 3,
        unreadCount: 2,
      };
    }),

  // Mark alert as read
  markAlertAsRead: protectedProcedure
    .input(z.object({ alertId: z.string() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        alertId: input.alertId,
        readAt: new Date(),
      };
    }),

  // Get loans for offline sync
  getLoansForOfflineSync: protectedProcedure
    .input(
      z.object({
        lastSyncedAt: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      return {
        loans: [
          {
            loanId: 'LOAN-001',
            applicantName: 'John Smith',
            loanAmount: 350000,
            interestRate: 6.5,
            flags: [
              { id: 'flag-001', type: 'pricing_disparity', severity: 'high' },
            ],
            riskScore: 28,
            status: 'flagged',
            lastSyncedAt: new Date(),
          },
          {
            loanId: 'LOAN-002',
            applicantName: 'Jane Doe',
            loanAmount: 425000,
            interestRate: 6.75,
            flags: [
              { id: 'flag-002', type: 'fair_lending', severity: 'critical' },
              { id: 'flag-003', type: 'documentation_missing', severity: 'medium' },
            ],
            riskScore: 65,
            status: 'blocked',
            lastSyncedAt: new Date(),
          },
        ],
        syncedAt: new Date(),
      };
    }),

  // Sync offline actions
  syncOfflineActions: protectedProcedure
    .input(
      z.object({
        actions: z.array(
          z.object({
            loanId: z.string(),
            action: z.enum(['approve', 'reject', 'flag_resolved', 'request_info']),
            notes: z.string(),
            timestamp: z.date(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const syncedActions = input.actions.map((action) => ({
          id: `action-${Date.now()}`,
          ...action,
          syncedAt: new Date(),
          synced: true,
        }));

        return {
          success: true,
          syncedCount: syncedActions.length,
          actions: syncedActions,
          message: 'Offline actions synced successfully',
        };
      } catch (error) {
        return {
          success: false,
          message: `Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    }),

  // Get pending offline actions
  getPendingOfflineActions: protectedProcedure.query(async ({ ctx }) => {
    return {
      pendingActions: [
        {
          id: 'pending-001',
          loanId: 'LOAN-001',
          action: 'flag_resolved',
          notes: 'Pricing disparity reviewed and justified',
          timestamp: new Date(Date.now() - 3600000),
          synced: false,
        },
      ],
      totalPending: 1,
    };
  }),

  // Get loan details for mobile
  getLoanDetailsForMobile: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input }) => {
      return {
        loanId: input.loanId,
        applicantName: 'John Smith',
        loanAmount: 350000,
        interestRate: 6.5,
        state: 'CA',
        propertyType: 'Single Family',
        creditScore: 720,
        dtiRatio: 0.42,
        flags: [
          {
            id: 'flag-001',
            type: 'pricing_disparity',
            severity: 'high',
            description: 'APR 0.5% higher than comparable applicants',
            suggestedAction: 'Review pricing justification',
          },
        ],
        riskScore: 28,
        status: 'flagged',
        canApprove: true,
        approvalHistory: [
          {
            timestamp: new Date(Date.now() - 86400000),
            action: 'flagged',
            by: 'admin@mortgageautomator.com',
          },
        ],
      };
    }),

  // Approve loan from mobile
  approveLoanFromMobile: protectedProcedure
    .input(
      z.object({
        loanId: z.string(),
        notes: z.string().optional(),
        overriddenFlags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return {
        success: true,
        loanId: input.loanId,
        approvedAt: new Date(),
        approvedBy: ctx.user.email,
        status: 'approved',
        message: 'Loan approved successfully',
      };
    }),

  // Reject loan from mobile
  rejectLoanFromMobile: protectedProcedure
    .input(
      z.object({
        loanId: z.string(),
        reason: z.string(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return {
        success: true,
        loanId: input.loanId,
        rejectedAt: new Date(),
        rejectedBy: ctx.user.email,
        reason: input.reason,
        status: 'rejected',
        message: 'Loan rejected successfully',
      };
    }),

  // Get mobile dashboard summary
  getMobileDashboardSummary: protectedProcedure.query(async ({ ctx }) => {
    return {
      pendingReview: 5,
      criticalAlerts: 2,
      flaggedLoans: 8,
      lastSyncedAt: new Date(Date.now() - 300000),
      offlineMode: false,
      pendingActions: 1,
      recentActions: [
        {
          loanId: 'LOAN-001',
          action: 'approved',
          timestamp: new Date(Date.now() - 3600000),
        },
        {
          loanId: 'LOAN-002',
          action: 'flagged',
          timestamp: new Date(Date.now() - 7200000),
        },
      ],
    };
  }),

  // Enable push notifications
  enablePushNotifications: protectedProcedure
    .input(
      z.object({
        deviceToken: z.string(),
        deviceType: z.enum(['ios', 'android']),
        alertTypes: z.array(z.string()),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return {
        success: true,
        deviceToken: input.deviceToken,
        enabledAt: new Date(),
        alertTypes: input.alertTypes,
        message: 'Push notifications enabled',
      };
    }),

  // Disable push notifications
  disablePushNotifications: protectedProcedure
    .input(z.object({ deviceToken: z.string() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        deviceToken: input.deviceToken,
        disabledAt: new Date(),
        message: 'Push notifications disabled',
      };
    }),

  // Get notification preferences
  getNotificationPreferences: protectedProcedure.query(async ({ ctx }) => {
    return {
      criticalAlerts: true,
      highAlerts: true,
      mediumAlerts: false,
      lowAlerts: false,
      dailyDigest: true,
      digestTime: '09:00',
      quietHours: {
        enabled: true,
        startTime: '18:00',
        endTime: '08:00',
      },
    };
  }),

  // Update notification preferences
  updateNotificationPreferences: protectedProcedure
    .input(
      z.object({
        criticalAlerts: z.boolean(),
        highAlerts: z.boolean(),
        mediumAlerts: z.boolean(),
        lowAlerts: z.boolean(),
        dailyDigest: z.boolean(),
        digestTime: z.string().optional(),
        quietHours: z.object({
          enabled: z.boolean(),
          startTime: z.string(),
          endTime: z.string(),
        }).optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        preferences: input,
        updatedAt: new Date(),
        message: 'Notification preferences updated',
      };
    }),

  // Get app version and update info
  getAppVersionInfo: protectedProcedure.query(async () => {
    return {
      currentVersion: '1.0.0',
      latestVersion: '1.1.0',
      updateAvailable: true,
      updateUrl: 'https://app.mortgageautomator.com/mobile/update',
      releaseNotes: 'New features: Offline mode improvements, faster sync',
      forceUpdate: false,
    };
  }),

  // Log app analytics
  logAppAnalytics: protectedProcedure
    .input(
      z.object({
        event: z.string(),
        data: z.record(z.string(), z.any()).optional(),
        timestamp: z.date(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        eventLogged: input.event,
        timestamp: new Date(),
      };
    }),
});
