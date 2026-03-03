import { publicProcedure, protectedProcedure, adminProcedure } from '../_core/trpc';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

export const incentiveLeaderboardsRouter = {
  // Get real-time leaderboard
  getRealtimeLeaderboard: protectedProcedure
    .input(z.object({ period: z.enum(['monthly', 'quarterly', 'annual']) }))
    .query(async ({ input }) => {
      return [
        {
          rank: 1,
          name: 'Jane Doe',
          complianceScore: 96,
          bonusEarned: 11500,
          violationsReduced: 25,
          trend: 'up',
          trendPercentage: 0.15,
          badges: ['Top Performer', 'Consistent Excellence'],
        },
        {
          rank: 2,
          name: 'John Smith',
          complianceScore: 92,
          bonusEarned: 9200,
          violationsReduced: 18,
          trend: 'up',
          trendPercentage: 0.08,
          badges: ['Rising Star'],
        },
        {
          rank: 3,
          name: 'Mike Johnson',
          complianceScore: 82,
          bonusEarned: 5800,
          violationsReduced: 12,
          trend: 'down',
          trendPercentage: -0.05,
          badges: [],
        },
      ];
    }),

  // Get leaderboard by metric
  getLeaderboardByMetric: protectedProcedure
    .input(
      z.object({
        metric: z.enum(['compliance_score', 'bonus_earned', 'violations_reduced', 'training_completion']),
        period: z.enum(['monthly', 'quarterly', 'annual']),
      })
    )
    .query(async ({ input }) => {
      return [
        {
          rank: 1,
          name: 'Jane Doe',
          value: 96,
          previousRank: 1,
          change: 0,
        },
        {
          rank: 2,
          name: 'John Smith',
          value: 92,
          previousRank: 2,
          change: 0,
        },
        {
          rank: 3,
          name: 'Mike Johnson',
          value: 82,
          previousRank: 3,
          change: 0,
        },
      ];
    }),

  // Get department leaderboard
  getDepartmentLeaderboard: protectedProcedure
    .input(z.object({ period: z.enum(['monthly', 'quarterly', 'annual']) }))
    .query(async ({ input }) => {
      return [
        {
          rank: 1,
          department: 'Compliance',
          avgScore: 94,
          totalBonus: 31500,
          officers: 3,
          trend: 'up',
        },
        {
          rank: 2,
          department: 'Underwriting',
          avgScore: 88,
          totalBonus: 24000,
          officers: 4,
          trend: 'stable',
        },
        {
          rank: 3,
          department: 'Operations',
          avgScore: 85,
          totalBonus: 18000,
          officers: 3,
          trend: 'down',
        },
      ];
    }),

  // Get team leaderboard
  getTeamLeaderboard: protectedProcedure
    .input(z.object({ period: z.enum(['monthly', 'quarterly', 'annual']) }))
    .query(async ({ input }) => {
      return [
        {
          rank: 1,
          team: 'Team A',
          members: 4,
          avgScore: 92,
          totalBonus: 35000,
          violationsReduced: 45,
        },
        {
          rank: 2,
          team: 'Team B',
          members: 4,
          avgScore: 88,
          totalBonus: 28000,
          violationsReduced: 32,
        },
        {
          rank: 3,
          team: 'Team C',
          members: 4,
          avgScore: 85,
          totalBonus: 22000,
          violationsReduced: 28,
        },
      ];
    }),

  // Get officer profile for leaderboard
  getOfficerLeaderboardProfile: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ input }) => {
      return {
        officerId: input.officerId,
        name: 'Jane Doe',
        rank: 1,
        complianceScore: 96,
        bonusEarned: 11500,
        violationsReduced: 25,
        trainingCompletion: 100,
        remediationEfficiency: 92,
        monthlyTrend: [
          { month: 'January', score: 94 },
          { month: 'February', score: 95 },
          { month: 'March', score: 96 },
        ],
        badges: ['Top Performer', 'Consistent Excellence', 'Training Master'],
        achievements: [
          { name: 'Perfect Training', description: '100% training completion', date: '2026-03-01' },
          { name: 'Violation Reduction', description: '25% violation reduction', date: '2026-03-02' },
        ],
      };
    }),

  // Get leaderboard statistics
  getLeaderboardStatistics: protectedProcedure
    .input(z.object({ period: z.enum(['monthly', 'quarterly', 'annual']) }))
    .query(async ({ input }) => {
      return {
        period: input.period,
        totalOfficers: 12,
        avgComplianceScore: 89,
        avgBonusEarned: 8950,
        topScore: 96,
        bottomScore: 78,
        scoreDistribution: {
          excellent: 3,
          good: 5,
          average: 3,
          needsImprovement: 1,
        },
      };
    }),

  // Get achievement badges
  getAchievementBadges: protectedProcedure.query(async () => {
    return [
      {
        id: 'badge-001',
        name: 'Top Performer',
        description: 'Ranked #1 in compliance score',
        icon: '🏆',
        criteria: 'Compliance score >= 95',
      },
      {
        id: 'badge-002',
        name: 'Violation Reducer',
        description: 'Reduced violations by 20%+',
        icon: '📉',
        criteria: 'Violation reduction >= 20%',
      },
      {
        id: 'badge-003',
        name: 'Training Master',
        description: 'Completed all training modules',
        icon: '📚',
        criteria: 'Training completion = 100%',
      },
      {
        id: 'badge-004',
        name: 'Consistency Champion',
        description: 'Maintained high score for 3 months',
        icon: '⭐',
        criteria: 'Score >= 90 for 3 consecutive months',
      },
    ];
  }),

  // Get leaderboard history
  getLeaderboardHistory: protectedProcedure
    .input(z.object({ officerId: z.string(), months: z.number().default(12) }))
    .query(async ({ input }) => {
      return [
        {
          month: 'March 2026',
          rank: 1,
          score: 96,
          bonus: 11500,
          violations: 5,
        },
        {
          month: 'February 2026',
          rank: 1,
          score: 95,
          bonus: 10500,
          violations: 6,
        },
        {
          month: 'January 2026',
          rank: 2,
          score: 94,
          bonus: 9500,
          violations: 8,
        },
      ];
    }),

  // Get competitive insights
  getCompetitiveInsights: protectedProcedure
    .input(z.object({ officerId: z.string() }))
    .query(async ({ input }) => {
      return {
        officerId: input.officerId,
        currentRank: 1,
        pointsAhead: 0,
        pointsBehind: 4,
        nearestCompetitor: 'John Smith',
        competitorScore: 92,
        scoreGap: 4,
        recommendedActions: [
          'Maintain current performance level',
          'Focus on training completion',
          'Continue violation reduction efforts',
        ],
      };
    }),

  // Get leaderboard notifications
  getLeaderboardNotifications: protectedProcedure.query(async () => {
    return [
      {
        id: 'notif-001',
        type: 'rank_change',
        message: 'You moved up 1 position in the leaderboard!',
        timestamp: '2026-03-03T10:30:00Z',
        read: false,
      },
      {
        id: 'notif-002',
        type: 'badge_earned',
        message: 'You earned the "Top Performer" badge!',
        timestamp: '2026-03-02T15:00:00Z',
        read: false,
      },
      {
        id: 'notif-003',
        type: 'milestone',
        message: 'You reached 100% training completion!',
        timestamp: '2026-03-01T12:00:00Z',
        read: true,
      },
    ];
  }),

  // Mark notification as read
  markNotificationAsRead: protectedProcedure
    .input(z.object({ notificationId: z.string() }))
    .mutation(async ({ input }) => {
      return {
        success: true,
        notificationId: input.notificationId,
        read: true,
      };
    }),
};
