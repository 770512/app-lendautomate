/**
 * Credit Scoring Engine Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreditScoringEngine } from '../creditScoringEngine';
import type { CreditScoreInput } from '../types';

// Mock the LLM
vi.mock('../../../_core/llm', () => ({
  invokeLLM: vi.fn(),
}));

describe('CreditScoringEngine', () => {
  const mockInput: CreditScoreInput = {
    borrowerId: 'borrower-123',
    loanAmount: 500000,
    loanTerm: 12,
    loanType: 'bridge',
    borrowerProfile: {
      name: 'John Doe',
      email: 'john@example.com',
      businessType: 'Real Estate Developer',
      yearsInBusiness: 10,
      previousLoans: 5,
    },
    financialData: {
      annualIncome: 250000,
      netWorth: 1000000,
      liquidAssets: 200000,
      debtToIncomeRatio: 0.3,
      creditScore: 750,
    },
    propertyData: {
      address: '123 Main St',
      propertyType: 'Commercial',
      estimatedValue: 2000000,
      existingLiens: 500000,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generateCreditScore', () => {
    it('should generate credit score successfully', async () => {
      const { invokeLLM } = await import('../../../_core/llm');
      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                creditScore: 85,
                riskLevel: 'low',
                riskFactors: [],
                strengths: ['Strong financial profile', 'Good credit history'],
                concerns: [],
                recommendation: 'approve',
                confidence: 95,
                reasoning: 'Excellent borrower profile',
              }),
            },
          },
        ],
      } as any);

      const result = await CreditScoringEngine.generateCreditScore(mockInput);

      expect(result.borrowerId).toBe('borrower-123');
      expect(result.creditScore).toBe(85);
      expect(result.riskLevel).toBe('low');
      expect(result.recommendation).toBe('approve');
      expect(result.confidence).toBe(95);
    });

    it('should handle low confidence scores', async () => {
      const { invokeLLM } = await import('../../../_core/llm');
      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                creditScore: 50,
                riskLevel: 'medium',
                riskFactors: [
                  {
                    name: 'Limited financial data',
                    severity: 'medium',
                    description: 'Insufficient financial information',
                    impact: -15,
                  },
                ],
                strengths: [],
                concerns: ['Incomplete documentation'],
                recommendation: 'review',
                confidence: 45,
                reasoning: 'Insufficient data for confident assessment',
              }),
            },
          },
        ],
      } as any);

      await expect(CreditScoringEngine.generateCreditScore(mockInput)).rejects.toThrow(
        'Confidence 45% below minimum threshold'
      );
    });

    it('should handle LLM errors gracefully', async () => {
      const { invokeLLM } = await import('../../../_core/llm');
      vi.mocked(invokeLLM).mockRejectedValueOnce(new Error('LLM service unavailable'));

      await expect(CreditScoringEngine.generateCreditScore(mockInput)).rejects.toThrow(
        'LLM service unavailable'
      );
    });
  });

  describe('calculateAdjustedScore', () => {
    it('should calculate adjusted score with risk factors', () => {
      const baseScore = 80;
      const riskFactors = [
        { name: 'Factor 1', severity: 'medium' as const, description: 'Test', impact: -10 },
        { name: 'Factor 2', severity: 'low' as const, description: 'Test', impact: -5 },
      ];

      const adjusted = CreditScoringEngine.calculateAdjustedScore(baseScore, riskFactors);
      expect(adjusted).toBe(65); // 80 - 10 - 5
    });

    it('should clamp score between 0 and 100', () => {
      const result1 = CreditScoringEngine.calculateAdjustedScore(100, [
        { name: 'Test', severity: 'high', description: 'Test', impact: -50 },
      ]);
      expect(result1).toBe(50);

      const result2 = CreditScoringEngine.calculateAdjustedScore(10, [
        { name: 'Test', severity: 'high', description: 'Test', impact: -50 },
      ]);
      expect(result2).toBe(0);

      const result3 = CreditScoringEngine.calculateAdjustedScore(90, [
        { name: 'Test', severity: 'low', description: 'Test', impact: 50 },
      ]);
      expect(result3).toBe(100);
    });
  });

  describe('determineRiskLevel', () => {
    it('should determine risk level from score', () => {
      expect(CreditScoringEngine.determineRiskLevel(85)).toBe('low');
      expect(CreditScoringEngine.determineRiskLevel(60)).toBe('medium');
      expect(CreditScoringEngine.determineRiskLevel(40)).toBe('high');
      expect(CreditScoringEngine.determineRiskLevel(15)).toBe('critical');
    });
  });

  describe('getRecommendation', () => {
    it('should get recommendation based on score', () => {
      expect(CreditScoringEngine.getRecommendation(80)).toBe('approve');
      expect(CreditScoringEngine.getRecommendation(60)).toBe('approve_with_conditions');
      expect(CreditScoringEngine.getRecommendation(35)).toBe('review');
      expect(CreditScoringEngine.getRecommendation(15)).toBe('decline');
    });
  });
});
