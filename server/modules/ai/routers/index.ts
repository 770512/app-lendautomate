/**
 * AI Module Main Router
 * Aggregates all AI scoring procedures for deal origination
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../../../_core/trpc';
import { TRPCError } from '@trpc/server';
import { CreditScoringEngine } from '../creditScoringEngine';
import { DocumentAnalysisEngine } from '../core/documentAnalysis/engine';
import { RiskAssessmentEngine } from '../core/riskAssessment/engine';
import { getDb } from '../../../db';
import type { CreditScoreOutput, DocumentAnalysisOutput, RiskAssessmentOutput } from '../types';

export const aiRouter = router({
  /**
   * Score a borrower for deal origination
   * Runs credit scoring, document analysis, and risk assessment
   */
  scoreBorrower: protectedProcedure
    .input(
      z.object({
        borrowerId: z.string(),
        loanAmount: z.number(),
        loanTerm: z.number(),
        loanType: z.string(),
        propertyValue: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const db = await getDb() as any;
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        // Get borrower data
        const borrower = await db
          .selectFrom('lender_borrowers')
          .selectAll()
          .where('id', '=', input.borrowerId)
          .executeTakeFirst();

        if (!borrower) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Borrower not found' });
        }

        // Step 1: Credit Scoring
        const creditScore = await CreditScoringEngine.scoreBorrower({
          borrowerId: input.borrowerId,
          borrowerProfile: {
            name: borrower.name || '',
            email: borrower.email || '',
            phone: borrower.phone || '',
            creditScore: borrower.credit_score || 0,
            employmentStatus: borrower.employment_status || 'unknown',
            yearsEmployed: borrower.years_employed || 0,
            annualIncome: borrower.annual_income || 0,
            existingDebts: borrower.existing_debts || 0,
          },
          loanDetails: {
            amount: input.loanAmount,
            term: input.loanTerm,
            type: input.loanType,
          },
        });

        // Step 2: Document Analysis (if documents exist)
        let documentAnalysis: DocumentAnalysisOutput[] = [];
        const documents = await db
          .selectFrom('lender_documents')
          .selectAll()
          .where('borrower_id', '=', input.borrowerId)
          .execute();

        if (documents.length > 0) {
          for (const doc of documents) {
            try {
              const analysis = await DocumentAnalysisEngine.analyzeDocument({
                documentId: doc.id,
                documentType: doc.document_type as any,
                documentUrl: doc.file_url || '',
              });
              documentAnalysis.push(analysis);
            } catch (error) {
              console.error(`Failed to analyze document ${doc.id}:`, error);
              // Continue with other documents
            }
          }
        }

        // Step 3: Risk Assessment
        const riskAssessment = await RiskAssessmentEngine.assessRisk({
          borrowerId: input.borrowerId,
          creditScore,
          documentAnalysis,
          loanDetails: {
            amount: input.loanAmount,
            term: input.loanTerm,
            type: input.loanType,
          },
        });

        // Step 4: Save AI Score to Database
        const scoreId = crypto.randomUUID();
        await db
          .insertInto('lender_ai_scores')
          .values({
            id: scoreId,
            borrower_id: input.borrowerId,
            lender_id: ctx.user.lender_id || '',
            credit_score: creditScore.creditScore,
            risk_rating: riskAssessment.overallRiskRating,
            risk_score: riskAssessment.riskScore,
            approval_probability: riskAssessment.approvalProbability,
            credit_risk_factors: JSON.stringify(creditScore.riskFactors),
            risk_factors: JSON.stringify(riskAssessment.riskFactors),
            recommendations: JSON.stringify(riskAssessment.recommendations),
            documents: JSON.stringify(
              documentAnalysis.map((d) => ({
                type: d.documentType,
                confidence: d.confidence,
                status: d.validationStatus,
              }))
            ),
            created_at: new Date().toISOString(),
          })
          .execute();

        return {
          scoreId,
          creditScore,
          documentAnalysis,
          riskAssessment,
        };
      } catch (error) {
        console.error('Error scoring borrower:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to score borrower',
        });
      }
    }),

  /**
   * Get credit score for a borrower
   */
  getCreditScore: protectedProcedure
    .input(z.object({ borrowerId: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      const score = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('borrower_id', '=', input.borrowerId)
        .orderBy('created_at', 'desc')
        .executeTakeFirst();

      if (!score) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'No score found for borrower' });
      }

      return {
        creditScore: score.credit_score,
        riskRating: score.risk_rating,
        riskScore: score.risk_score,
        approvalProbability: score.approval_probability,
        generatedAt: score.created_at,
      };
    }),

  /**
   * Get full AI assessment for a borrower
   */
  getFullAssessment: protectedProcedure
    .input(z.object({ borrowerId: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      const score = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('borrower_id', '=', input.borrowerId)
        .orderBy('created_at', 'desc')
        .executeTakeFirst();

      if (!score) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'No assessment found for borrower' });
      }

      return {
        creditScore: score.credit_score,
        riskRating: score.risk_rating,
        riskScore: score.risk_score,
        approvalProbability: score.approval_probability,
        creditRiskFactors: score.credit_risk_factors ? JSON.parse(score.credit_risk_factors) : [],
        riskFactors: score.risk_factors ? JSON.parse(score.risk_factors) : [],
        recommendations: score.recommendations ? JSON.parse(score.recommendations) : [],
        documents: score.documents ? JSON.parse(score.documents) : [],
        generatedAt: score.created_at,
      };
    }),

  /**
   * Quick score check (no mutation, just query)
   */
  quickScore: protectedProcedure
    .input(
      z.object({
        creditScore: z.number(),
        annualIncome: z.number(),
        existingDebts: z.number(),
        loanAmount: z.number(),
        propertyValue: z.number().optional(),
      })
    )
    .query(async ({ input }) => {
      // Calculate quick risk score based on inputs
      let riskScore = 100;

      // Credit score impact (40%)
      const creditScoreImpact = Math.min(100, (input.creditScore / 850) * 100);
      riskScore = riskScore * 0.4 + creditScoreImpact * 0.4;

      // Debt-to-income ratio impact (30%)
      const monthlyIncome = input.annualIncome / 12;
      const monthlyDebts = input.existingDebts / 12;
      const dtiRatio = monthlyDebts / monthlyIncome;
      const dtiScore = Math.max(0, 100 - dtiRatio * 100);
      riskScore = riskScore * 0.7 + dtiScore * 0.3;

      // LTV impact (30%)
      let ltvScore = 100;
      if (input.propertyValue) {
        const ltv = (input.loanAmount / input.propertyValue) * 100;
        ltvScore = Math.max(0, 100 - (ltv - 80) * 2); // Penalize LTV > 80%
      }
      riskScore = riskScore * 0.7 + ltvScore * 0.3;

      // Determine risk rating
      let riskRating: 'low' | 'medium' | 'high' | 'critical';
      if (riskScore >= 80) riskRating = 'low';
      else if (riskScore >= 60) riskRating = 'medium';
      else if (riskScore >= 40) riskRating = 'high';
      else riskRating = 'critical';

      // Calculate approval probability
      const approvalProbability = Math.round(riskScore);

      return {
        riskScore: Math.round(riskScore),
        riskRating,
        approvalProbability,
        dtiRatio: Math.round(dtiRatio * 100) / 100,
        creditScoreImpact: Math.round(creditScoreImpact),
      };
    }),

  /**
   * Batch score multiple borrowers
   */
  batchScore: protectedProcedure
    .input(
      z.object({
        borrowerIds: z.array(z.string()),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb() as any;
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      const scores = await db
        .selectFrom('lender_ai_scores')
        .selectAll()
        .where('borrower_id', 'in', input.borrowerIds)
        .orderBy('created_at', 'desc')
        .execute();

      return scores.map((score: any) => ({
        borrowerId: score.borrower_id,
        creditScore: score.credit_score,
        riskRating: score.risk_rating,
        riskScore: score.risk_score,
        approvalProbability: score.approval_probability,
        generatedAt: score.created_at,
      }));
    }),

  /**
   * Get scoring statistics
   */
  getScoringStats: protectedProcedure
    .input(
      z.object({
        dateRange: z.enum(['today', 'week', 'month', 'all']).default('month'),
      })
    )
    .query(async ({ input, ctx }) => {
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
        .where('lender_id', '=', ctx.user.lender_id || '')
        .execute();

      const avgCreditScore = scores.length > 0 ? scores.reduce((sum: any, s: any) => sum + s.credit_score, 0) / scores.length : 0;
      const avgRiskScore = scores.length > 0 ? scores.reduce((sum: any, s: any) => sum + s.risk_score, 0) / scores.length : 0;
      const avgApprovalProb = scores.length > 0 ? scores.reduce((sum: any, s: any) => sum + s.approval_probability, 0) / scores.length : 0;

      const riskDistribution = {
        low: scores.filter((s: any) => s.risk_rating === 'low').length,
        medium: scores.filter((s: any) => s.risk_rating === 'medium').length,
        high: scores.filter((s: any) => s.risk_rating === 'high').length,
        critical: scores.filter((s: any) => s.risk_rating === 'critical').length,
      };

      return {
        totalScores: scores.length,
        avgCreditScore: Math.round(avgCreditScore),
        avgRiskScore: Math.round(avgRiskScore),
        avgApprovalProbability: Math.round(avgApprovalProb),
        riskDistribution,
      };
    }),
});
