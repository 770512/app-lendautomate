import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';
import { getDb } from '../db';
import { performanceAnalytics, coachingInterventions, users } from '../../drizzle/schema';
import { eq, and, desc, asc, gte, lte, inArray } from 'drizzle-orm';

export const performanceAnalyticsDashboardRouter = router({
  // Get performance analytics for an officer
  getOfficerAnalytics: protectedProcedure
    .input(z.object({
      officerId: z.number(),
      tenantId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      
      const analytics = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            eq(performanceAnalytics.officerId, input.officerId)
          )
        );

      const officer = await db
        .select()
        .from(users)
        .where(eq(users.id, input.officerId))
        .limit(1);

      return {
        officer: officer[0] || null,
        metrics: analytics.map(a => ({
          id: a.id,
          metricType: a.metricType,
          baseline: parseFloat(a.baseline.toString()),
          current: parseFloat(a.current.toString()),
          trend: a.trend ? parseFloat(a.trend.toString()) : 0,
          interventionType: a.interventionType,
          interventionStatus: a.interventionStatus,
          predictedImprovement: a.predictedImprovement ? parseFloat(a.predictedImprovement.toString()) : 0,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        })),
      };
    }),

  // Get predictive coaching recommendations
  getPredictiveCoachingRecommendations: protectedProcedure
    .input(z.object({
      officerId: z.number(),
      tenantId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      // Get performance analytics
      const analytics = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            eq(performanceAnalytics.officerId, input.officerId)
          )
        );

      // Generate recommendations based on metrics
      const recommendations = analytics
        .filter(a => a.trend && parseFloat(a.trend.toString()) < -5) // Declining metrics
        .map(a => ({
          metricType: a.metricType,
          currentValue: parseFloat(a.current.toString()),
          trend: parseFloat((a.trend ?? 0).toString()),
          recommendedIntervention: a.interventionType,
          expectedImprovement: a.predictedImprovement ? parseFloat(a.predictedImprovement.toString()) : 0,
          urgency: parseFloat((a.trend ?? 0).toString()) < -10 ? 'high' : 'medium',
          suggestedActions: getSuggestedActions(a.metricType),
        }));

      return {
        officerId: input.officerId,
        totalRecommendations: recommendations.length,
        recommendations,
        summary: {
          hasUrgentIssues: recommendations.some(r => r.urgency === 'high'),
          estimatedImprovementDays: 30,
          recommendedCoachingHours: recommendations.length * 4,
        },
      };
    }),

  // Get intervention impact analysis
  getInterventionImpactAnalysis: protectedProcedure
    .input(z.object({
      officerId: z.number(),
      tenantId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const interventions = await db
        .select()
        .from(coachingInterventions)
        .where(
          and(
            eq(coachingInterventions.tenantId, input.tenantId),
            eq(coachingInterventions.officerId, input.officerId)
          )
        );

      const completedInterventions = interventions.filter(i => i.status === 'completed');
      const activeInterventions = interventions.filter(i => i.status === 'in_progress');

      return {
        officerId: input.officerId,
        totalInterventions: interventions.length,
        completed: completedInterventions.length,
        active: activeInterventions.length,
        pending: interventions.filter(i => i.status === 'recommended').length,
        interventions: interventions.map(i => ({
          id: i.id,
          type: i.interventionType,
          status: i.status,
          expectedImprovement: i.expectedImprovement ? parseFloat(i.expectedImprovement.toString()) : 0,
          startDate: i.startDate,
          completionDate: i.completionDate,
          notes: i.notes,
        })),
        averageImprovement: completedInterventions.length > 0
          ? completedInterventions.reduce((sum, i) => sum + (i.expectedImprovement ? parseFloat(i.expectedImprovement.toString()) : 0), 0) / completedInterventions.length
          : 0,
      };
    }),

  // Get team performance comparison
  getTeamPerformanceComparison: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      metricType: z.enum(['approval_speed', 'quality_score', 'bonus_earned', 'error_rate', 'rework_count']),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const teamAnalytics = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            eq(performanceAnalytics.metricType, input.metricType)
          )
        );

      const officerIds = [...new Set(teamAnalytics.map(a => a.officerId))];
      const officers = officerIds.length > 0
        ? await db.select().from(users).where(inArray(users.id, officerIds))
        : [];
      const officerMap = new Map(officers.map(o => [o.id, o]));

      const metrics = teamAnalytics.map(a => ({
        officerId: a.officerId,
        current: parseFloat(a.current.toString()),
        trend: a.trend ? parseFloat(a.trend.toString()) : 0,
        interventionStatus: a.interventionStatus,
        officerName: officerMap.get(a.officerId)?.name || `Officer ${a.officerId}`,
      }));

      const avgCurrent = metrics.reduce((sum, m) => sum + m.current, 0) / metrics.length;
      const avgTrend = metrics.reduce((sum, m) => sum + m.trend, 0) / metrics.length;

      return {
        metricType: input.metricType,
        teamSize: metrics.length,
        averageMetric: avgCurrent,
        averageTrend: avgTrend,
        topPerformer: metrics.reduce((max, m) => m.current > max.current ? m : max),
        needsIntervention: metrics.filter(m => m.interventionStatus !== 'completed').length,
        metrics,
      };
    }),

  // Create coaching intervention
  createCoachingIntervention: protectedProcedure
    .input(z.object({
      officerId: z.number(),
      tenantId: z.number(),
      interventionType: z.enum(['training', 'mentorship', 'coaching', 'process_review']),
      recommendedTraining: z.string().optional(),
      expectedImprovement: z.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const result = await db.insert(coachingInterventions).values({
        tenantId: input.tenantId,
        officerId: input.officerId,
        coachId: ctx.user?.id,
        interventionType: input.interventionType,
        recommendedTraining: input.recommendedTraining,
        expectedImprovement: input.expectedImprovement ? input.expectedImprovement.toString() : null,
        status: 'recommended',
        notes: input.notes,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return {
        success: true,
        interventionId: result[0]?.insertId || 0,
        message: 'Coaching intervention created',
      };
    }),

  // Update intervention status
  updateInterventionStatus: protectedProcedure
    .input(z.object({
      interventionId: z.number(),
      status: z.enum(['recommended', 'accepted', 'in_progress', 'completed', 'declined']),
      completionDate: z.date().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      await db
        .update(coachingInterventions)
        .set({
          status: input.status,
          completionDate: input.completionDate,
          notes: input.notes,
          updatedAt: new Date(),
        })
        .where(eq(coachingInterventions.id, input.interventionId));

      return {
        success: true,
        message: 'Intervention status updated',
      };
    }),

  // Seed/upsert officer performance metrics
  seedOfficerMetrics: protectedProcedure
    .input(z.object({
      officerId: z.number(),
      tenantId: z.number(),
      metricType: z.enum(['approval_speed', 'quality_score', 'bonus_earned', 'error_rate', 'rework_count']),
      baseline: z.number(),
      current: z.number(),
      trend: z.number().optional(),
      interventionType: z.enum(['training', 'mentorship', 'coaching', 'process_review']).optional(),
      interventionStatus: z.enum(['none', 'recommended', 'in_progress', 'completed']).optional(),
      predictedImprovement: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      // Check if record exists
      const existing = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            eq(performanceAnalytics.officerId, input.officerId),
            eq(performanceAnalytics.metricType, input.metricType)
          )
        )
        .limit(1);

      if (existing[0]) {
        await db
          .update(performanceAnalytics)
          .set({
            baseline: input.baseline.toString(),
            current: input.current.toString(),
            trend: input.trend !== undefined ? input.trend.toString() : existing[0].trend,
            interventionType: input.interventionType || existing[0].interventionType,
            interventionStatus: input.interventionStatus || existing[0].interventionStatus,
            predictedImprovement: input.predictedImprovement !== undefined ? input.predictedImprovement.toString() : existing[0].predictedImprovement,
            updatedAt: new Date(),
          })
          .where(eq(performanceAnalytics.id, existing[0].id));
        return { success: true, action: 'updated', id: existing[0].id };
      }

      const result = await db.insert(performanceAnalytics).values({
        tenantId: input.tenantId,
        officerId: input.officerId,
        metricType: input.metricType,
        baseline: input.baseline.toString(),
        current: input.current.toString(),
        trend: input.trend !== undefined ? input.trend.toString() : null,
        interventionType: input.interventionType || null,
        interventionStatus: input.interventionStatus || 'none',
        predictedImprovement: input.predictedImprovement !== undefined ? input.predictedImprovement.toString() : null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return { success: true, action: 'created', id: result[0]?.insertId || 0 };
    }),

  // Seed all active officers in a tenant with baseline metrics (bootstrap)
  seedAllOfficerMetrics: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      // Fetch all active users for the tenant
      const officers = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(
          and(
            eq(users.tenantId, input.tenantId),
            eq(users.status, 'active')
          )
        );

      const METRIC_DEFAULTS: Array<{
        metricType: 'approval_speed' | 'quality_score' | 'bonus_earned' | 'error_rate' | 'rework_count';
        baseline: number;
        current: number;
        trend: number;
        interventionType: 'training' | 'mentorship' | 'coaching' | 'process_review' | null;
        interventionStatus: 'none' | 'recommended' | 'in_progress' | 'completed';
        predictedImprovement: number;
      }> = [
        { metricType: 'approval_speed', baseline: 4.5, current: 4.2, trend: -2.5, interventionType: null, interventionStatus: 'none', predictedImprovement: 8 },
        { metricType: 'quality_score',  baseline: 88,  current: 91,  trend: 3.4,  interventionType: null, interventionStatus: 'none', predictedImprovement: 5 },
        { metricType: 'bonus_earned',   baseline: 3200, current: 3450, trend: 7.8, interventionType: null, interventionStatus: 'none', predictedImprovement: 10 },
        { metricType: 'error_rate',     baseline: 3.2, current: 2.8,  trend: -12.5, interventionType: 'training', interventionStatus: 'recommended', predictedImprovement: 15 },
        { metricType: 'rework_count',   baseline: 2.1, current: 1.8,  trend: -14.3, interventionType: 'coaching',  interventionStatus: 'recommended', predictedImprovement: 20 },
      ];

      let seeded = 0;
      let skipped = 0;

      for (const officer of officers) {
        for (const defaults of METRIC_DEFAULTS) {
          // Check if record already exists
          const existing = await db
            .select({ id: performanceAnalytics.id })
            .from(performanceAnalytics)
            .where(
              and(
                eq(performanceAnalytics.tenantId, input.tenantId),
                eq(performanceAnalytics.officerId, officer.id),
                eq(performanceAnalytics.metricType, defaults.metricType)
              )
            )
            .limit(1);

          if (existing[0]) {
            skipped++;
            continue;
          }

          // Add slight randomisation so officers have varied data
          const jitter = (Math.random() - 0.5) * 0.1; // ±5%
          await db.insert(performanceAnalytics).values({
            tenantId: input.tenantId,
            officerId: officer.id,
            metricType: defaults.metricType,
            baseline: (defaults.baseline * (1 + jitter)).toFixed(2),
            current:  (defaults.current  * (1 + jitter)).toFixed(2),
            trend:    (defaults.trend    * (1 + jitter)).toFixed(2),
            interventionType: defaults.interventionType,
            interventionStatus: defaults.interventionStatus,
            predictedImprovement: defaults.predictedImprovement.toFixed(2),
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          seeded++;
        }
      }

      return {
        success: true,
        officerCount: officers.length,
        seeded,
        skipped,
        message: `Seeded ${seeded} metric records across ${officers.length} officers (${skipped} already existed).`,
      };
    }),

  // Get configurable intervention settings
  getInterventionSettings: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      // Return default intervention settings - can be customized per tenant
      return {
        interventionTypes: [
          {
            type: 'training',
            description: 'Formal training courses',
            estimatedDuration: 20,
            estimatedCost: 500,
          },
          {
            type: 'mentorship',
            description: 'One-on-one mentorship',
            estimatedDuration: 30,
            estimatedCost: 0,
          },
          {
            type: 'coaching',
            description: 'Manager coaching sessions',
            estimatedDuration: 10,
            estimatedCost: 0,
          },
          {
            type: 'process_review',
            description: 'Process and workflow review',
            estimatedDuration: 5,
            estimatedCost: 0,
          },
        ],
        thresholds: {
          urgentTrendThreshold: -10, // Trigger urgent intervention if trend < -10%
          interventionTrendThreshold: -5, // Trigger intervention if trend < -5%
          minQualityScore: 80,
          maxApprovalDays: 5,
        },
        autoRecommendationEnabled: true,
        notificationEnabled: true,
      };
    }),

  // Get officer improvement forecast
  getImprovementForecast: protectedProcedure
    .input(z.object({
      officerId: z.number(),
      tenantId: z.number(),
      days: z.number().default(90),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      const analytics = await db
        .select()
        .from(performanceAnalytics)
        .where(
          and(
            eq(performanceAnalytics.tenantId, input.tenantId),
            eq(performanceAnalytics.officerId, input.officerId)
          )
        );

      const forecast = analytics.map(a => {
        const current = parseFloat(a.current.toString());
        const trend = a.trend ? parseFloat(a.trend.toString()) : 0;
        const improvement = a.predictedImprovement ? parseFloat(a.predictedImprovement.toString()) : 0;
        
        // Simple linear forecast
        const dailyImprovement = improvement / 30; // Spread over 30 days
        const forecastedValue = current + (dailyImprovement * input.days);

        return {
          metricType: a.metricType,
          current,
          forecasted: forecastedValue,
          improvement: forecastedValue - current,
          confidence: 0.75, // 75% confidence
          forecastDays: input.days,
        };
      });

      return {
        officerId: input.officerId,
        forecastDays: input.days,
        forecast,
        summary: {
          expectedOverallImprovement: forecast.reduce((sum, f) => sum + f.improvement, 0) / forecast.length,
          metricsImproving: forecast.filter(f => f.improvement > 0).length,
          metricsDecreasing: forecast.filter(f => f.improvement < 0).length,
        },
      };
    }),

  // ── Export Performance Report ─────────────────────────────────────────────────────
  // Generates a CSV string containing all officer metrics, coaching
  // interventions, and predicted improvement scores for a given date range.
  // The client receives the CSV as a string and triggers a browser download.
  exportPerformanceReport: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      dateFrom: z.date().optional(),
      dateTo:   z.date().optional(),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');

      // ── Fetch officer metrics ─────────────────────────────────────────────────────
      const metricsConditions: ReturnType<typeof and>[] = [
        eq(performanceAnalytics.tenantId, input.tenantId) as any,
      ];
      if (input.dateFrom) metricsConditions.push(gte(performanceAnalytics.updatedAt, input.dateFrom) as any);
      if (input.dateTo)   metricsConditions.push(lte(performanceAnalytics.updatedAt, input.dateTo) as any);

      const metrics = await db
        .select({
          officerId:           performanceAnalytics.officerId,
          officerName:         users.name,
          metricType:          performanceAnalytics.metricType,
          baseline:            performanceAnalytics.baseline,
          current:             performanceAnalytics.current,
          trend:               performanceAnalytics.trend,
          predictedImprovement: performanceAnalytics.predictedImprovement,
          interventionType:    performanceAnalytics.interventionType,
          interventionStatus:  performanceAnalytics.interventionStatus,
          updatedAt:           performanceAnalytics.updatedAt,
        })
        .from(performanceAnalytics)
        .leftJoin(users, eq(performanceAnalytics.officerId, users.id))
        .where(and(...metricsConditions))
        .orderBy(asc(performanceAnalytics.officerId), asc(performanceAnalytics.metricType));

      // ── Fetch coaching interventions ──────────────────────────────────────────────
      const interventionConditions: ReturnType<typeof and>[] = [
        eq(coachingInterventions.tenantId, input.tenantId) as any,
      ];
      if (input.dateFrom) interventionConditions.push(gte(coachingInterventions.createdAt, input.dateFrom) as any);
      if (input.dateTo)   interventionConditions.push(lte(coachingInterventions.createdAt, input.dateTo) as any);

      const interventions = await db
        .select({
          officerId:            coachingInterventions.officerId,
          officerName:          users.name,
          interventionType:     coachingInterventions.interventionType,
          recommendedTraining:  coachingInterventions.recommendedTraining,
          expectedImprovement:  coachingInterventions.expectedImprovement,
          status:               coachingInterventions.status,
          createdAt:            coachingInterventions.createdAt,
        })
        .from(coachingInterventions)
        .leftJoin(users, eq(coachingInterventions.officerId, users.id))
        .where(and(...interventionConditions))
        .orderBy(asc(coachingInterventions.officerId), desc(coachingInterventions.createdAt));

      // ── Build CSV ───────────────────────────────────────────────────────────────────
      const escape = (v: unknown) => {
        const s = v === null || v === undefined ? '' : String(v);
        return s.includes(',') || s.includes('"') || s.includes('\n')
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      };

      const lines: string[] = [];

      // Section 1: Officer Metrics
      lines.push('SECTION,Officer Performance Metrics');
      lines.push('Officer ID,Officer Name,Metric Type,Baseline,Current,Trend,Predicted Improvement,Intervention Type,Intervention Status,Last Updated');
      for (const m of metrics) {
        lines.push([
          escape(m.officerId),
          escape(m.officerName ?? 'Unknown'),
          escape(m.metricType),
          escape(m.baseline),
          escape(m.current),
          escape(m.trend),
          escape(m.predictedImprovement),
          escape(m.interventionType),
          escape(m.interventionStatus),
          escape(m.updatedAt ? new Date(m.updatedAt).toISOString() : ''),
        ].join(','));
      }

      // Section 2: Coaching Interventions
      lines.push('');
      lines.push('SECTION,Coaching Interventions');
      lines.push('Officer ID,Officer Name,Intervention Type,Recommended Training,Expected Improvement (%),Status,Created At');
      for (const i of interventions) {
        lines.push([
          escape(i.officerId),
          escape(i.officerName ?? 'Unknown'),
          escape(i.interventionType),
          escape(i.recommendedTraining),
          escape(i.expectedImprovement),
          escape(i.status),
          escape(i.createdAt ? new Date(i.createdAt).toISOString() : ''),
        ].join(','));
      }

      const csv = lines.join('\n');
      const generatedAt = new Date().toISOString();
      const dateRange = [
        input.dateFrom ? `from ${input.dateFrom.toISOString().slice(0, 10)}` : '',
        input.dateTo   ? `to ${input.dateTo.toISOString().slice(0, 10)}`   : '',
      ].filter(Boolean).join(' ') || 'all time';

      return {
        csv,
        filename: `performance-report-${generatedAt.slice(0, 10)}.csv`,
        generatedAt,
        dateRange,
        rowCounts: {
          metrics:       metrics.length,
          interventions: interventions.length,
        },
      };
    }),
});

function getSuggestedActions(metricType: string): string[] {
  const actions: Record<string, string[]> = {
    approval_speed: [
      'Review approval workflow for bottlenecks',
      'Implement process automation',
      'Provide efficiency training',
      'Pair with high-performer mentor',
    ],
    quality_score: [
      'Conduct quality audit',
      'Provide targeted training',
      'Increase review frequency',
      'Implement peer review process',
    ],
    bonus_earned: [
      'Analyze performance gaps',
      'Set clear performance targets',
      'Provide incentive coaching',
      'Review compensation structure',
    ],
    error_rate: [
      'Identify error patterns',
      'Provide error prevention training',
      'Implement additional checks',
      'Conduct root cause analysis',
    ],
    rework_count: [
      'Analyze rework causes',
      'Improve initial quality',
      'Provide quality training',
      'Implement prevention measures',
    ],
  };

  return actions[metricType] || ['Schedule coaching session', 'Review performance metrics'];
}
