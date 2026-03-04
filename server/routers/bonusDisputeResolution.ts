import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const bonusDisputeResolutionRouter = router({
  // Get pending disputes
  getPendingDisputes: protectedProcedure.query(async ({ ctx }) => {
    return {
      pending: [
        {
          disputeId: 'disp_001',
          approverId: 'user_003',
          approverName: 'Jane Doe',
          period: '2026-02',
          bonusAmount: 650,
          disputedAmount: 100,
          reason: 'Quality score calculation error',
          status: 'pending_review',
          submittedDate: '2026-03-01',
          dueDate: '2026-03-08',
          daysRemaining: 4,
        },
        {
          disputeId: 'disp_002',
          approverId: 'user_002',
          approverName: 'Mike Johnson',
          period: '2026-02',
          bonusAmount: 750,
          disputedAmount: 50,
          reason: 'Volume calculation discrepancy',
          status: 'pending_review',
          submittedDate: '2026-02-28',
          dueDate: '2026-03-07',
          daysRemaining: 3,
        },
      ],
      summary: {
        totalPending: 2,
        totalDisputedAmount: 150,
      },
    };
  }),

  // Submit dispute
  submitDispute: protectedProcedure
    .input(
      z.object({
        period: z.string(),
        bonusAmount: z.number(),
        disputedAmount: z.number(),
        reason: z.string(),
        details: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        disputeId: `disp_${Date.now()}`,
        status: 'submitted',
        submittedAt: new Date(),
        submittedBy: ctx.user?.id,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        nextStep: 'Awaiting manager review',
      };
    }),

  // Get dispute details
  getDisputeDetails: protectedProcedure
    .input(z.object({ disputeId: z.string() }))
    .query(async ({ input }) => {
      return {
        disputeId: input.disputeId,
        approverId: 'user_003',
        approverName: 'Jane Doe',
        period: '2026-02',
        bonusCalculation: {
          baseBonus: 500,
          speedBonus: 100,
          qualityBonus: 50,
          volumeBonus: 0,
          totalBonus: 650,
        },
        dispute: {
          reason: 'Quality score calculation error',
          details: 'My quality score should be 92, not 88. I have 0 rework items.',
          submittedDate: '2026-03-01',
          supportingDocuments: [
            {
              documentId: 'doc_001',
              name: 'Quality Report - February 2026',
              url: '/documents/quality_report.pdf',
            },
          ],
        },
        auditTrail: [
          {
            timestamp: '2026-03-01T10:00:00Z',
            action: 'Dispute submitted',
            actor: 'Jane Doe',
            details: 'Initial dispute submission',
          },
        ],
      };
    }),

  // Review dispute
  reviewDispute: protectedProcedure
    .input(
      z.object({
        disputeId: z.string(),
        decision: z.enum(['approved', 'rejected', 'partial']),
        approvedAmount: z.number().optional(),
        comments: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        disputeId: input.disputeId,
        decision: input.decision,
        approvedAmount: input.approvedAmount,
        reviewedAt: new Date(),
        reviewedBy: ctx.user?.id,
        status: 'reviewed',
        nextStep:
          input.decision === 'approved'
            ? 'Bonus adjustment processed'
            : 'Dispute closed',
      };
    }),

  // Appeal dispute
  appealDispute: protectedProcedure
    .input(
      z.object({
        disputeId: z.string(),
        appealReason: z.string(),
        additionalDetails: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        appealId: `appeal_${Date.now()}`,
        disputeId: input.disputeId,
        status: 'appeal_submitted',
        submittedAt: new Date(),
        escalatedTo: 'Admin',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };
    }),

  // Get dispute history
  getDisputeHistory: protectedProcedure
    .input(z.object({ approverId: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        history: [
          {
            disputeId: 'disp_001',
            period: '2026-02',
            bonusAmount: 650,
            disputedAmount: 100,
            decision: 'approved',
            approvedAmount: 75,
            submittedDate: '2026-03-01',
            reviewedDate: '2026-03-05',
            status: 'resolved',
          },
          {
            disputeId: 'disp_002',
            period: '2026-01',
            bonusAmount: 800,
            disputedAmount: 50,
            decision: 'rejected',
            approvedAmount: 0,
            submittedDate: '2026-02-01',
            reviewedDate: '2026-02-05',
            status: 'resolved',
          },
        ],
        summary: {
          totalDisputes: 2,
          approved: 1,
          rejected: 1,
          totalApprovedAmount: 75,
        },
      };
    }),

  // Get dispute statistics
  getDisputeStatistics: protectedProcedure.query(async ({ ctx }) => {
    return {
      statistics: {
        totalDisputes: 15,
        pending: 2,
        resolved: 13,
        approvalRate: 61.5,
        averageResolutionTime: 4.2,
        totalDisputedAmount: 850,
        totalApprovedAmount: 521,
      },
      byReason: [
        {
          reason: 'Quality score calculation',
          count: 6,
          approvalRate: 66.7,
        },
        {
          reason: 'Volume calculation',
          count: 5,
          approvalRate: 60.0,
        },
        {
          reason: 'Speed metric error',
          count: 4,
          approvalRate: 50.0,
        },
      ],
    };
  }),

  // Export dispute report
  exportDisputeReport: protectedProcedure
    .input(z.object({ format: z.enum(['pdf', 'excel']) }))
    .mutation(async ({ ctx, input }) => {
      return {
        reportId: `dispute_${Date.now()}`,
        format: input.format,
        fileUrl: `/reports/dispute_${input.format}`,
        generatedAt: new Date(),
      };
    }),
});
