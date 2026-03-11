/**
 * Document Analysis Engine
 * Analyzes financial documents using Claude Vision API
 */

import { invokeLLM } from '../../../../_core/llm';
import { getLLMRateLimiter } from '../../../../_core/llmRateLimiter';
import { getABTestingFramework } from '../../../../_core/llmABTesting';
import { aiConfig } from '../../config';
import type { DocumentAnalysisInput, DocumentAnalysisOutput } from '../../types';
import { BankStatementExtractor } from './extractors/bankStatement';
import { TaxReturnExtractor } from './extractors/taxReturn';
import { PayStubExtractor } from './extractors/payStub';
import { PropertyAppraisalExtractor } from './extractors/propertyAppraisal';

export class DocumentAnalysisEngine {
  private static extractors = {
    bank_statement: BankStatementExtractor,
    tax_return: TaxReturnExtractor,
    pay_stub: PayStubExtractor,
    property_appraisal: PropertyAppraisalExtractor,
  };

  /**
   * Analyze a document and extract key data
   */
  static async analyzeDocument(input: DocumentAnalysisInput): Promise<DocumentAnalysisOutput> {
    if (!aiConfig.documentAnalysis.enabled) {
      throw new Error('Document analysis is disabled');
    }

    // Check rate limit for Groq
    const rateLimiter = getLLMRateLimiter();
    const rateLimitCheck = rateLimiter.checkLimit('groq');
    if (!rateLimitCheck.allowed) {
      throw new Error('Rate limit exceeded for document analysis. Please try again in a moment.');
    }

    const extractor = this.extractors[input.documentType as keyof typeof this.extractors];
    if (!extractor) {
      throw new Error(`Unsupported document type: ${input.documentType}`);
    }

    try {
      // Use the appropriate extractor for the document type
      const result = await extractor.extract(input);
      return result;
    } catch (error) {
      console.error('[DocumentAnalysis] Error analyzing document:', error);
      throw error;
    }
  }

  /**
   * Analyze multiple documents
   */
  static async analyzeDocuments(inputs: DocumentAnalysisInput[]): Promise<DocumentAnalysisOutput[]> {
    return Promise.all(inputs.map((input) => this.analyzeDocument(input)));
  }

  /**
   * Validate document before analysis
   */
  static validateDocument(input: DocumentAnalysisInput): boolean {
    if (!input.documentUrl) {
      throw new Error('Document URL is required');
    }

    if (!input.documentType || !this.extractors[input.documentType as keyof typeof this.extractors]) {
      throw new Error(`Invalid document type: ${input.documentType}`);
    }

    return true;
  }

  /**
   * Call Claude Vision API for document analysis
   */
  static async callClaudeVision(
    documentUrl: string,
    prompt: string
  ): Promise<{
    extractedData: Record<string, any>;
    confidence: number;
    warnings: string[];
  }> {
    try {
      const startTime = Date.now();
      const response = await invokeLLM({
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: {
                  url: documentUrl,
                  detail: 'high',
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ] as any,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'document_analysis',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                extractedData: {
                  type: 'object',
                  description: 'Extracted data from document',
                },
                confidence: {
                  type: 'number',
                  description: 'Confidence score 0-100',
                },
                warnings: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Warnings about document quality or missing data',
                },
              },
              required: ['extractedData', 'confidence', 'warnings'],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      if (typeof content !== 'string') {
        throw new Error('Invalid LLM response format');
      }

      const result = JSON.parse(content);
      const latency = Date.now() - startTime;

      // Record A/B test result
      const testing = getABTestingFramework();
      testing.recordResult({
        useCase: 'document_analysis',
        provider: 'groq',
        latency,
        qualityScore: result.confidence / 100,
        success: true,
      });

      return result;
    } catch (error) {
      console.error('[DocumentAnalysis] Claude Vision API error:', error);
      throw error;
    }
  }

  /**
   * Validate extracted data
   */
  static validateExtractedData(
    data: Record<string, any>,
    requiredFields: string[]
  ): { valid: boolean; missingFields: string[] } {
    const missingFields = requiredFields.filter((field) => !data[field]);
    return {
      valid: missingFields.length === 0,
      missingFields,
    };
  }
}
