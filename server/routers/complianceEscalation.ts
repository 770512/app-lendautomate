import { router, adminProcedure, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export interface EscalationRule {
  id: string;
  violationType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  escalationPath: string[];
  timeToEscalate: number;
  autoEscalate: boolean;
}

export interface EscalationEvent {
  id: string;
  violationId: string;
  loanId: string;
  severity: string;
  routedTo: string;
  escalationLevel: number;
  status: 'pending' | 'acknowledged' | 'resolved';
  createdAt: Date;
}

export const complianceEscalationRouter = router({
  // Get escalation rules
  getEscalationRules: adminProcedure.query(async () => {
    return {
      rules: [
        {
          id: 'rule-001',
          violationType: 'Fair Lending Violation',
          severity: 'critical',
          escalationPath: ['Compliance Officer', 'Compliance Manager', 'Chief Compliance Officer'],
          timeToEscalate: 4,
          autoEscalate: true,
        },
        {
          id: 'rule-002',
          violationType: 'Pricing Disparity',
          severity: 'high',
          escalationPath: ['Loan Officer', 'Branch Manager', 'Compliance Officer'],
          timeToEscalate: 24,
          autoEscalate: true,
        },
        {
          id: 'rule-003',
          violationType: 'Missing Disclosure',
          severity: 'medium',
          escalationPath: ['Loan Officer', 'Compliance Officer'],
          timeToEscalate: 48,
          autoEscalate: false,
        },
        {
          id: 'rule-004',
          violationType: 'Documentation Error',
          severity: 'low',
          escalationPath: ['Loan Officer', 'Compliance Officer'],
          timeToEscalate: 72,
          autoEscalate: false,
        },
      ],
    };
  }),

  // Create escalation rule
  createEscalationRule: adminProcedure
    .input(
      z.object({
        violationType: z.string(),
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        escalationPath: z.array(z.string()),
        timeToEscalate: z.number(),
        autoEscalate: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        ruleId: 'rule-' + Date.now(),
        violationType: input.violationType,
        createdAt: new Date(),
      };
    }),

  // Get officer expertise and availability
  getOfficerProfile: adminProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ input }) => {
      return {
        officer: {
          id: input.officerId,
          name: 'John Smith',
          title: 'Compliance Officer',
          expertise: ['Fair Lending', 'Pricing Disparities', 'Disclosure Compliance'],
          location: 'California',
          currentWorkload: 5,
          maxCapacity: 10,
          availability: 'available',
          certifications: ['CFPB Certified', 'Fair Lending Specialist'],
          successRate: 94.5,
        },
      };
    }),

  // Route violation to appropriate officer
  routeViolation: protectedProcedure
    .input(
      z.object({
        violationId: z.string(),
        loanId: z.string(),
        violationType: z.string(),
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        location: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        escalationId: 'esc-' + Date.now(),
        violationId: input.violationId,
        routedTo: 'john.smith@mortgageautomator.com',
        routingReason: 'Expertise match: Fair Lending violations',
        estimatedResolutionTime: '4 hours',
        routedAt: new Date(),
      };
    }),

  // Get escalation history
  getEscalationHistory: protectedProcedure
    .input(
      z.object({
        loanId: z.string().optional(),
        violationId: z.string().optional(),
        limit: z.number().default(50),
      })
    )
    .query(async ({ input }) => {
      return {
        escalations: [
          {
            id: 'esc-001',
            violationId: 'vio-001',
            loanId: 'LOAN-001',
            violationType: 'Fair Lending Violation',
            severity: 'critical',
            routedTo: 'john.smith@mortgageautomator.com',
            escalationLevel: 1,
            status: 'resolved',
            createdAt: new Date(Date.now() - 604800000),
            resolvedAt: new Date(Date.now() - 518400000),
            resolutionTime: '22 hours',
          },
          {
            id: 'esc-002',
            violationId: 'vio-002',
            loanId: 'LOAN-002',
            violationType: 'Pricing Disparity',
            severity: 'high',
            routedTo: 'sarah.johnson@mortgageautomator.com',
            escalationLevel: 1,
            status: 'pending',
            createdAt: new Date(Date.now() - 86400000),
            resolvedAt: null,
            resolutionTime: null,
          },
        ],
      };
    }),

  // Escalate to next level
  escalateToNextLevel: protectedProcedure
    .input(
      z.object({
        escalationId: z.string(),
        reason: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        escalationId: input.escalationId,
        newLevel: 2,
        routedTo: 'compliance-manager@mortgageautomator.com',
        escalatedAt: new Date(),
        reason: input.reason,
      };
    }),

  // Get pending escalations
  getPendingEscalations: protectedProcedure.query(async ({ ctx }) => {
    return {
      pending: [
        {
          id: 'esc-002',
          violationId: 'vio-002',
          loanId: 'LOAN-002',
          violationType: 'Pricing Disparity',
          severity: 'high',
          routedTo: 'sarah.johnson@mortgageautomator.com',
          createdAt: new Date(Date.now() - 86400000),
          overdue: false,
          dueAt: new Date(Date.now() + 86400000),
        },
        {
          id: 'esc-003',
          violationId: 'vio-003',
          loanId: 'LOAN-003',
          violationType: 'Missing Disclosure',
          severity: 'medium',
          routedTo: 'mike.davis@mortgageautomator.com',
          createdAt: new Date(Date.now() - 172800000),
          overdue: true,
          dueAt: new Date(Date.now() - 86400000),
        },
      ],
      total: 2,
      overdue: 1,
    };
  }),

  // Acknowledge escalation
  acknowledgeEscalation: protectedProcedure
    .input(
      z.object({
        escalationId: z.string(),
        acknowledgedBy: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        escalationId: input.escalationId,
        status: 'acknowledged',
        acknowledgedAt: new Date(),
        acknowledgedBy: input.acknowledgedBy,
      };
    }),

  // Resolve escalation
  resolveEscalation: protectedProcedure
    .input(
      z.object({
        escalationId: z.string(),
        resolution: z.string(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        escalationId: input.escalationId,
        status: 'resolved',
        resolution: input.resolution,
        resolvedAt: new Date(),
        resolvedBy: ctx.user.email,
      };
    }),

  // Get escalation statistics
  getEscalationStats: adminProcedure.query(async () => {
    return {
      stats: {
        totalEscalations: 145,
        pendingEscalations: 12,
        overdueEscalations: 3,
        averageResolutionTime: '18 hours',
        escalationRate: 8.2,
        resolutionRate: 91.7,
      },
      byViolationType: [
        {
          violationType: 'Fair Lending',
          escalations: 45,
          avgResolutionTime: '4 hours',
          resolutionRate: 95.6,
        },
        {
          violationType: 'Pricing Disparity',
          escalations: 38,
          avgResolutionTime: '18 hours',
          resolutionRate: 89.5,
        },
        {
          violationType: 'Disclosure Error',
          escalations: 35,
          avgResolutionTime: '24 hours',
          resolutionRate: 88.6,
        },
        {
          violationType: 'Documentation',
          escalations: 27,
          avgResolutionTime: '36 hours',
          resolutionRate: 85.2,
        },
      ],
      byOfficer: [
        {
          officer: 'John Smith',
          escalations: 42,
          resolved: 40,
          resolutionRate: 95.2,
          avgTime: '16 hours',
        },
        {
          officer: 'Sarah Johnson',
          escalations: 38,
          resolved: 35,
          resolutionRate: 92.1,
          avgTime: '19 hours',
        },
        {
          officer: 'Mike Davis',
          escalations: 35,
          resolved: 30,
          resolutionRate: 85.7,
          avgTime: '22 hours',
        },
      ],
    };
  }),

  // Configure escalation rules
  configureEscalationRules: adminProcedure
    .input(
      z.object({
        violationType: z.string(),
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        escalationPath: z.array(z.string()),
        timeToEscalate: z.number(),
        autoEscalate: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        violationType: input.violationType,
        configuredAt: new Date(),
      };
    }),

  // Get officer workload
  getOfficerWorkload: adminProcedure.query(async () => {
    return {
      officers: [
        {
          officer: 'John Smith',
          currentWorkload: 8,
          maxCapacity: 10,
          utilizationRate: 80,
          expertise: ['Fair Lending', 'Pricing'],
          availability: 'available',
        },
        {
          officer: 'Sarah Johnson',
          currentWorkload: 9,
          maxCapacity: 10,
          utilizationRate: 90,
          expertise: ['Disclosure', 'Documentation'],
          availability: 'near-capacity',
        },
        {
          officer: 'Mike Davis',
          currentWorkload: 6,
          maxCapacity: 10,
          utilizationRate: 60,
          expertise: ['General Compliance'],
          availability: 'available',
        },
      ],
    };
  }),

  // Auto-escalate overdue items
  autoEscalateOverdue: adminProcedure.mutation(async () => {
    return {
      success: true,
      escalatedCount: 3,
      escalatedAt: new Date(),
      message: '3 overdue escalations auto-escalated to next level',
    };
  }),

  // Send escalation notification
  sendEscalationNotification: protectedProcedure
    .input(
      z.object({
        escalationId: z.string(),
        notificationType: z.enum(['email', 'sms', 'in-app']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        escalationId: input.escalationId,
        notificationType: input.notificationType,
        sentAt: new Date(),
        sentTo: ctx.user.email,
      };
    }),
});
