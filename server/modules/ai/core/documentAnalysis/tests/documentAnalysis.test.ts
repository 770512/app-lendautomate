/**
 * Document Analysis Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DocumentAnalysisEngine } from '../engine';
import { BankStatementExtractor } from '../extractors/bankStatement';
import { TaxReturnExtractor } from '../extractors/taxReturn';
import { PayStubExtractor } from '../extractors/payStub';
import { PropertyAppraisalExtractor } from '../extractors/propertyAppraisal';
import type { DocumentAnalysisInput } from '../../../types';

// Mock the LLM
vi.mock('~server/_core/llm', () => ({
  invokeLLM: vi.fn(),
}));

// Mock the rate limiter so isAllowed always returns true in tests
vi.mock('~server/_core/llmRateLimiter', () => ({
  getLLMRateLimiter: vi.fn(() => ({
    isAllowed: vi.fn(() => true),
    getStatus: vi.fn(() => ({ allowed: true, remaining: 100, resetIn: 60000, limit: 30 })),
    recordUsage: vi.fn(),
  })),
}));

// Mock the A/B testing framework so recordResult doesn't throw
vi.mock('~server/_core/llmABTesting', () => ({
  getABTestingFramework: vi.fn(() => ({
    recordResult: vi.fn(),
    getActiveTest: vi.fn(() => null),
  })),
}));

describe('DocumentAnalysisEngine', () => {
  const mockBankStatementInput: DocumentAnalysisInput = {
    documentId: 'doc-123',
    documentType: 'bank_statement',
    documentUrl: 'https://example.com/bank-statement.pdf',
    borrowerId: 'borrower-123',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('analyzeDocument', () => {
    it('should analyze bank statement successfully', async () => {
      const { invokeLLM } = await import('~server/_core/llm');
      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                extractedData: {
                  account_holder_name: 'John Doe',
                  account_number: '1234',
                  closing_balance: 50000,
                  average_balance: 45000,
                  total_deposits: 100000,
                  total_withdrawals: 95000,
                },
                confidence: 95,
                warnings: [],
              }),
            },
          },
        ],
      } as any);

      const result = await DocumentAnalysisEngine.analyzeDocument(mockBankStatementInput);

      expect(result.documentId).toBe('doc-123');
      expect(result.documentType).toBe('bank_statement');
      expect(result.confidence).toBe(95);
      expect(result.validationStatus).toBe('valid');
      expect(result.extractedData.account_holder_name).toBe('John Doe');
    });

    it('should handle low confidence scores', async () => {
      const { invokeLLM } = await import('~server/_core/llm');
      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                extractedData: {
                  account_holder_name: 'John Doe',
                },
                confidence: 60,
                warnings: ['Unclear document quality'],
              }),
            },
          },
        ],
      } as any);

      const result = await DocumentAnalysisEngine.analyzeDocument(mockBankStatementInput);

      expect(result.confidence).toBe(60);
      expect(result.validationStatus).toBe('partial');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should reject unsupported document types', async () => {
      const invalidInput: DocumentAnalysisInput = {
        ...mockBankStatementInput,
        documentType: 'unsupported_type' as any,
      };

      await expect(DocumentAnalysisEngine.analyzeDocument(invalidInput)).rejects.toThrow(
        'Unsupported document type'
      );
    });
  });

  describe('BankStatementExtractor', () => {
    it('should normalize bank statement data', async () => {
      const { invokeLLM } = await import('~server/_core/llm');
      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                extractedData: {
                  account_holder_name: '  John Doe  ',
                  account_number: '5555123456789012',
                  closing_balance: '50000.50',
                  average_balance: '45000',
                  total_deposits: 100000,
                  total_withdrawals: 95000,
                },
                confidence: 90,
                warnings: [],
              }),
            },
          },
        ],
      } as any);

      const result = await BankStatementExtractor.extract(mockBankStatementInput);

      expect(result.extractedData.account_holder_name).toBe('John Doe');
      expect(result.extractedData.account_number).toBe('9012');
      expect(result.extractedData.closing_balance).toBe(50000.5);
    });
  });

  describe('TaxReturnExtractor', () => {
    it('should extract tax return data', async () => {
      const { invokeLLM } = await import('~server/_core/llm');
      const taxReturnInput: DocumentAnalysisInput = {
        ...mockBankStatementInput,
        documentType: 'tax_return',
      };

      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                extractedData: {
                  taxpayer_name: 'John Doe',
                  tax_year: 2023,
                  filing_status: 'Married Filing Jointly',
                  gross_income: 150000,
                  adjusted_gross_income: 145000,
                  total_tax: 25000,
                },
                confidence: 92,
                warnings: [],
              }),
            },
          },
        ],
      } as any);

      const result = await TaxReturnExtractor.extract(taxReturnInput);

      expect(result.extractedData.taxpayer_name).toBe('John Doe');
      expect(result.extractedData.gross_income).toBe(150000);
      expect(result.keyMetrics.gross_income).toBe(150000);
    });
  });

  describe('PayStubExtractor', () => {
    it('should extract pay stub data', async () => {
      const { invokeLLM } = await import('~server/_core/llm');
      const payStubInput: DocumentAnalysisInput = {
        ...mockBankStatementInput,
        documentType: 'pay_stub',
      };

      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                extractedData: {
                  employee_name: 'John Doe',
                  employer_name: 'Acme Corp',
                  gross_pay: 5000,
                  net_pay: 3750,
                  ytd_gross: 60000,
                  pay_frequency: 'Bi-weekly',
                },
                confidence: 88,
                warnings: [],
              }),
            },
          },
        ],
      } as any);

      const result = await PayStubExtractor.extract(payStubInput);

      expect(result.extractedData.employee_name).toBe('John Doe');
      expect(result.extractedData.gross_pay).toBe(5000);
      expect(result.keyMetrics.gross_pay).toBe(5000);
    });
  });

  describe('PropertyAppraisalExtractor', () => {
    it('should extract property appraisal data', async () => {
      const { invokeLLM } = await import('~server/_core/llm');
      const appraisalInput: DocumentAnalysisInput = {
        ...mockBankStatementInput,
        documentType: 'property_appraisal',
      };

      vi.mocked(invokeLLM).mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                extractedData: {
                  property_address: '123 Main St, Anytown, USA',
                  property_type: 'Single Family',
                  appraised_value: 500000,
                  square_footage: 3500,
                  year_built: 2010,
                  ltv_ratio: 80,
                },
                confidence: 94,
                warnings: [],
              }),
            },
          },
        ],
      } as any);

      const result = await PropertyAppraisalExtractor.extract(appraisalInput);

      expect(result.extractedData.property_address).toBe('123 Main St, Anytown, USA');
      expect(result.extractedData.appraised_value).toBe(500000);
      expect(result.keyMetrics.appraised_value).toBe(500000);
    });
  });

  describe('validateExtractedData', () => {
    it('should validate required fields', () => {
      const data = {
        account_holder_name: 'John Doe',
        account_number: '1234',
        closing_balance: 50000,
      };

      const result = DocumentAnalysisEngine.validateExtractedData(data, [
        'account_holder_name',
        'account_number',
        'closing_balance',
      ]);

      expect(result.valid).toBe(true);
      expect(result.missingFields).toEqual([]);
    });

    it('should detect missing fields', () => {
      const data = {
        account_holder_name: 'John Doe',
      };

      const result = DocumentAnalysisEngine.validateExtractedData(data, [
        'account_holder_name',
        'account_number',
        'closing_balance',
      ]);

      expect(result.valid).toBe(false);
      expect(result.missingFields).toContain('account_number');
      expect(result.missingFields).toContain('closing_balance');
    });
  });
});
