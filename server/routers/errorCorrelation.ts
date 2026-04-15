import { router, adminProcedure } from '../_core/trpc';
import { z } from 'zod';
import {
  clusterErrors,
  findRelatedClusters,
  calculateCorrelationMetrics,
  normalizeErrorMessage,
} from '../utils/errorCorrelationEngine';
import { getDb } from '../db';

/**
 * Error Correlation Router
 * Provides admin procedures for analyzing and correlating errors
 */

export const errorCorrelationRouter = router({
  /**
   * Analyze errors and return correlation clusters
   */
  analyzeClusters: adminProcedure
    .input(
      z.object({
        timeRangeHours: z.number().int().positive().default(24),
        correlationThreshold: z.number().min(0).max(1).default(0.6),
      }),
    )
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        if (!db) {
          return {
            success: false,
            clusters: [],
            error: 'Database connection failed',
          };
        }

        // Query recent errors
        const cutoffTime = new Date(Date.now() - input.timeRangeHours * 60 * 60 * 1000);

        const recentErrors = await (db.query as any).errorFeedback.findMany({
          where: (feedback: any, { gte }) => gte(feedback.createdAt, cutoffTime),
        });

        if (recentErrors.length === 0) {
          return {
            success: true,
            clusters: [],
            totalErrors: 0,
          };
        }

        // Convert to error records
        const errorRecords = recentErrors.map((e: any) => ({
          id: e.id,
          userId: e.userId,
          errorMessage: e.errorMessage,
          affectedPage: e.affectedPage || 'unknown',
          severity: e.severity || 'medium',
          createdAt: e.createdAt,
          stackTrace: e.stackTrace,
          userAgent: e.userAgent,
          sessionId: e.sessionId,
          metadata: e.metadata as Record<string, any> | undefined,
        }));

        // Cluster errors
        const clusters = clusterErrors(errorRecords, input.correlationThreshold);

        // Find related clusters
        const relatedGroups = findRelatedClusters(clusters, 0.7);

        return {
          success: true,
          clusters: clusters.map((c) => ({
            id: c.id,
            errorCount: c.errorCount,
            uniqueUsers: c.uniqueUsers,
            severity: c.severity,
            confidence: c.confidence,
            timeRange: {
              start: c.timeRange.start.toISOString(),
              end: c.timeRange.end.toISOString(),
              durationMinutes: Math.round(c.timeRange.duration / 60000),
            },
            errorMessages: c.errorMessages.slice(0, 3),
            affectedPages: c.affectedPages,
            rootCauseHypotheses: c.rootCauseHypotheses,
            metadata: c.metadata,
          })),
          relatedGroupsCount: relatedGroups.length,
          totalErrors: errorRecords.length,
        };
      } catch (error) {
        console.error('[ErrorCorrelation] Error analyzing clusters:', error);
        return {
          success: false,
          clusters: [],
          error: 'Failed to analyze error clusters',
        };
      }
    }),

  /**
   * Get detailed cluster information
   */
  getClusterDetails: adminProcedure
    .input(z.object({ clusterId: z.string() }))
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        if (!db) {
          return {
            success: false,
            cluster: null,
            error: 'Database connection failed',
          };
        }

        // For now, return mock data as cluster IDs are generated in memory
        // In production, you'd store clusters in database
        return {
          success: true,
          cluster: {
            id: input.clusterId,
            errorCount: 0,
            uniqueUsers: 0,
            severity: 'medium',
            confidence: 0,
            errors: [],
          },
        };
      } catch (error) {
        console.error('[ErrorCorrelation] Error fetching cluster details:', error);
        return {
          success: false,
          cluster: null,
          error: 'Failed to fetch cluster details',
        };
      }
    }),

  /**
   * Get correlation statistics
   */
  getStatistics: adminProcedure.query(async () => {
    try {
      const db = await getDb();
      if (!db) {
        return {
          success: false,
          statistics: null,
          error: 'Database connection failed',
        };
      }

      // Query all errors from last 7 days
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const allErrors = await (db.query as any).errorFeedback.findMany({
        where: (feedback: any, { gte }) => gte(feedback.createdAt, sevenDaysAgo),
      });

      if (allErrors.length === 0) {
        return {
          success: true,
          statistics: {
            totalErrors: 0,
            uniqueUsers: 0,
            uniquePages: 0,
            averageClusterSize: 0,
            criticalClusters: 0,
            highClusters: 0,
            topErrorPatterns: [],
          },
        };
      }

      // Convert to error records
      const errorRecords = allErrors.map((e: any) => ({
        id: e.id,
        userId: e.userId,
        errorMessage: e.errorMessage,
        affectedPage: e.affectedPage || 'unknown',
        severity: e.severity || 'medium',
        createdAt: e.createdAt,
        stackTrace: e.stackTrace,
        userAgent: e.userAgent,
        sessionId: e.sessionId,
        metadata: e.metadata as Record<string, any> | undefined,
      }));

      // Cluster errors
      const clusters = clusterErrors(errorRecords, 0.6);

      // Extract statistics
      const uniqueUsers = new Set(errorRecords.map((e: any) => e.userId)).size;
      const uniquePages = new Set(errorRecords.map((e: any) => e.affectedPage)).size;
      const avgClusterSize = clusters.length > 0 ? errorRecords.length / clusters.length : 0;
      const criticalClusters = clusters.filter((c) => c.severity === 'critical').length;
      const highClusters = clusters.filter((c) => c.severity === 'high').length;

      // Get top error patterns
      const errorPatterns = new Map<string, number>();
      errorRecords.forEach((e: any) => {
        const normalized = normalizeErrorMessage(e.errorMessage);
        errorPatterns.set(normalized, (errorPatterns.get(normalized) || 0) + 1);
      });

      const topPatterns = Array.from(errorPatterns.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([pattern, count]) => ({
          pattern,
          count,
        }));

      return {
        success: true,
        statistics: {
          totalErrors: errorRecords.length,
          uniqueUsers,
          uniquePages,
          averageClusterSize: Math.round(avgClusterSize * 100) / 100,
          criticalClusters,
          highClusters,
          topErrorPatterns: topPatterns,
        },
      };
    } catch (error) {
      console.error('[ErrorCorrelation] Error fetching statistics:', error);
      return {
        success: false,
        statistics: null,
        error: 'Failed to fetch statistics',
      };
    }
  }),

  /**
   * Get errors for a specific pattern
   */
  getErrorsByPattern: adminProcedure
    .input(z.object({ pattern: z.string() }))
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        if (!db) {
          return {
            success: false,
            errors: [],
            error: 'Database connection failed',
          };
        }

        // Query errors matching pattern
        const allErrors = await (db.query as any).errorFeedback.findMany();

        const matchingErrors = allErrors.filter((e: any) => {
          const normalized = normalizeErrorMessage(e.errorMessage);
          return normalized.includes(input.pattern.toLowerCase());
        });

        return {
          success: true,
          errors: matchingErrors.map((e: any) => ({
            id: e.id,
            userId: e.userId,
            errorMessage: e.errorMessage,
            affectedPage: e.affectedPage,
            severity: e.severity,
            createdAt: e.createdAt.toISOString(),
          })),
          count: matchingErrors.length,
        };
      } catch (error) {
        console.error('[ErrorCorrelation] Error fetching errors by pattern:', error);
        return {
          success: false,
          errors: [],
          error: 'Failed to fetch errors',
        };
      }
    }),

  /**
   * Get correlation metrics for errors
   */
  getCorrelationMetrics: adminProcedure
    .input(z.object({ errorIds: z.array(z.string()) }))
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        if (!db) {
          return {
            success: false,
            metrics: null,
            error: 'Database connection failed',
          };
        }

        // Query specified errors
        const errors = await (db.query as any).errorFeedback.findMany();
        const selectedErrors = errors.filter((e: any) => input.errorIds.includes(e.id));

        if (selectedErrors.length === 0) {
          return {
            success: false,
            metrics: null,
            error: 'No errors found',
          };
        }

        // Convert to error records
        const errorRecords = selectedErrors.map((e: any) => ({
          id: e.id,
          userId: e.userId,
          errorMessage: e.errorMessage,
          affectedPage: e.affectedPage || 'unknown',
          severity: e.severity || 'medium',
          createdAt: e.createdAt,
          stackTrace: e.stackTrace,
          userAgent: e.userAgent,
          sessionId: e.sessionId,
          metadata: e.metadata as Record<string, any> | undefined,
        }));

        // Calculate metrics
        const metrics = calculateCorrelationMetrics(errorRecords);

        return {
          success: true,
          metrics: {
            temporalCorrelation: Math.round(metrics.temporalCorrelation * 100),
            spatialCorrelation: Math.round(metrics.spatialCorrelation * 100),
            userCorrelation: Math.round(metrics.userCorrelation * 100),
            patternSimilarity: Math.round(metrics.patternSimilarity * 100),
            overallScore: Math.round(metrics.overallScore * 100),
          },
        };
      } catch (error) {
        console.error('[ErrorCorrelation] Error calculating metrics:', error);
        return {
          success: false,
          metrics: null,
          error: 'Failed to calculate metrics',
        };
      }
    }),
});
