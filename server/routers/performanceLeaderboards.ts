import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

export const performanceLeaderboardsRouter = router({
  // Get leaderboard by metric
  getLeaderboard: protectedProcedure
    .input(
      z.object({
        metric: z.enum(['bonus', 'quality', 'speed', 'volume']),
        period: z.enum(['monthly', 'quarterly', 'annual']),
      })
    )
    .query(async ({ input }) => {
      const leaderboards = {
        bonus: [
          { rank: 1, name: 'John Smith', value: 900, change: 5, badge: '🥇' },
          { rank: 2, name: 'Mike Johnson', value: 750, change: -2, badge: '🥈' },
          { rank: 3, name: 'Jane Doe', value: 650, change: 3, badge: '🥉' },
        ],
        quality: [
          { rank: 1, name: 'John Smith', value: 95.7, change: 2, badge: '⭐' },
          { rank: 2, name: 'Mike Johnson', value: 92.1, change: 1, badge: '⭐' },
          { rank: 3, name: 'Jane Doe', value: 87.3, change: -1, badge: '⭐' },
        ],
        speed: [
          { rank: 1, name: 'Mike Johnson', value: 2.1, change: -0.3, badge: '⚡' },
          { rank: 2, name: 'John Smith', value: 2.3, change: 0.1, badge: '⚡' },
          { rank: 3, name: 'Jane Doe', value: 3.2, change: 0.5, badge: '⚡' },
        ],
        volume: [
          { rank: 1, name: 'Jane Doe', value: 52, change: 5, badge: '📊' },
          { rank: 2, name: 'John Smith', value: 45, change: 2, badge: '📊' },
          { rank: 3, name: 'Mike Johnson', value: 42, change: -1, badge: '📊' },
        ],
      };

      return {
        metric: input.metric,
        period: input.period,
        leaderboard: leaderboards[input.metric],
      };
    }),

  // Get full leaderboard
  getFullLeaderboard: protectedProcedure
    .input(z.object({ period: z.enum(['monthly', 'quarterly', 'annual']) }))
    .query(async ({ input }) => {
      return {
        period: input.period,
        leaderboard: [
          {
            rank: 1,
            name: 'John Smith',
            bonusRank: 1,
            qualityRank: 1,
            speedRank: 2,
            volumeRank: 2,
            overallScore: 95,
            badge: '🏆',
          },
          {
            rank: 2,
            name: 'Mike Johnson',
            bonusRank: 2,
            qualityRank: 2,
            speedRank: 1,
            volumeRank: 3,
            overallScore: 88,
            badge: '🥈',
          },
          {
            rank: 3,
            name: 'Jane Doe',
            bonusRank: 3,
            qualityRank: 3,
            speedRank: 3,
            volumeRank: 1,
            overallScore: 82,
            badge: '🥉',
          },
        ],
      };
    }),

  // Get leaderboard history
  getLeaderboardHistory: protectedProcedure
    .input(z.object({ approverId: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        history: [
          {
            period: '2026-02',
            rank: 1,
            bonusEarned: 900,
            qualityScore: 95.7,
            approvalSpeed: 2.3,
            volumeProcessed: 45,
          },
          {
            period: '2026-01',
            rank: 2,
            bonusEarned: 850,
            qualityScore: 93.2,
            approvalSpeed: 2.5,
            volumeProcessed: 42,
          },
          {
            period: '2025-12',
            rank: 1,
            bonusEarned: 920,
            qualityScore: 96.1,
            approvalSpeed: 2.2,
            volumeProcessed: 48,
          },
        ],
      };
    }),

  // Get team comparison
  getTeamComparison: protectedProcedure.query(async ({ ctx }) => {
    return {
      teamStats: {
        totalApprovers: 3,
        averageBonus: 767,
        averageQuality: 91.7,
        averageSpeed: 2.5,
        averageVolume: 46,
      },
      approvers: [
        {
          name: 'John Smith',
          bonus: 900,
          bonusVsAvg: 133,
          quality: 95.7,
          qualityVsAvg: 4.0,
          speed: 2.3,
          speedVsAvg: 0.2,
          volume: 45,
          volumeVsAvg: -1,
        },
        {
          name: 'Mike Johnson',
          bonus: 750,
          bonusVsAvg: -17,
          quality: 92.1,
          qualityVsAvg: 0.4,
          speed: 2.1,
          speedVsAvg: -0.4,
          volume: 42,
          volumeVsAvg: -4,
        },
        {
          name: 'Jane Doe',
          bonus: 650,
          bonusVsAvg: -117,
          quality: 87.3,
          qualityVsAvg: -4.4,
          speed: 3.2,
          speedVsAvg: 0.7,
          volume: 52,
          volumeVsAvg: 6,
        },
      ],
    };
  }),

  // Get achievement badges
  getAchievementBadges: protectedProcedure
    .input(z.object({ approverId: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        badges: [
          {
            badgeId: 'top_performer',
            name: 'Top Performer',
            description: 'Ranked #1 in overall performance',
            earned: true,
            earnedDate: '2026-02-28',
            icon: '🏆',
          },
          {
            badgeId: 'quality_champion',
            name: 'Quality Champion',
            description: 'Highest quality score',
            earned: true,
            earnedDate: '2026-02-28',
            icon: '⭐',
          },
          {
            badgeId: 'speed_demon',
            name: 'Speed Demon',
            description: 'Fastest approval times',
            earned: false,
            earnedDate: null,
            icon: '⚡',
          },
          {
            badgeId: 'volume_master',
            name: 'Volume Master',
            description: 'Processed most approvals',
            earned: false,
            earnedDate: null,
            icon: '📊',
          },
        ],
      };
    }),

  // Export leaderboard
  exportLeaderboard: protectedProcedure
    .input(
      z.object({
        format: z.enum(['pdf', 'excel']),
        period: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return {
        reportId: `leaderboard_${Date.now()}`,
        format: input.format,
        fileUrl: `/reports/leaderboard_${input.format}`,
        generatedAt: new Date(),
      };
    }),
});
