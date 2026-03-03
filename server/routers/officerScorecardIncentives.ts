import { publicProcedure, protectedProcedure, adminProcedure } from '../_core/trpc';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

export const officerScorecardIncentivesRouter = {
  // Get officer scorecard
  getOfficerScorecard: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ input }) => {
      return {
        officerId: input.officerId,
        name: 'Jane Doe',
        role: 'Senior Compliance Officer',
        score: 96,
        scoreBreakdown: {
          complianceMetrics: 95,
          violationReduction: 98,
          trainingCompletion: 100,
          remediationTime: 92,
          customerSatisfaction: 94,
        },
        period: 'Q1 2026',
        rank: 1,
        totalOfficers: 12,
      };
    }),

  // Calculate bonus
  calculateBonus: protectedProcedure
    .input(
      z.object({
        officerId: z.string(),
        baseBonus: z.number(),
        period: z.string(),
      })
    )
    .query(async ({ input }) => {
      const scorecard = {
        complianceScore: 96,
        violationReduction: 0.25,
        trainingCompletion: 1.0,
        remediationEfficiency: 0.92,
      };

      const bonusMultiplier =
        scorecard.complianceScore / 100 +
        scorecard.violationReduction +
        scorecard.trainingCompletion * 0.1 +
        scorecard.remediationEfficiency * 0.1;

      const calculatedBonus = input.baseBonus * bonusMultiplier;

      return {
        officerId: input.officerId,
        baseBonus: input.baseBonus,
        multiplier: bonusMultiplier,
        calculatedBonus: Math.round(calculatedBonus),
        breakdown: {
          complianceBonus: Math.round(input.baseBonus * (scorecard.complianceScore / 100)),
          violationReductionBonus: Math.round(input.baseBonus * scorecard.violationReduction),
          trainingBonus: Math.round(input.baseBonus * scorecard.trainingCompletion * 0.1),
          efficiencyBonus: Math.round(input.baseBonus * scorecard.remediationEfficiency * 0.1),
        },
        period: input.period,
      };
    }),

  // Get incentive program
  getIncentiveProgram: adminProcedure.query(async () => {
    return {
      id: 'program-001',
      name: 'Compliance Excellence Program',
      description: 'Performance-based incentive program for compliance officers',
      status: 'active',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      metrics: [
        {
          name: 'Compliance Score',
          weight: 40,
          target: 90,
          bonus: 5000,
        },
        {
          name: 'Violation Reduction',
          weight: 30,
          target: 20,
          bonus: 3000,
        },
        {
          name: 'Training Completion',
          weight: 20,
          target: 100,
          bonus: 2000,
        },
        {
          name: 'Remediation Efficiency',
          weight: 10,
          target: 90,
          bonus: 1000,
        },
      ],
      totalBudget: 150000,
      participatingOfficers: 12,
    };
  }),

  // Update incentive program
  updateIncentiveProgram: adminProcedure
    .input(
      z.object({
        programId: z.string(),
        metrics: z.array(
          z.object({
            name: z.string(),
            weight: z.number(),
            target: z.number(),
            bonus: z.number(),
          })
        ),
        totalBudget: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        programId: input.programId,
        message: 'Incentive program updated successfully',
        metrics: input.metrics,
        totalBudget: input.totalBudget,
      };
    }),

  // Get officer rankings
  getOfficerRankings: protectedProcedure
    .input(z.object({ period: z.string() }))
    .query(async ({ input }) => {
      return [
        {
          rank: 1,
          name: 'Jane Doe',
          score: 96,
          violations: 5,
          bonus: 11500,
          trend: 'up',
        },
        {
          rank: 2,
          name: 'John Smith',
          score: 92,
          violations: 8,
          bonus: 9200,
          trend: 'up',
        },
        {
          rank: 3,
          name: 'Mike Johnson',
          score: 82,
          violations: 12,
          bonus: 5800,
          trend: 'down',
        },
      ];
    }),

  // Get bonus history
  getBonusHistory: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ input }) => {
      return [
        {
          period: 'Q1 2026',
          baseBonus: 5000,
          multiplier: 2.3,
          totalBonus: 11500,
          status: 'paid',
          paidDate: '2026-04-15',
        },
        {
          period: 'Q4 2025',
          baseBonus: 5000,
          multiplier: 2.1,
          totalBonus: 10500,
          status: 'paid',
          paidDate: '2026-01-15',
        },
        {
          period: 'Q3 2025',
          baseBonus: 5000,
          multiplier: 1.9,
          totalBonus: 9500,
          status: 'paid',
          paidDate: '2025-10-15',
        },
      ];
    }),

  // Get team incentive summary
  getTeamIncentiveSummary: adminProcedure.query(async () => {
    return {
      period: 'Q1 2026',
      totalBudget: 150000,
      totalPaid: 125400,
      averageBonus: 10450,
      topPerformer: 'Jane Doe',
      topPerformerBonus: 11500,
      improvementRate: 0.15,
      complianceImprovement: 0.22,
    };
  }),

  // Create custom incentive tier
  createIncentiveTier: adminProcedure
    .input(
      z.object({
        name: z.string(),
        minScore: z.number(),
        maxScore: z.number(),
        bonusPercentage: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        tierId: `tier-${Date.now()}`,
        name: input.name,
        minScore: input.minScore,
        maxScore: input.maxScore,
        bonusPercentage: input.bonusPercentage,
      };
    }),

  // Get incentive tiers
  getIncentiveTiers: adminProcedure.query(async () => {
    return [
      {
        id: 'tier-1',
        name: 'Platinum',
        minScore: 95,
        maxScore: 100,
        bonusPercentage: 250,
      },
      {
        id: 'tier-2',
        name: 'Gold',
        minScore: 90,
        maxScore: 94,
        bonusPercentage: 200,
      },
      {
        id: 'tier-3',
        name: 'Silver',
        minScore: 85,
        maxScore: 89,
        bonusPercentage: 150,
      },
      {
        id: 'tier-4',
        name: 'Bronze',
        minScore: 80,
        maxScore: 84,
        bonusPercentage: 100,
      },
    ];
  }),

  // Simulate bonus payout
  simulateBonusPayout: adminProcedure
    .input(z.object({ period: z.string() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        period: input.period,
        totalOfficers: 12,
        totalBonus: 125400,
        averageBonus: 10450,
        payoutDate: '2026-04-15',
        status: 'scheduled',
      };
    }),

  // Get incentive analytics
  getIncentiveAnalytics: adminProcedure.query(async () => {
    return {
      totalBonusesAwarded: 375000,
      totalOfficersParticipating: 12,
      averageBonusPerOfficer: 31250,
      highestBonus: 45000,
      lowestBonus: 8000,
      complianceImprovementSinceProgram: 0.35,
      violationReductionRate: 0.28,
      trainingCompletionRate: 0.95,
      roi: 2.8,
    };
  }),
};
