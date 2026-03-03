import { router, publicProcedure } from '../_core/trpc';
import { z } from 'zod';
import { db } from '../db';
import { analyticsEvents } from '../../drizzle/schema';

/**
 * Analytics Router
 * 
 * Handles:
 * - Event tracking from offline queue
 * - Event aggregation and reporting
 * - User behavior analysis
 */

export const analyticsRouter = router({
  /**
   * Track multiple analytics events
   */
  trackEvents: publicProcedure
    .input(
      z.object({
        events: z.array(
          z.object({
            id: z.string(),
            type: z.string(),
            category: z.string(),
            action: z.string(),
            label: z.string().optional(),
            value: z.number().optional(),
            timestamp: z.number(),
            url: z.string(),
            userAgent: z.string(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const userId = ctx.user?.id;

        // Insert events into database
        const insertedEvents = await Promise.all(
          input.events.map((event) =>
            db.insert(analyticsEvents).values({
              id: event.id,
              userId,
              type: event.type,
              category: event.category,
              action: event.action,
              label: event.label,
              value: event.value,
              timestamp: new Date(event.timestamp),
              url: event.url,
              userAgent: event.userAgent,
              createdAt: new Date(),
            })
          )
        );

        console.log(`[Analytics] Tracked ${insertedEvents.length} events`);

        return {
          success: true,
          count: insertedEvents.length,
        };
      } catch (error) {
        console.error('[Analytics] Error tracking events:', error);
        return {
          success: false,
          count: 0,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),

  /**
   * Get event statistics
   */
  getEventStats: publicProcedure
    .input(
      z.object({
        category: z.string().optional(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        // This is a simplified query - in production, use proper aggregation
        const events = await db.query.analyticsEvents.findMany({
          where: (events, { and, gte, lte, eq }) =>
            and(
              input.category ? eq(events.category, input.category) : undefined,
              input.startDate ? gte(events.timestamp, input.startDate) : undefined,
              input.endDate ? lte(events.timestamp, input.endDate) : undefined
            ),
        });

        // Group by category and action
        const stats = events.reduce(
          (acc, event) => {
            const key = `${event.category}:${event.action}`;
            acc[key] = (acc[key] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>
        );

        return {
          success: true,
          totalEvents: events.length,
          stats,
        };
      } catch (error) {
        console.error('[Analytics] Error getting stats:', error);
        return {
          success: false,
          totalEvents: 0,
          stats: {},
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),

  /**
   * Get user activity timeline
   */
  getUserActivity: publicProcedure
    .input(
      z.object({
        userId: z.string().optional(),
        limit: z.number().default(100),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        const targetUserId = input.userId || ctx.user?.id;

        if (!targetUserId) {
          return {
            success: false,
            events: [],
            error: 'User ID required',
          };
        }

        const events = await db.query.analyticsEvents.findMany({
          where: (events, { eq }) => eq(events.userId, targetUserId),
          orderBy: (events, { desc }) => [desc(events.timestamp)],
          limit: input.limit,
          offset: input.offset,
        });

        return {
          success: true,
          events: events.map((e) => ({
            id: e.id,
            type: e.type,
            category: e.category,
            action: e.action,
            label: e.label,
            timestamp: e.timestamp,
            url: e.url,
          })),
        };
      } catch (error) {
        console.error('[Analytics] Error getting user activity:', error);
        return {
          success: false,
          events: [],
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),

  /**
   * Get modification analytics
   */
  getModificationAnalytics: publicProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const events = await db.query.analyticsEvents.findMany({
          where: (events, { and, eq, gte, lte }) =>
            and(
              eq(events.category, 'modification'),
              input.startDate ? gte(events.timestamp, input.startDate) : undefined,
              input.endDate ? lte(events.timestamp, input.endDate) : undefined
            ),
        });

        const actions = events.reduce(
          (acc, event) => {
            acc[event.action] = (acc[event.action] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>
        );

        return {
          success: true,
          totalEvents: events.length,
          actions,
          breakdown: {
            views: actions['modification_view'] || 0,
            approvals: actions['modification_approve'] || 0,
            rejections: actions['modification_reject'] || 0,
            comparisons: actions['modification_compare'] || 0,
            recommendations: actions['modification_recommend'] || 0,
          },
        };
      } catch (error) {
        console.error('[Analytics] Error getting modification analytics:', error);
        return {
          success: false,
          totalEvents: 0,
          actions: {},
          breakdown: {},
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),

  /**
   * Get signature analytics
   */
  getSignatureAnalytics: publicProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const events = await db.query.analyticsEvents.findMany({
          where: (events, { and, eq, gte, lte }) =>
            and(
              eq(events.category, 'signature'),
              input.startDate ? gte(events.timestamp, input.startDate) : undefined,
              input.endDate ? lte(events.timestamp, input.endDate) : undefined
            ),
        });

        const actions = events.reduce(
          (acc, event) => {
            acc[event.action] = (acc[event.action] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>
        );

        return {
          success: true,
          totalEvents: events.length,
          actions,
          breakdown: {
            started: actions['signature_start'] || 0,
            completed: actions['signature_complete'] || 0,
            submitted: actions['signature_submit'] || 0,
            verified: actions['signature_verify'] || 0,
          },
        };
      } catch (error) {
        console.error('[Analytics] Error getting signature analytics:', error);
        return {
          success: false,
          totalEvents: 0,
          actions: {},
          breakdown: {},
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),

  /**
   * Get notification analytics
   */
  getNotificationAnalytics: publicProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const events = await db.query.analyticsEvents.findMany({
          where: (events, { and, eq, gte, lte }) =>
            and(
              eq(events.category, 'notification'),
              input.startDate ? gte(events.timestamp, input.startDate) : undefined,
              input.endDate ? lte(events.timestamp, input.endDate) : undefined
            ),
        });

        const actions = events.reduce(
          (acc, event) => {
            acc[event.action] = (acc[event.action] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>
        );

        return {
          success: true,
          totalEvents: events.length,
          actions,
          breakdown: {
            viewed: actions['notification_view'] || 0,
            clicked: actions['notification_click'] || 0,
            dismissed: actions['notification_dismiss'] || 0,
          },
        };
      } catch (error) {
        console.error('[Analytics] Error getting notification analytics:', error);
        return {
          success: false,
          totalEvents: 0,
          actions: {},
          breakdown: {},
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),

  /**
   * Get engagement heatmap (hourly distribution)
   */
  getEngagementHeatmap: publicProcedure
    .input(
      z.object({
        days: z.number().default(7),
      })
    )
    .query(async ({ input }) => {
      try {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - input.days);

        const events = await db.query.analyticsEvents.findMany({
          where: (events, { gte }) => gte(events.timestamp, startDate),
        });

        // Group by hour of day
        const heatmap: Record<number, number> = {};
        for (let i = 0; i < 24; i++) {
          heatmap[i] = 0;
        }

        events.forEach((event) => {
          const hour = new Date(event.timestamp).getHours();
          heatmap[hour]++;
        });

        return {
          success: true,
          heatmap,
          totalEvents: events.length,
        };
      } catch (error) {
        console.error('[Analytics] Error getting heatmap:', error);
        return {
          success: false,
          heatmap: {},
          totalEvents: 0,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }),
});
