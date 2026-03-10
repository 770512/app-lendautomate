/**
 * Credit Scoring Engine
 * Analyzes borrower creditworthiness using Claude LLM
 */

import { invokeLLM } from '../../_core/llm';
import { aiConfig } from './config';
import type { CreditScoreInput, CreditScoreOutput, RiskFactor } from './types';

export class CreditScoringEngine {
  /**
   * Generate credit score for a borrower
   */
  static async generateCreditScore(input: CreditScoreInput): Promise<CreditScoreOutput> {
    if (!aiConfig.creditScoring.enabled) {
      throw new Error('Credit scoring is disabled');
    }

    try {
      // Build prompt for Claude
      const prompt = this.buildCreditScoringPrompt(input);

      // Call Claude LLM
      const response = await invokeLLM({
        messages: [
          {
            role: 'system',
            content: `You are an expert credit analyst for a private lending platform. Analyze borrower creditworthiness and provide a structured credit score assessment. Return a JSON object with the following structure:
{
  "creditScore": number (0-100),
  "riskLevel": "low" | "medium" | "high" | "critical",
  "riskFactors": [{"name": string, "severity": "low" | "medium" | "high", "description": string, "impact": number}],
  "strengths": [string],
  "concerns": [string],
  "recommendation": "approve" | "approve_with_conditions" | "decline" | "review",
  "confidence": number (0-100),
  "reasoning": string
}`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'credit_score_assessment',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                creditScore: { type: 'number', description: 'Credit score 0-100' },
                riskLevel: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                riskFactors: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      severity: { type: 'string', enum: ['low', 'medium', 'high'] },
                      description: { type: 'string' },
                      impact: { type: 'number' },
                    },
                    required: ['name', 'severity', 'description', 'impact'],
                  },
                },
                strengths: { type: 'array', items: { type: 'string' } },
                concerns: { type: 'array', items: { type: 'string' } },
                recommendation: { type: 'string', enum: ['approve', 'approve_with_conditions', 'decline', 'review'] },
                confidence: { type: 'number' },
                reasoning: { type: 'string' },
              },
              required: ['creditScore', 'riskLevel', 'riskFactors', 'strengths', 'concerns', 'recommendation', 'confidence', 'reasoning'],
              additionalProperties: false,
            },
          },
        },
      });

      // Parse response
      const content = response.choices[0].message.content;
      if (typeof content !== 'string') {
        throw new Error('Invalid LLM response format');
      }

      const parsed = JSON.parse(content);

      // Validate confidence threshold
      if (parsed.confidence < aiConfig.creditScoring.minConfidence * 100) {
        throw new Error(`Confidence ${parsed.confidence}% below minimum threshold`);
      }

      return {
        borrowerId: input.borrowerId,
        creditScore: Math.round(parsed.creditScore),
        riskLevel: parsed.riskLevel,
        riskFactors: parsed.riskFactors,
        strengths: parsed.strengths,
        concerns: parsed.concerns,
        recommendation: parsed.recommendation,
        confidence: Math.round(parsed.confidence),
        reasoning: parsed.reasoning,
        generatedAt: new Date(),
      };
    } catch (error) {
      console.error('[CreditScoring] Error generating credit score:', error);
      throw error;
    }
  }

  /**
   * Build detailed prompt for Claude
   */
  private static buildCreditScoringPrompt(input: CreditScoreInput): string {
    const { borrowerProfile, financialData, propertyData, loanAmount, loanTerm, loanType } = input;

    return `Analyze the following borrower and loan request for creditworthiness:

BORROWER PROFILE:
- Name: ${borrowerProfile.name}
- Business Type: ${borrowerProfile.businessType || 'N/A'}
- Years in Business: ${borrowerProfile.yearsInBusiness || 'N/A'}
- Previous Loans: ${borrowerProfile.previousLoans || 0}
- Credit History: ${borrowerProfile.creditHistory || 'Not provided'}

FINANCIAL DATA:
- Annual Income: $${financialData?.annualIncome?.toLocaleString() || 'N/A'}
- Net Worth: $${financialData?.netWorth?.toLocaleString() || 'N/A'}
- Liquid Assets: $${financialData?.liquidAssets?.toLocaleString() || 'N/A'}
- Debt-to-Income Ratio: ${financialData?.debtToIncomeRatio?.toFixed(2) || 'N/A'}%
- Credit Score: ${financialData?.creditScore || 'N/A'}
- Bankruptcy History: ${financialData?.bankruptcyHistory || 'None'}

LOAN REQUEST:
- Loan Type: ${loanType}
- Loan Amount: $${loanAmount.toLocaleString()}
- Loan Term: ${loanTerm} months
- LTV: ${propertyData ? ((loanAmount / propertyData.estimatedValue) * 100).toFixed(2) : 'N/A'}%

PROPERTY DATA:
- Address: ${propertyData?.address || 'N/A'}
- Property Type: ${propertyData?.propertyType || 'N/A'}
- Estimated Value: $${propertyData?.estimatedValue?.toLocaleString() || 'N/A'}
- Existing Liens: $${propertyData?.existingLiens?.toLocaleString() || 'None'}

Provide a comprehensive credit score assessment considering:
1. Financial strength and cash flow
2. Credit history and payment behavior
3. Loan structure and collateral coverage
4. Industry and business experience
5. Overall risk profile

Return a JSON object with your assessment.`;
  }

  /**
   * Calculate adjusted score based on risk factors
   */
  static calculateAdjustedScore(baseScore: number, riskFactors: RiskFactor[]): number {
    let adjustedScore = baseScore;

    for (const factor of riskFactors) {
      adjustedScore += factor.impact;
    }

    // Clamp score between 0 and 100
    return Math.max(0, Math.min(100, adjustedScore));
  }

  /**
   * Determine risk level from score
   */
  static determineRiskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
    const thresholds = aiConfig.creditScoring.scoreThresholds;

    if (score >= thresholds.low) return 'low';
    if (score >= thresholds.medium) return 'medium';
    if (score >= thresholds.high) return 'high';
    return 'critical';
  }

  /**
   * Get recommendation based on score
   */
  static getRecommendation(score: number): 'approve' | 'approve_with_conditions' | 'decline' | 'review' {
    if (score >= 75) return 'approve';
    if (score >= 50) return 'approve_with_conditions';
    if (score >= 25) return 'review';
    return 'decline';
  }
}
