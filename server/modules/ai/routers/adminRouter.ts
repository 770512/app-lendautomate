/**
 * AI Admin Router
 * tRPC procedures for admin dashboard and score management
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../../../_core/trpc';
import { TRPCError } from '@trpc/server';
import { getDb } from '../../../db';

export const aiAdminRouter = router({
  /**
   * Get AI scores with filters
   */
  getAIScores: protectedProcedure
    .input(
      z.object({
        borrowerId: z.string().optional(),
        riskRating: z.enum(['low', 'medium', 'high', 'critical']).optional(),
        dateRange: z.enum(['today', 'week', 'month', 'all']),
      })
    )
    .query(async ({ input, ctx }) => {
      // Admin-only check
      if (ctx.user?.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
      }

      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      let query = db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .orderBy('created_at', 'desc');

      // Filter by borrower
      if (input.borrowerId) {
        query = query.where('borrower_id', 'like', `%${input.borrowerId}%`);
      }

      // Filter by risk rating
      if (input.riskRating) {
        query = query.where('risk_rating', '=', input.riskRating);
      }

      // Filter by date range
      const now = new Date();
      let startDate = new Date();

      switch (input.dateRange) {
        case 'today':
          startDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          break;
        case 'all':
          startDate = new Date(0);
          break;
      }

      query = query.where('created_at', '>=', startDate.toISOString());

      const scores = await query.limit(100).execute();

      return scores.map((score: any) => ({
        id: score.id,
        borrowerId: score.borrower_id,
        creditScore: score.credit_score,
        riskRating: score.risk_rating,
        riskScore: score.risk_score,
        approvalProbability: score.approval_probability,
        overridden: !!score.override_reason,
        overrideReason: score.override_reason,
        createdAt: score.created_at,
      }));
    }),

  /**
   * Get accuracy metrics
   */
  getAccuracyMetrics: protectedProcedure
    .input(
      z.object({
        dateRange: z.enum(['today', 'week', 'month', 'all']),
      })
    )
    .query(async ({ input, ctx }) => {
      // Admin-only check
      if (ctx.user?.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
      }

      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      // Calculate date range
      const now = new Date();
      let startDate = new Date();

      switch (input.dateRange) {
        case 'today':
          startDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          break;
        case 'all':
          startDate = new Date(0);
          break;
      }

      // Get all scores in range
      const scores = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('created_at', '>=', startDate.toISOString())
        .execute();

      // Calculate metrics
      const avgCreditScore = scores.length > 0 ? scores.reduce((sum: any, s: any) => sum + s.credit_score, 0) / scores.length : 0;
      const totalPredictions = scores.length;
      const totalOverrides = scores.filter((s: any) => !!s.override_reason).length;
      const overrideRate = totalPredictions > 0 ? Math.round((totalOverrides / totalPredictions) * 100) : 0;

      // Risk distribution
      const lowRiskCount = scores.filter((s: any) => s.risk_rating === 'low').length;
      const mediumRiskCount = scores.filter((s: any) => s.risk_rating === 'medium').length;
      const highRiskCount = scores.filter((s: any) => s.risk_rating === 'high').length;
      const criticalRiskCount = scores.filter((s: any) => s.risk_rating === 'critical').length;

      // Model accuracy (simplified: based on override rate and approval probability)
      const modelAccuracy = Math.max(
        0,
        Math.min(100, 95 - overrideRate + (scores.length > 0 ? scores.reduce((sum: any, s: any) => sum + s.approval_probability, 0) / scores.length / 2 : 0))
      );

      // Trend calculation (compare to previous period)
      const prevStartDate = new Date(startDate);
      const periodLength = now.getTime() - startDate.getTime();
      prevStartDate.setTime(prevStartDate.getTime() - periodLength);

      const prevScores = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('created_at', '>=', prevStartDate.toISOString())
        .where('created_at', '<', startDate.toISOString())
        .execute();

      const prevAvgCreditScore = prevScores.length > 0 ? prevScores.reduce((sum: any, s: any) => sum + s.credit_score, 0) / prevScores.length : 0;
      const creditScoreTrend = avgCreditScore - prevAvgCreditScore;

      return {
        avgCreditScore: Math.round(avgCreditScore),
        creditScoreTrend: Math.round(creditScoreTrend * 10) / 10,
        modelAccuracy: Math.round(modelAccuracy),
        totalPredictions,
        overrideRate,
        totalOverrides,
        lowRiskCount,
        mediumRiskCount,
        highRiskCount,
        criticalRiskCount,
      };
    }),

  /**
   * Get score details
   */
  getScoreDetails: protectedProcedure
    .input(z.object({ scoreId: z.string() }))
    .query(async ({ input, ctx }) => {
      // Admin-only check
      if (ctx.user?.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
      }

      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      const score = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('id', '=', input.scoreId)
        .executeTakeFirst();

      if (!score) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Score not found' });
      }

      // Parse JSON fields
      const creditRiskFactors = score.credit_risk_factors ? JSON.parse(score.credit_risk_factors) : [];
      const riskFactors = score.risk_factors ? JSON.parse(score.risk_factors) : [];
      const recommendations = score.recommendations ? JSON.parse(score.recommendations) : [];
      const documents = score.documents ? JSON.parse(score.documents) : [];

      return {
        borrowerId: score.borrower_id,
        creditScore: score.credit_score,
        riskRating: score.risk_rating,
        riskScore: score.risk_score,
        approvalProbability: score.approval_probability,
        creditRiskFactors,
        riskFactors,
        recommendations,
        documents,
        overridden: !!score.override_reason,
        overrideReason: score.override_reason,
        generatedAt: score.created_at,
      };
    }),

  /**
   * Override AI decision
   */
  overrideAIDecision: protectedProcedure
    .input(
      z.object({
        scoreId: z.string(),
        reason: z.string().min(10, 'Reason must be at least 10 characters'),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Admin-only check
      if (ctx.user?.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
      }

      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      // Update score with override
      const result = await db
        .updateTable('lender_ai_scores')
        .set({
          override_reason: input.reason,
          override_by: ctx.user.id,
          override_at: new Date().toISOString(),
        })
        .where('id', '=', input.scoreId)
        .executeTakeFirst();

      if (result.numUpdatedRows === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Score not found' });
      }

      // Log audit trail
      await db
        .insertInto('lender_audit_logs')
        .values({
          id: crypto.randomUUID(),
          lender_id: ctx.user.lender_id || '',
          action: 'ai_score_override',
          entity_type: 'ai_score',
          entity_id: input.scoreId,
          changes: JSON.stringify({
            override_reason: input.reason,
            override_by: ctx.user.id,
          }),
          created_at: new Date().toISOString(),
        })
        .execute();

      return { success: true };
    }),

  /**
   * Get override history
   */
  getOverrideHistory: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input, ctx }) => {
      // Admin-only check
      if (ctx.user?.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
      }

      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      const overrides = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('override_reason', 'is not', null)
        .orderBy('override_at', 'desc')
        .limit(input.limit)
        .offset(input.offset)
        .execute();

      return overrides.map((override: any) => ({
        id: override.id,
        borrowerId: override.borrower_id,
        riskRating: override.risk_rating,
        overrideReason: override.override_reason,
        overrideBy: override.override_by,
        overrideAt: override.override_at,
      }));
    }),

  /**
   * Export scores to CSV
   */
  exportScores: protectedProcedure
    .input(
      z.object({
        dateRange: z.enum(['today', 'week', 'month', 'all']),
      })
    )
    .query(async ({ input, ctx }) => {
      // Admin-only check
      if (ctx.user?.role !== 'admin') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
      }

      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      // Calculate date range
      const now = new Date();
      let startDate = new Date();

      switch (input.dateRange) {
        case 'today':
          startDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          break;
        case 'all':
          startDate = new Date(0);
          break;
      }

      const scores = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('created_at', '>=', startDate.toISOString())
        .orderBy('created_at', 'desc')
        .execute();

      // Generate CSV
      const headers = [
        'Borrower ID',
        'Credit Score',
        'Risk Rating',
        'Risk Score',
        'Approval %',
        'Overridden',
        'Override Reason',
        'Created At',
      ];

      const rows = scores.map((score: any) => [
        score.borrower_id,
        score.credit_score,
        score.risk_rating,
        score.risk_score,
        score.approval_probability,
        !!score.override_reason ? 'Yes' : 'No',
        score.override_reason || '',
        new Date(score.created_at).toISOString(),
      ]);

      const csv = [headers, ...rows].map((row) => row.map((cell: any) => `"${cell}"`).join(',')).join('\n');

      return {
        filename: `ai-scores-${new Date().toISOString().split('T')[0]}.csv`,
        content: csv,
      };
    }),
});
