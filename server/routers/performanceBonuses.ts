import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const performanceBonusesRouter = router({
  // Get approver bonus calculation
  getApproverBonusCalculation: protectedProcedure
    .input(z.object({ approverId: z.string().optional(), period: z.string().default('monthly') }))
    .query(async ({ input }) => {
      return {
        approver: {
          approverId: 'user_001',
          name: 'John Smith',
          period: input.period,
        },
        metrics: {
          speedScore: 92,
          qualityScore: 88,
          volumeScore: 85,
          overallScore: 88,
        },
        bonusCalculation: {
          baseBonus: 500,
          speedBonus: 150,
          qualityBonus: 100,
          volumeBonus: 75,
          totalBonus: 825,
          taxableAmount: 825,
          afterTax: 619,
        },
        breakdown: [
          {
            metric: 'Approval Speed',
            weight: 40,
            score: 92,
            contribution: 150,
          },
          {
            metric: 'Quality Score',
            weight: 35,
            score: 88,
            contribution: 100,
          },
          {
            metric: 'Volume Processed',
            weight: 25,
            score: 85,
            contribution: 75,
          },
        ],
        comparison: {
          teamAverage: 650,
          topPerformer: 900,
          ranking: 1,
          percentile: 92,
        },
      };
    }),

  // Get bonus structure configuration
  getBonusStructure: protectedProcedure.query(async ({ ctx }) => {
    return {
      structure: {
        baseBonus: 500,
        speedWeight: 40,
        qualityWeight: 35,
        volumeWeight: 25,
      },
      tiers: [
        {
          name: 'Bronze',
          minScore: 70,
          maxScore: 79,
          bonusMultiplier: 0.8,
        },
        {
          name: 'Silver',
          minScore: 80,
          maxScore: 89,
          bonusMultiplier: 1.0,
        },
        {
          name: 'Gold',
          minScore: 90,
          maxScore: 100,
          bonusMultiplier: 1.5,
        },
      ],
      speedMetrics: {
        target: 2.3,
        excellent: 1.8,
        good: 2.3,
        acceptable: 3.0,
      },
      qualityMetrics: {
        accuracy: 98,
        completeness: 95,
        reworkRate: 5,
      },
    };
  }),

  // Calculate team bonuses
  calculateTeamBonuses: protectedProcedure
    .input(z.object({ period: z.string() }))
    .query(async ({ input }) => {
      return {
        period: input.period,
        summary: {
          totalBonusPool: 2500,
          approversEligible: 3,
          averageBonus: 833,
          topBonus: 900,
          lowestBonus: 650,
        },
        approvers: [
          {
            name: 'John Smith',
            score: 92,
            bonus: 900,
            rank: 1,
          },
          {
            name: 'Mike Johnson',
            score: 85,
            bonus: 750,
            rank: 2,
          },
          {
            name: 'Jane Doe',
            score: 68,
            bonus: 650,
            rank: 3,
          },
        ],
      };
    }),

  // Get bonus history
  getBonusHistory: protectedProcedure
    .input(z.object({ approverId: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        history: [
          {
            period: '2026-02',
            bonus: 825,
            speedScore: 92,
            qualityScore: 88,
            volumeScore: 85,
            status: 'paid',
            paidDate: '2026-03-01',
          },
          {
            period: '2026-01',
            bonus: 750,
            speedScore: 88,
            qualityScore: 85,
            volumeScore: 80,
            status: 'paid',
            paidDate: '2026-02-01',
          },
          {
            period: '2025-12',
            bonus: 800,
            speedScore: 90,
            qualityScore: 87,
            volumeScore: 82,
            status: 'paid',
            paidDate: '2026-01-01',
          },
        ],
        summary: {
          totalEarned: 2375,
          averageBonus: 792,
          trend: 'improving',
        },
      };
    }),

  // Integrate with payroll
  integrateWithPayroll: protectedProcedure
    .input(
      z.object({
        period: z.string(),
        approverIds: z.array(z.string()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        integrationId: `payroll_${Date.now()}`,
        period: input.period,
        status: 'pending_review',
        approvers: input.approverIds.length,
        totalAmount: 2500,
        nextStep: 'Awaiting payroll manager approval',
        estimatedProcessingDate: '2026-03-10',
      };
    }),

  // Export bonus report
  exportBonusReport: protectedProcedure
    .input(z.object({ format: z.enum(['pdf', 'excel']), period: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return {
        reportId: `bonus_${Date.now()}`,
        format: input.format,
        fileUrl: `/reports/bonus_${input.format}`,
        generatedAt: new Date(),
      };
    }),

  // Update bonus structure
  updateBonusStructure: protectedProcedure
    .input(
      z.object({
        baseBonus: z.number().optional(),
        speedWeight: z.number().optional(),
        qualityWeight: z.number().optional(),
        volumeWeight: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        success: true,
        updatedAt: new Date(),
        changes: input,
        message: 'Bonus structure updated successfully',
      };
    }),
});
