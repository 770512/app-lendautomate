import { router, protectedProcedure, publicProcedure } from '../_core/trpc';
import { z } from 'zod';
import { db } from '../db';
import { loanApplications, underwritingDecisions, riskScores } from '../../drizzle/schema';
import { invokeLLM } from '../_core/llm';
import { TRPCError } from '@trpc/server';

/**
 * Underwriting Router
 * 
 * Features:
 * - AI-powered risk scoring using LLM
 * - Automated underwriting decisions
 * - Rule-based approval logic
 * - Document analysis
 * - Decision tracking and audit trail
 */

export interface LoanApplication {
  id: string;
  borrowerId: string;
  loanAmount: number;
  loanTerm: number;
  purpose: string;
  propertyValue?: number;
  creditScore?: number;
  debtToIncomeRatio?: number;
  employmentStatus: string;
  annualIncome: number;
  status: 'pending' | 'approved' | 'rejected' | 'manual_review';
  createdAt: Date;
}

export interface RiskScoreResult {
  overallScore: number; // 0-100
  creditRisk: number;
  incomeRisk: number;
  debtRisk: number;
  propertyRisk: number;
  employmentRisk: number;
  recommendation: 'auto_approve' | 'auto_reject' | 'manual_review';
  reasoning: string;
  factors: Record<string, string>;
}

