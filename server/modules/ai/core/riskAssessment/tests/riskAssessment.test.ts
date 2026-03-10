/**
 * Risk Assessment Tests
 */

import { describe, it, expect } from 'vitest';
import { RiskAssessmentEngine } from '../engine';
import type { RiskAssessmentInput, CreditScoreOutput, DocumentAnalysisOutput } from '../../../types';

describe('RiskAssessmentEngine', () => {
  const mockCreditScore: CreditScoreOutput = {
    borrowerId: 'borrower-123',
    creditScore: 750,
    riskFactors: [
      {
        name: 'Low credit score',
        severity: 'low',
        description: 'Credit score below 700',
        impact: -5,
      },
    ],
    strengths: ['Stable employment', 'No recent delinquencies'],
    generatedAt: new Date(),
  };

  const mockBankStatement: DocumentAnalysisOutput = {
    documentId: 'doc-1',
    documentType: 'bank_statement',
    extractedData: {
      account_holder_name: 'John Doe',
      closing_balance: 150000,
      average_balance: 140000,
      total_deposits: 500000,
      total_withdrawals: 450000,
    },
    confidence: 95,
    validationStatus: 'valid',
    warnings: [],
    keyMetrics: {
      closing_balance: 150000,
      average_balance: 140000,
      total_deposits: 500000,
      total_withdrawals: 450000,
    },
    generatedAt: new Date(),
  };

  const mockTaxReturn: DocumentAnalysisOutput = {
    documentId: 'doc-2',
    documentType: 'tax_return',
    extractedData: {
      taxpayer_name: 'John Doe',
      tax_year: 2023,
      gross_income: 250000,
      adjusted_gross_income: 240000,
      total_tax: 50000,
    },
    confidence: 92,
    validationStatus: 'valid',
    warnings: [],
    keyMetrics: {
      gross_income: 250000,
      adjusted_gross_income: 240000,
      total_tax: 50000,
    },
    generatedAt: new Date(),
  };

  const mockAppraisal: DocumentAnalysisOutput = {
    documentId: 'doc-3',
    documentType: 'property_appraisal',
    extractedData: {
      property_address: '123 Main St',
      appraised_value: 1000000,
      property_type: 'Single Family',
      condition: 'Good',
      square_footage: 3500,
    },
    confidence: 90,
    validationStatus: 'valid',
    warnings: [],
    keyMetrics: {
      appraised_value: 1000000,
    },
    generatedAt: new Date(),
  };

  const loanDetails = {
    amount: 600000,
    term: 24,
    type: 'bridge',
  };

  describe('assessRisk', () => {
    it('should assess low risk for strong borrower', async () => {
      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-123',
        creditScore: mockCreditScore,
        documentAnalysis: [mockBankStatement, mockTaxReturn, mockAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.borrowerId).toBe('borrower-123');
      expect(result.riskScore).toBeGreaterThan(70);
      expect(result.overallRiskRating).toBe('low');
      expect(result.approvalProbability).toBeGreaterThan(80);
    });

    it('should assess high risk for weak borrower', async () => {
      const weakCreditScore: CreditScoreOutput = {
        ...mockCreditScore,
        creditScore: 550,
        riskFactors: [
          {
            name: 'Very low credit score',
            severity: 'high',
            description: 'Credit score below 600',
            impact: -30,
          },
          {
            name: 'Recent bankruptcy',
            severity: 'high',
            description: 'Bankruptcy filed within 2 years',
            impact: -25,
          },
        ],
      };

      const weakBankStatement: DocumentAnalysisOutput = {
        ...mockBankStatement,
        extractedData: {
          ...mockBankStatement.extractedData,
          closing_balance: 5000,
          average_balance: 3000,
        },
      };

      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-456',
        creditScore: weakCreditScore,
        documentAnalysis: [weakBankStatement, mockTaxReturn, mockAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.riskScore).toBeLessThan(50);
      expect(['high', 'critical']).toContain(result.overallRiskRating);
      expect(result.approvalProbability).toBeLessThan(60);
    });

    it('should penalize high LTV', async () => {
      const highLtvAppraisal: DocumentAnalysisOutput = {
        ...mockAppraisal,
        extractedData: {
          ...mockAppraisal.extractedData,
          appraised_value: 700000, // LTV = 600k/700k = 85.7%
        },
      };

      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-789',
        creditScore: mockCreditScore,
        documentAnalysis: [mockBankStatement, mockTaxReturn, highLtvAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.riskFactors.some((f) => f.name.includes('LTV'))).toBe(true);
      expect(result.overallRiskRating).not.toBe('low');
    });

    it('should handle missing documents', async () => {
      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-101',
        creditScore: mockCreditScore,
        documentAnalysis: [mockBankStatement], // Missing tax return and appraisal
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.riskScore).toBeLessThan(70);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it('should include mitigating factors', async () => {
      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-202',
        creditScore: {
          ...mockCreditScore,
          strengths: ['Excellent payment history', 'Strong income', 'Low debt ratio'],
        },
        documentAnalysis: [mockBankStatement, mockTaxReturn, mockAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.mitigatingFactors.length).toBeGreaterThan(0);
      expect(result.mitigatingFactors.some((f) => f.includes('Strong'))).toBe(true);
    });

    it('should suggest appropriate conditions', async () => {
      const mediumRiskCreditScore: CreditScoreOutput = {
        ...mockCreditScore,
        creditScore: 650,
        riskFactors: [
          {
            name: 'Below average credit score',
            severity: 'medium',
            description: 'Credit score between 600-700',
            impact: -15,
          },
        ],
      };

      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-303',
        creditScore: mediumRiskCreditScore,
        documentAnalysis: [mockBankStatement, mockTaxReturn, mockAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.suggestedConditions.length).toBeGreaterThan(0);
    });

    it('should calculate approval probability', async () => {
      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-404',
        creditScore: mockCreditScore,
        documentAnalysis: [mockBankStatement, mockTaxReturn, mockAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.approvalProbability).toBeGreaterThanOrEqual(0);
      expect(result.approvalProbability).toBeLessThanOrEqual(100);
    });

    it('should include component weights', async () => {
      const input: RiskAssessmentInput = {
        borrowerId: 'borrower-505',
        creditScore: mockCreditScore,
        documentAnalysis: [mockBankStatement, mockTaxReturn, mockAppraisal],
        loanDetails,
      };

      const result = await RiskAssessmentEngine.assessRisk(input);

      expect(result.creditScoreWeight).toBeGreaterThan(0);
      expect(result.documentQualityWeight).toBeGreaterThan(0);
      expect(result.financialHealthWeight).toBeGreaterThan(0);
    });
  });
});
