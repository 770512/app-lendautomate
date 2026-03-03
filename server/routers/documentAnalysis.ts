import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';
import { db } from '../db';
import { documentAnalysis } from '../../drizzle/schema';
import { invokeLLM } from '../_core/llm';
import { TRPCError } from '@trpc/server';

/**
 * Document Analysis Router
 * 
 * Features:
 * - Analyze loan documents with LLM
 * - Extract key information
 * - Verify document authenticity
 * - Flag suspicious documents
 */

export interface DocumentAnalysisResult {
  documentType: string;
  extractedData: Record<string, any>;
  confidence: number;
  flags: string[];
  isAuthentic: boolean;
  summary: string;
}

export const documentAnalysisRouter = router({
  /**
   * Analyze a document using LLM
   */
  analyzeDocument: protectedProcedure
    .input(
      z.object({
        applicationId: z.string(),
        documentType: z.enum([
          'paystub',
          'tax_return',
          'bank_statement',
          'employment_letter',
          'credit_report',
          'property_appraisal',
          'title_deed',
          'insurance_policy',
        ]),
        documentUrl: z.string(),
        documentContent: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Build LLM prompt for document analysis
        const prompt = `You are an expert loan document analyst. Analyze the following ${input.documentType} document and extract key information.

Document Type: ${input.documentType}
Document Content: ${input.documentContent || 'Image provided'}

Extract and analyze:
1. Key financial data (amounts, dates, account numbers)
2. Borrower information (name, address, employment)
3. Document authenticity indicators
4. Any red flags or inconsistencies
5. Verification status

Provide a JSON response with:
{
  "documentType": "${input.documentType}",
  "extractedData": {
    "key_field_1": "value",
    "key_field_2": "value"
  },
  "confidence": <0-100>,
  "flags": ["flag_1", "flag_2"],
  "isAuthentic": <true|false>,
  "summary": "brief summary of findings"
}`;

        // Call LLM for document analysis
        const response = await invokeLLM({
          messages: [
            {
              role: 'system',
              content:
                'You are an expert loan document analyst. Analyze documents and extract key information in JSON format.',
            },
            {
              role: 'user',
              content: prompt,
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
                  documentType: { type: 'string' },
                  extractedData: { type: 'object', additionalProperties: true },
                  confidence: { type: 'number', minimum: 0, maximum: 100 },
                  flags: { type: 'array', items: { type: 'string' } },
                  isAuthentic: { type: 'boolean' },
                  summary: { type: 'string' },
                },
                required: ['documentType', 'extractedData', 'confidence', 'flags', 'isAuthentic', 'summary'],
                additionalProperties: false,
              },
            },
          },
        });

        const content = response.choices[0].message.content;
        const analysis = JSON.parse(content) as DocumentAnalysisResult;

        // Store analysis in database
        await db.insert(documentAnalysis).values({
          id: `doc_analysis_${Date.now()}`,
          applicationId: input.applicationId,
          documentType: input.documentType,
          documentUrl: input.documentUrl,
          extractedData: JSON.stringify(analysis.extractedData),
          confidence: analysis.confidence,
          flags: JSON.stringify(analysis.flags),
          isAuthentic: analysis.isAuthentic,
          summary: analysis.summary,
          analyzedBy: ctx.user?.id,
          createdAt: new Date(),
        });

        console.log(`[Document Analysis] Analyzed ${input.documentType} for application ${input.applicationId}`);

        return {
          success: true,
          analysis,
        };
      } catch (error) {
        console.error('[Document Analysis] Error analyzing document:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to analyze document',
        });
      }
    }),

  /**
   * Get all document analyses for an application
   */
  getApplicationDocuments: protectedProcedure
    .input(z.object({ applicationId: z.string() }))
    .query(async ({ input }) => {
      try {
        const analyses = await db.query.documentAnalysis.findMany({
          where: (docs, { eq }) => eq(docs.applicationId, input.applicationId),
          orderBy: (docs, { desc }) => [desc(docs.createdAt)],
        });

        return {
          success: true,
          documents: analyses.map((d) => ({
            id: d.id,
            documentType: d.documentType,
            confidence: d.confidence,
            flags: JSON.parse(d.flags || '[]'),
            isAuthentic: d.isAuthentic,
            summary: d.summary,
            createdAt: d.createdAt,
          })),
        };
      } catch (error) {
        console.error('[Document Analysis] Error getting documents:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get documents',
        });
      }
    }),

  /**
   * Verify document authenticity
   */
  verifyDocumentAuthenticity: protectedProcedure
    .input(
      z.object({
        documentId: z.string(),
        verificationMethod: z.enum(['manual', 'automated', 'third_party']),
        verificationResult: z.enum(['authentic', 'suspicious', 'fraudulent']),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Get document analysis
        const doc = await db.query.documentAnalysis.findFirst({
          where: (docs, { eq }) => eq(docs.id, input.documentId),
        });

        if (!doc) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Document not found',
          });
        }

        // Update verification status
        await db.update(documentAnalysis)
          .set({
            isAuthentic: input.verificationResult === 'authentic',
            verificationMethod: input.verificationMethod,
            verificationResult: input.verificationResult,
            verificationNotes: input.notes,
            verifiedBy: ctx.user?.id,
            verifiedAt: new Date(),
          })
          .where((docs) => docs.id === input.documentId);

        console.log(`[Document Analysis] Document ${input.documentId} verified as ${input.verificationResult}`);

        return {
          success: true,
          message: 'Document verification updated',
        };
      } catch (error) {
        console.error('[Document Analysis] Error verifying document:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to verify document',
        });
      }
    }),

  /**
   * Get document verification summary
   */
  getVerificationSummary: protectedProcedure
    .input(z.object({ applicationId: z.string() }))
    .query(async ({ input }) => {
      try {
        const analyses = await db.query.documentAnalysis.findMany({
          where: (docs, { eq }) => eq(docs.applicationId, input.applicationId),
        });

        const summary = {
          total: analyses.length,
          authentic: analyses.filter((d) => d.isAuthentic).length,
          suspicious: analyses.filter((d) => !d.isAuthentic && d.verificationResult === 'suspicious').length,
          fraudulent: analyses.filter((d) => d.verificationResult === 'fraudulent').length,
          unverified: analyses.filter((d) => !d.verificationResult).length,
          averageConfidence: analyses.length > 0
            ? analyses.reduce((sum, d) => sum + d.confidence, 0) / analyses.length
            : 0,
          flags: analyses.flatMap((d) => JSON.parse(d.flags || '[]')),
        };

        return {
          success: true,
          summary,
        };
      } catch (error) {
        console.error('[Document Analysis] Error getting verification summary:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get verification summary',
        });
      }
    }),

  /**
   * Extract data from document
   */
  extractDocumentData: protectedProcedure
    .input(
      z.object({
        documentType: z.string(),
        documentContent: z.string(),
        fieldsToExtract: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const prompt = `Extract the following information from this ${input.documentType} document:
${input.fieldsToExtract ? `Fields to extract: ${input.fieldsToExtract.join(', ')}` : 'Extract all relevant financial and personal information'}

Document Content:
${input.documentContent}

Return as JSON with extracted fields.`;

        const response = await invokeLLM({
          messages: [
            {
              role: 'system',
              content: 'You are an expert at extracting data from documents. Return results as JSON.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
        });

        const content = response.choices[0].message.content;
        const extractedData = JSON.parse(content);

        return {
          success: true,
          data: extractedData,
        };
      } catch (error) {
        console.error('[Document Analysis] Error extracting data:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to extract document data',
        });
      }
    }),

  /**
   * Compare documents for consistency
   */
  compareDocuments: protectedProcedure
    .input(
      z.object({
        applicationId: z.string(),
        documentIds: z.array(z.string()),
      })
    )
    .query(async ({ input }) => {
      try {
        const documents = await db.query.documentAnalysis.findMany({
          where: (docs, { inArray }) => inArray(docs.id, input.documentIds),
        });

        if (documents.length === 0) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Documents not found',
          });
        }

        // Compare extracted data across documents
        const comparison = {
          totalDocuments: documents.length,
          consistencies: [] as string[],
          inconsistencies: [] as string[],
          overallConsistency: 0,
        };

        // Simple consistency check (in production, use more sophisticated logic)
        if (documents.length > 1) {
          const firstData = JSON.parse(documents[0].extractedData || '{}');
          let consistentFields = 0;
          let totalFields = 0;

          for (const key in firstData) {
            totalFields++;
            let isConsistent = true;
            for (let i = 1; i < documents.length; i++) {
              const otherData = JSON.parse(documents[i].extractedData || '{}');
              if (otherData[key] !== firstData[key]) {
                isConsistent = false;
                break;
              }
            }
            if (isConsistent) {
              consistentFields++;
              comparison.consistencies.push(key);
            } else {
              comparison.inconsistencies.push(key);
            }
          }

          comparison.overallConsistency = totalFields > 0 ? (consistentFields / totalFields) * 100 : 0;
        }

        return {
          success: true,
          comparison,
        };
      } catch (error) {
        console.error('[Document Analysis] Error comparing documents:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to compare documents',
        });
      }
    }),
});