export const underwritingRouter = router({
  /**
   * Calculate AI risk score for a loan application
   */
  calculateRiskScore: protectedProcedure
    .input(
      z.object({
        applicationId: z.string(),
        borrowerId: z.string(),
        loanAmount: z.number(),
        loanTerm: z.number(),
        purpose: z.string(),
        propertyValue: z.number().optional(),
        creditScore: z.number().optional(),
        debtToIncomeRatio: z.number().optional(),
        employmentStatus: z.string(),
        annualIncome: z.number(),
        employmentHistory: z.string().optional(),
        savingsAmount: z.number().optional(),
        existingDebts: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Build LLM prompt for risk assessment
        const prompt = `You are an expert loan underwriter. Analyze the following loan application and provide a risk assessment.

Loan Application Details:
- Loan Amount: $${input.loanAmount.toLocaleString()}
- Loan Term: ${input.loanTerm} months
- Purpose: ${input.purpose}
- Property Value: ${input.propertyValue ? `$${input.propertyValue.toLocaleString()}` : 'N/A'}
- Credit Score: ${input.creditScore || 'Not provided'}
- Debt-to-Income Ratio: ${input.debtToIncomeRatio ? `${(input.debtToIncomeRatio * 100).toFixed(1)}%` : 'Not provided'}
- Employment Status: ${input.employmentStatus}
- Annual Income: $${input.annualIncome.toLocaleString()}
- Employment History: ${input.employmentHistory || 'Not provided'}
- Savings: ${input.savingsAmount ? `$${input.savingsAmount.toLocaleString()}` : 'Not provided'}
- Existing Debts: ${input.existingDebts ? `$${input.existingDebts.toLocaleString()}` : 'Not provided'}

Provide a JSON response with:
{
  "overallScore": <0-100>,
  "creditRisk": <0-100>,
  "incomeRisk": <0-100>,
  "debtRisk": <0-100>,
  "propertyRisk": <0-100>,
  "employmentRisk": <0-100>,
  "recommendation": "<auto_approve|auto_reject|manual_review>",
  "reasoning": "<brief explanation>",
  "factors": {
    "key_factor_1": "explanation",
    "key_factor_2": "explanation"
  }
}`;

        // Call LLM for risk assessment
        const response = await invokeLLM({
          messages: [
            {
              role: 'system',
              content:
                'You are an expert loan underwriter. Analyze loan applications and provide risk assessments in JSON format.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'risk_assessment',
              strict: true,
              schema: {
                type: 'object',
                properties: {
                  overallScore: { type: 'number', description: 'Overall risk score 0-100' },
                  creditRisk: { type: 'number', description: 'Credit risk score 0-100' },
                  incomeRisk: { type: 'number', description: 'Income risk score 0-100' },
                  debtRisk: { type: 'number', description: 'Debt risk score 0-100' },
                  propertyRisk: { type: 'number', description: 'Property risk score 0-100' },
                  employmentRisk: { type: 'number', description: 'Employment risk score 0-100' },
                  recommendation: {
                    type: 'string',
                    enum: ['auto_approve', 'auto_reject', 'manual_review'],
                  },
                  reasoning: { type: 'string' },
                  factors: { type: 'object', additionalProperties: { type: 'string' } },
                },
                required: [
                  'overallScore',
                  'creditRisk',
                  'incomeRisk',
                  'debtRisk',
                  'propertyRisk',
                  'employmentRisk',
                  'recommendation',
                  'reasoning',
                  'factors',
                ],
                additionalProperties: false,
              },
            },
          },
        });

        const content = response.choices[0].message.content;
        const riskAssessment = JSON.parse(content) as RiskScoreResult;

        // Store risk score in database
        await db.insert(riskScores).values({
          id: `risk_${Date.now()}`,
          applicationId: input.applicationId,
          overallScore: riskAssessment.overallScore,
          creditRisk: riskAssessment.creditRisk,
          incomeRisk: riskAssessment.incomeRisk,
          debtRisk: riskAssessment.debtRisk,
          propertyRisk: riskAssessment.propertyRisk,
          employmentRisk: riskAssessment.employmentRisk,
          recommendation: riskAssessment.recommendation,
          reasoning: riskAssessment.reasoning,
          factors: JSON.stringify(riskAssessment.factors),
          createdAt: new Date(),
        });

        console.log(`[Underwriting] Risk score calculated for application ${input.applicationId}`);

        return {
          success: true,
          riskScore: riskAssessment,
        };
      } catch (error) {
        console.error('[Underwriting] Error calculating risk score:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to calculate risk score',
        });
      }
    }),

  /**
   * Get underwriting decision based on dynamic rules
   */
  getUnderwritingDecision: protectedProcedure
    .input(
      z.object({
        applicationId: z.string(),
        riskScore: z.number(),
        loanAmount: z.number(),
        loanTerm: z.number(),
        creditScore: z.number().optional(),
        employmentStatus: z.string().optional(),
        loanPurpose: z.string().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        // Fetch all active rules ordered by priority
        const rules = await db.query.underwritingRules.findMany({
          where: (rules, { eq }) => eq(rules.isActive, true),
          orderBy: (rules, { asc }) => [asc(rules.priority)],
        });

        let decision: 'approved' | 'rejected' | 'manual_review' = 'manual_review';
        let reason = 'No matching rules found';
        let matchedRuleId = '';

        // Evaluate rules in priority order
        for (const rule of rules) {
          const conditions = JSON.parse(rule.conditions || '{}');
          let ruleMatches = true;

          // Check all conditions
          if (conditions.minRiskScore !== undefined && input.riskScore < conditions.minRiskScore) {
            ruleMatches = false;
          }
          if (conditions.maxRiskScore !== undefined && input.riskScore > conditions.maxRiskScore) {
            ruleMatches = false;
          }
          if (conditions.minCreditScore !== undefined && input.creditScore && input.creditScore < conditions.minCreditScore) {
            ruleMatches = false;
          }
          if (conditions.maxLoanAmount !== undefined && input.loanAmount > conditions.maxLoanAmount) {
            ruleMatches = false;
          }
          if (conditions.minLoanAmount !== undefined && input.loanAmount < conditions.minLoanAmount) {
            ruleMatches = false;
          }
          if (conditions.minLoanTerm !== undefined && input.loanTerm < conditions.minLoanTerm) {
            ruleMatches = false;
          }
          if (conditions.maxLoanTerm !== undefined && input.loanTerm > conditions.maxLoanTerm) {
            ruleMatches = false;
          }
          if (conditions.employmentStatus && input.employmentStatus && !conditions.employmentStatus.includes(input.employmentStatus)) {
            ruleMatches = false;
          }
          if (conditions.loanPurpose && input.loanPurpose && !conditions.loanPurpose.includes(input.loanPurpose)) {
            ruleMatches = false;
          }

          // If rule matches, apply decision
          if (ruleMatches) {
            decision = rule.ruleType as 'approved' | 'rejected' | 'manual_review';
            reason = `Matched rule: ${rule.name}`;
            matchedRuleId = rule.id;
            break; // First matching rule wins
          }
        }

        // Store decision
        await db.insert(underwritingDecisions).values({
          id: `decision_${Date.now()}`,
          applicationId: input.applicationId,
          decision,
          reason,
          riskScore: input.riskScore,
          decidedBy: ctx.user?.id || 'system',
          decidedAt: new Date(),
          createdAt: new Date(),
        });

        console.log(`[Underwriting] Decision made for application ${input.applicationId}: ${decision}`);

        return {
          success: true,
          decision,
          reason,
          riskScore: input.riskScore,
        };
      } catch (error) {
        console.error('[Underwriting] Error getting decision:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get underwriting decision',
        });
      }
    }),

  /**
   * Get all underwriting decisions for an application
   */
  getApplicationDecisions: protectedProcedure
    .input(z.object({ applicationId: z.string() }))
    .query(async ({ input }) => {
      try {
        const decisions = await db.query.underwritingDecisions.findMany({
          where: (decisions, { eq }) => eq(decisions.applicationId, input.applicationId),
          orderBy: (decisions, { desc }) => [desc(decisions.createdAt)],
        });

        return {
          success: true,
          decisions: decisions.map((d) => ({
            id: d.id,
            decision: d.decision,
            reason: d.reason,
            riskScore: d.riskScore,
            decidedBy: d.decidedBy,
            decidedAt: d.decidedAt,
          })),
        };
      } catch (error) {
        console.error('[Underwriting] Error getting decisions:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get decisions',
        });
      }
    }),

  /**
   * Get risk score history for an application
   */
  getRiskScoreHistory: protectedProcedure
    .input(z.object({ applicationId: z.string() }))
    .query(async ({ input }) => {
      try {
        const scores = await db.query.riskScores.findMany({
          where: (scores, { eq }) => eq(scores.applicationId, input.applicationId),
          orderBy: (scores, { desc }) => [desc(scores.createdAt)],
        });

        return {
          success: true,
          scores: scores.map((s) => ({
            id: s.id,
            overallScore: s.overallScore,
            creditRisk: s.creditRisk,
            incomeRisk: s.incomeRisk,
            debtRisk: s.debtRisk,
            propertyRisk: s.propertyRisk,
            employmentRisk: s.employmentRisk,
            recommendation: s.recommendation,
            reasoning: s.reasoning,
            createdAt: s.createdAt,
          })),
        };
      } catch (error) {
        console.error('[Underwriting] Error getting risk scores:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get risk scores',
        });
      }
    }),

  /**
   * Override underwriting decision (admin only)
   */
  overrideDecision: protectedProcedure
    .input(
      z.object({
        applicationId: z.string(),
        newDecision: z.enum(['approved', 'rejected', 'manual_review']),
        reason: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Check admin permission
        if (ctx.user?.role !== 'admin') {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Only admins can override decisions',
          });
        }

        // Store override decision
        await db.insert(underwritingDecisions).values({
          id: `decision_override_${Date.now()}`,
          applicationId: input.applicationId,
          decision: input.newDecision,
          reason: `OVERRIDE: ${input.reason}`,
          decidedBy: ctx.user.id,
          decidedAt: new Date(),
          createdAt: new Date(),
        });

        console.log(
          `[Underwriting] Decision overridden for application ${input.applicationId} by ${ctx.user.id}`
        );

        return {
          success: true,
          message: 'Decision overridden successfully',
        };
      } catch (error) {
        console.error('[Underwriting] Error overriding decision:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to override decision',
        });
      }
    }),

  /**
   * Get underwriting statistics
   */
  getUnderwritingStats: protectedProcedure
    .input(
      z.object({
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const decisions = await db.query.underwritingDecisions.findMany();

        const stats = {
          total: decisions.length,
          approved: decisions.filter((d) => d.decision === 'approved').length,
          rejected: decisions.filter((d) => d.decision === 'rejected').length,
          manualReview: decisions.filter((d) => d.decision === 'manual_review').length,
          approvalRate: 0,
          averageRiskScore: 0,
        };

        if (stats.total > 0) {
          stats.approvalRate = (stats.approved / stats.total) * 100;
          const totalRiskScore = decisions.reduce((sum, d) => sum + (d.riskScore || 0), 0);
          stats.averageRiskScore = totalRiskScore / stats.total;
        }

        return {
          success: true,
          stats,
        };
      } catch (error) {
        console.error('[Underwriting] Error getting stats:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get stats',
        });
      }
    }),
});
