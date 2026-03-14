import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';

export interface UserPoints {
  userId: string;
  totalPoints: number;
  pointsThisMonth: number;
  pointsThisQuarter: number;
  level: number;
  nextLevelPoints: number;
  progressToNextLevel: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  earnedAt: Date;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  department: string;
  totalPoints: number;
  level: number;
  badges: number;
  streak: number;
}

export const trainingGamificationRouter = router({
  // Get user points and progress
  getUserPointsProgress: protectedProcedure.query(async ({ ctx }) => {
    return {
      userId: ctx.user.id,
      totalPoints: 2450,
      pointsThisMonth: 380,
      pointsThisQuarter: 1120,
      level: 8,
      nextLevelPoints: 3000,
      progressToNextLevel: 81.7,
      recentPointsEarned: [
        {
          activity: 'Completed Fair Lending Training',
          points: 100,
          earnedAt: new Date(Date.now() - 86400000),
        },
        {
          activity: 'Passed Compliance Quiz',
          points: 50,
          earnedAt: new Date(Date.now() - 172800000),
        },
        {
          activity: 'Reviewed 10 Loans',
          points: 75,
          earnedAt: new Date(Date.now() - 259200000),
        },
      ],
    };
  }),

  // Get user badges
  getUserBadges: protectedProcedure.query(async ({ ctx }) => {
    return {
      userId: ctx.user.id,
      badges: [
        {
          id: 'badge-001',
          name: 'Compliance Champion',
          description: 'Completed all mandatory training modules',
          icon: '🏆',
          earnedAt: new Date(Date.now() - 604800000),
          rarity: 'epic',
        },
        {
          id: 'badge-002',
          name: 'Fair Lending Expert',
          description: 'Completed Fair Lending training with 95%+ score',
          icon: '⚖️',
          earnedAt: new Date(Date.now() - 1209600000),
          rarity: 'rare',
        },
        {
          id: 'badge-003',
          name: 'Quick Learner',
          description: 'Completed 5 training modules in one week',
          icon: '⚡',
          earnedAt: new Date(Date.now() - 1814400000),
          rarity: 'uncommon',
        },
        {
          id: 'badge-004',
          name: 'Perfect Score',
          description: 'Achieved 100% on compliance quiz',
          icon: '💯',
          earnedAt: new Date(Date.now() - 2592000000),
          rarity: 'rare',
        },
      ],
      totalBadges: 4,
    };
  }),

  // Get global leaderboard
  getGlobalLeaderboard: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(50),
        period: z.enum(['all_time', 'this_month', 'this_quarter']).default('all_time'),
      })
    )
    .query(async ({ input }) => {
      return {
        period: input.period,
        leaderboard: [
          {
            rank: 1,
            userId: 'user-001',
            userName: 'John Smith',
            department: 'Origination',
            totalPoints: 3850,
            level: 12,
            badges: 8,
            streak: 45,
          },
          {
            rank: 2,
            userId: 'user-002',
            userName: 'Sarah Johnson',
            department: 'Compliance',
            totalPoints: 3620,
            level: 11,
            badges: 7,
            streak: 38,
          },
          {
            rank: 3,
            userId: 'user-003',
            userName: 'Mike Davis',
            department: 'Underwriting',
            totalPoints: 3450,
            level: 11,
            badges: 6,
            streak: 32,
          },
          {
            rank: 4,
            userId: 'user-004',
            userName: 'Lisa Anderson',
            department: 'Compliance',
            totalPoints: 3280,
            level: 10,
            badges: 5,
            streak: 28,
          },
          {
            rank: 5,
            userId: 'user-005',
            userName: 'David Wilson',
            department: 'Origination',
            totalPoints: 3120,
            level: 10,
            badges: 5,
            streak: 25,
          },
        ],
        totalParticipants: 42,
      };
    }),

  // Get department leaderboard
  getDepartmentLeaderboard: protectedProcedure
    .input(
      z.object({
        department: z.string(),
        limit: z.number().default(20),
      })
    )
    .query(async ({ input }) => {
      return {
        department: input.department,
        leaderboard: [
          {
            rank: 1,
            userId: 'user-001',
            userName: 'John Smith',
            totalPoints: 3850,
            level: 12,
            badges: 8,
            streak: 45,
          },
          {
            rank: 2,
            userId: 'user-006',
            userName: 'Emma Thompson',
            totalPoints: 3100,
            level: 10,
            badges: 5,
            streak: 22,
          },
        ],
        totalInDepartment: 12,
      };
    }),

  // Award points for activity
  awardPoints: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        points: z.number(),
        activity: z.string(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        userId: input.userId,
        pointsAwarded: input.points,
        activity: input.activity,
        awardedAt: new Date(),
        message: 'Points awarded successfully',
      };
    }),

  // Award badge
  awardBadge: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        badgeId: z.string(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        userId: input.userId,
        badgeId: input.badgeId,
        awardedAt: new Date(),
        message: 'Badge awarded successfully',
      };
    }),

  // Get available badges
  getAvailableBadges: protectedProcedure.query(async () => {
    return {
      badges: [
        {
          id: 'badge-001',
          name: 'Compliance Champion',
          description: 'Complete all mandatory training modules',
          icon: '🏆',
          rarity: 'epic',
          requirements: 'Complete 5 mandatory modules',
          pointsReward: 500,
        },
        {
          id: 'badge-002',
          name: 'Fair Lending Expert',
          description: 'Score 95%+ on Fair Lending training',
          icon: '⚖️',
          rarity: 'rare',
          requirements: 'Score 95% or higher',
          pointsReward: 300,
        },
        {
          id: 'badge-003',
          name: 'Quick Learner',
          description: 'Complete 5 training modules in one week',
          icon: '⚡',
          rarity: 'uncommon',
          requirements: 'Complete 5 modules within 7 days',
          pointsReward: 200,
        },
        {
          id: 'badge-004',
          name: 'Perfect Score',
          description: 'Achieve 100% on compliance quiz',
          icon: '💯',
          rarity: 'rare',
          requirements: 'Score 100% on any quiz',
          pointsReward: 250,
        },
        {
          id: 'badge-005',
          name: 'Streak Master',
          description: 'Maintain 30-day training streak',
          icon: '🔥',
          rarity: 'rare',
          requirements: 'Complete training 30 days in a row',
          pointsReward: 400,
        },
      ],
    };
  }),

  // Get training streak
  getTrainingStreak: protectedProcedure.query(async ({ ctx }) => {
    return {
      userId: ctx.user.id,
      currentStreak: 12,
      longestStreak: 45,
      streakStartDate: new Date(Date.now() - 1036800000),
      lastTrainingDate: new Date(Date.now() - 86400000),
      nextStreakMilestone: 15,
      pointsForStreak: 150,
    };
  }),

  // Get achievement progress
  getAchievementProgress: protectedProcedure.query(async ({ ctx }) => {
    return {
      userId: ctx.user.id,
      achievements: [
        {
          id: 'ach-001',
          name: 'Compliance Certification',
          description: 'Earn certification in all compliance areas',
          progress: 80,
          target: 100,
          status: 'in_progress',
          reward: 1000,
        },
        {
          id: 'ach-002',
          name: 'Training Marathon',
          description: 'Complete 50 training modules',
          progress: 42,
          target: 50,
          status: 'in_progress',
          reward: 500,
        },
        {
          id: 'ach-003',
          name: 'Quiz Master',
          description: 'Achieve 95%+ on 10 quizzes',
          progress: 7,
          target: 10,
          status: 'in_progress',
          reward: 300,
        },
      ],
    };
  }),

  // Get points breakdown
  getPointsBreakdown: protectedProcedure.query(async ({ ctx }) => {
    return {
      userId: ctx.user.id,
      breakdown: {
        trainingCompletion: 1200,
        quizScores: 650,
        streakBonus: 300,
        badgeRewards: 300,
      },
      totalPoints: 2450,
      monthlyBreakdown: [
        { month: 'January', points: 320 },
        { month: 'February', points: 410 },
        { month: 'March', points: 380 },
      ],
    };
  }),

  // Get team statistics
  getTeamStatistics: adminProcedure
    .input(z.object({ department: z.string().optional() }))
    .query(async ({ input }) => {
      return {
        totalParticipants: 42,
        averagePoints: 2100,
        averageLevel: 8.5,
        averageBadges: 4.2,
        topDepartment: 'Compliance',
        topDepartmentAveragePoints: 2450,
        completionRate: 94.3,
        engagementTrend: 'increasing',
        monthlyGrowth: 12.5,
      };
    }),

  // Configure gamification settings
  configureGamificationSettings: adminProcedure
    .input(
      z.object({
        pointsPerTraining: z.number(),
        pointsPerQuiz: z.number(),
        pointsPerBadge: z.number(),
        streakBonusMultiplier: z.number(),
        enableLeaderboard: z.boolean(),
        enableBadges: z.boolean(),
        enableStreaks: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        settings: input,
        configuredAt: new Date(),
        message: 'Gamification settings updated',
      };
    }),

  // Get gamification settings
  getGamificationSettings: adminProcedure.query(async () => {
    return {
      pointsPerTraining: 100,
      pointsPerQuiz: 50,
      pointsPerBadge: 300,
      streakBonusMultiplier: 1.5,
      enableLeaderboard: true,
      enableBadges: true,
      enableStreaks: true,
      levelThresholds: [
        { level: 1, requiredPoints: 0 },
        { level: 2, requiredPoints: 250 },
        { level: 3, requiredPoints: 500 },
        { level: 4, requiredPoints: 750 },
        { level: 5, requiredPoints: 1000 },
        { level: 10, requiredPoints: 2500 },
        { level: 15, requiredPoints: 5000 },
        { level: 20, requiredPoints: 10000 },
      ],
    };
  }),

  // Send gamification notifications
  sendGamificationNotification: protectedProcedure
    .input(
      z.object({
        notificationType: z.enum(['badge_earned', 'level_up', 'streak_milestone', 'leaderboard_rank']),
        data: z.record(z.string(), z.any()),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return {
        success: true,
        userId: ctx.user.id,
        notificationType: input.notificationType,
        sentAt: new Date(),
        message: 'Notification sent successfully',
      };
    }),
});
