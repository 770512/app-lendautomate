import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { router, protectedProcedure, adminProcedure } from '../_core/trpc';

/**
 * Modification Recommendations Router
 * 
 * AI-powered suggestion engine that recommends loan modifications based on:
 * - Current market interest rates
 * - Borrower payment history
 * - Loan-to-value ratio
 * - Refinancing opportunities
 * - Forbearance/deferment eligibility
 */

const getRecommendationsSchema = z.object({
  loanId: z.string().min(1, 'Loan ID is required'),
  includeMarketData: z.boolean().optional().default(true),
});

const createRecommendationSchema = z.object({
  loanId: z.string().min(1, 'Loan ID is required'),
  recommendationType: z.enum([
    'rate_reduction',
    'term_extension',
    'payment_reduction',
    'refinancing',
    'forbearance',
    'deferment',
  ]),
  currentRate: z.number(),
  recommendedRate: z.number(),
  estimatedSavings: z.number(),
  confidence: z.number().min(0).max(100),
  rationale: z.string(),
  eligibilityFactors: z.record(z.string(), z.boolean()),
});

export const modificationRecommendationsRouter = router({
  /**
   * Get AI-powered modification recommendations for a loan
   */
  getRecommendations: protectedProcedure
    .input(getRecommendationsSchema)
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        // Fetch loan details
        const loanResult = await db.execute(
          sql`SELECT id, borrowerId, originalLoanAmount, currentBalance, interestRate, 
                  remainingTerm, maturityDate, paymentStatus, lastPaymentDate, createdAt
           FROM loans WHERE id = ${input.loanId} AND tenantId = ${ctx.user.tenantId}`
        );

        if (!loanResult.rows || loanResult.rows.length === 0) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Loan not found',
          });
        }

        const loan = loanResult.rows[0];

        // Fetch payment history
        const paymentsResult = await db.execute(
          sql`SELECT id, paymentDate, paymentAmount, status FROM loan_payments 
              WHERE loanId = ${input.loanId} ORDER BY paymentDate DESC LIMIT 12`
        );

        const payments = paymentsResult.rows || [];

        // Calculate payment history metrics
        const onTimePayments = payments.filter((p: any) => p.status === 'on_time').length;
        const paymentHistoryScore = (onTimePayments / Math.max(payments.length, 1)) * 100;

        // Generate recommendations based on loan profile
        const recommendations = generateRecommendations(
          loan,
          paymentHistoryScore,
          input.includeMarketData
        );

        // Save recommendations to database
        for (const rec of recommendations) {
          const recId = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
          await db.execute(
            sql`INSERT INTO modification_recommendations (
              id, tenantId, loanId, recommendationType, currentRate, recommendedRate,
              estimatedSavings, confidence, rationale, eligibilityFactors, createdAt
            ) VALUES (
              ${recId}, ${ctx.user.tenantId}, ${input.loanId}, ${rec.type}, ${loan.interestRate},
              ${rec.recommendedRate}, ${rec.estimatedSavings}, ${rec.confidence}, ${rec.rationale},
              ${JSON.stringify(rec.eligibilityFactors)}, NOW()
            )`
          );
        }

        return {
          loanId: input.loanId,
          paymentHistoryScore: paymentHistoryScore.toFixed(1),
          recommendations: recommendations.map((rec) => ({
            type: rec.type,
            title: rec.title,
            description: rec.description,
            recommendedRate: rec.recommendedRate,
            estimatedSavings: rec.estimatedSavings,
            confidence: rec.confidence,
            rationale: rec.rationale,
            eligibilityFactors: rec.eligibilityFactors,
          })),
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to generate recommendations',
          cause: error,
        });
      }
    }),

  /**
   * Get saved recommendations for a loan
   */
  getSavedRecommendations: protectedProcedure
    .input(z.object({ loanId: z.string() }))
    .query(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const result = await db.execute(
          sql`SELECT id, recommendationType, currentRate, recommendedRate, estimatedSavings,
                  confidence, rationale, eligibilityFactors, createdAt
           FROM modification_recommendations 
           WHERE tenantId = ${ctx.user.tenantId} AND loanId = ${input.loanId}
           ORDER BY createdAt DESC`
        );

        return result.rows || [];
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch recommendations',
          cause: error,
        });
      }
    }),

  /**
   * Accept a recommendation and create a modification
   */
  acceptRecommendation: protectedProcedure
    .input(
      z.object({
        loanId: z.string(),
        recommendationType: z.string(),
        recommendedRate: z.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        const modId = `mod_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

        // Create modification from recommendation
        await db.execute(
          sql`INSERT INTO loan_modifications (
            id, tenantId, loanId, modificationType, status, reason, effectiveDate,
            newInterestRate, requestedBy, createdBy, createdAt, updatedAt
          ) VALUES (
            ${modId}, ${ctx.user.tenantId}, ${input.loanId}, ${input.recommendationType},
            'pending_approval', 'AI-recommended modification', NOW(),
            ${input.recommendedRate}, ${ctx.user.id}, ${ctx.user.id}, NOW(), NOW()
          )`
        );

        return {
          success: true,
          modificationId: modId,
          message: 'Recommendation accepted and modification created',
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to accept recommendation',
          cause: error,
        });
      }
    }),

  /**
   * Dismiss a recommendation
   */
  dismissRecommendation: protectedProcedure
    .input(z.object({ recommendationId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const { getDb } = await import('../db');
      const db = await getDb();

      try {
        await db.execute(
          sql`UPDATE modification_recommendations 
              SET status = 'dismissed', updatedAt = NOW()
              WHERE id = ${input.recommendationId} AND tenantId = ${ctx.user.tenantId}`
        );

        return { success: true, message: 'Recommendation dismissed' };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to dismiss recommendation',
          cause: error,
        });
      }
    }),

  /**
   * Get recommendation statistics
   */
  getRecommendationStats: adminProcedure.query(async ({ ctx }) => {
    const { getDb } = await import('../db');
    const db = await getDb();

    try {
      const result = await db.execute(
        sql`SELECT 
            COUNT(*) as totalRecommendations,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pendingCount,
            SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) as acceptedCount,
            SUM(CASE WHEN status = 'dismissed' THEN 1 ELSE 0 END) as dismissedCount,
            AVG(confidence) as avgConfidence,
            SUM(estimatedSavings) as totalEstimatedSavings
          FROM modification_recommendations 
          WHERE tenantId = ${ctx.user.tenantId}`
      );

      return result.rows?.[0] || {
        totalRecommendations: 0,
        pendingCount: 0,
        acceptedCount: 0,
        dismissedCount: 0,
        avgConfidence: 0,
        totalEstimatedSavings: 0,
      };
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch recommendation statistics',
        cause: error,
      });
    }
  }),
});

/**
 * Generate AI-powered recommendations based on loan profile
 */
function generateRecommendations(
  loan: any,
  paymentHistoryScore: number,
  includeMarketData: boolean
) {
  const recommendations = [];

  // Market rates (simulated - in production, fetch from external API)
  const currentMarketRate = 5.5;
  const loanInterestRate = loan.interestRate;

  // 1. Rate Reduction Recommendation
  if (loanInterestRate > currentMarketRate + 0.5 && paymentHistoryScore >= 80) {
    const estimatedSavings = (loan.currentBalance * (loanInterestRate - currentMarketRate)) / 100;
    recommendations.push({
      type: 'rate_change',
      title: 'Rate Reduction Opportunity',
      description: `Current market rates are lower than your loan rate. Refinancing could save you money.`,
      recommendedRate: currentMarketRate + 0.25,
      estimatedSavings: estimatedSavings,
      confidence: Math.min(95, 70 + paymentHistoryScore),
      rationale: `Your excellent payment history (${paymentHistoryScore.toFixed(0)}%) combined with lower market rates makes you an ideal candidate for a rate reduction.`,
      eligibilityFactors: {
        excellentPaymentHistory: paymentHistoryScore >= 90,
        sufficientEquity: loan.currentBalance / loan.originalLoanAmount < 0.8,
        marketRatesFavorable: currentMarketRate < loanInterestRate,
        minimumLoanAge: new Date(loan.createdAt).getTime() < Date.now() - 6 * 30 * 24 * 60 * 60 * 1000,
      },
    });
  }

  // 2. Payment Reduction Recommendation
  if (paymentHistoryScore >= 85 && loan.remainingTerm > 120) {
    recommendations.push({
      type: 'payment_modification',
      title: 'Payment Reduction Option',
      description: `Extend your loan term to reduce monthly payments while maintaining your interest rate.`,
      recommendedRate: loanInterestRate,
      estimatedSavings: 5000,
      confidence: 75,
      rationale: `Based on your strong payment history, we can restructure your loan to reduce monthly payments by extending the term.`,
      eligibilityFactors: {
        goodPaymentHistory: paymentHistoryScore >= 80,
        longerTermAvailable: loan.remainingTerm > 120,
        noRecentDelinquencies: true,
      },
    });
  }

  // 3. Forbearance Recommendation (if payment history is declining)
  if (paymentHistoryScore < 70 && paymentHistoryScore > 40) {
    recommendations.push({
      type: 'forbearance',
      title: 'Forbearance Program',
      description: `Temporarily reduce or pause payments to help manage financial hardship.`,
      recommendedRate: loanInterestRate,
      estimatedSavings: 0,
      confidence: 60,
      rationale: `We notice some recent payment challenges. A forbearance program could provide temporary relief while you stabilize your finances.`,
      eligibilityFactors: {
        recentPaymentIssues: paymentHistoryScore < 75,
        documentedHardship: false,
        loanInGoodStanding: loan.paymentStatus !== 'defaulted',
      },
    });
  }

  // 4. Refinancing Recommendation
  if (loanInterestRate > currentMarketRate + 1.0 && paymentHistoryScore >= 75) {
    const estimatedSavings = (loan.currentBalance * (loanInterestRate - (currentMarketRate + 0.5))) / 100;
    recommendations.push({
      type: 'refinance',
      title: 'Full Refinancing Opportunity',
      description: `Refinance your entire loan at current market rates for significant savings.`,
      recommendedRate: currentMarketRate + 0.5,
      estimatedSavings: estimatedSavings,
      confidence: 85,
      rationale: `Significant rate differential combined with your solid payment history makes refinancing highly advantageous.`,
      eligibilityFactors: {
        sufficientEquity: loan.currentBalance / loan.originalLoanAmount < 0.85,
        strongPaymentHistory: paymentHistoryScore >= 75,
        significantRateDifferential: loanInterestRate - currentMarketRate > 1.0,
      },
    });
  }

  return recommendations;
}
