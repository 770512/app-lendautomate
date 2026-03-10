/**
 * Tax Return Extractor
 * Extracts financial data from tax returns (1040, Schedule C, etc.)
 */

import { DocumentAnalysisEngine } from '../engine';
import type { DocumentAnalysisInput, DocumentAnalysisOutput } from '../../../types';

export class TaxReturnExtractor {
  private static readonly REQUIRED_FIELDS = ['taxpayer_name', 'tax_year', 'gross_income', 'filing_status'];

  private static readonly EXTRACTION_PROMPT = `Analyze this tax return and extract the following information in JSON format:
{
  "taxpayer_name": "Full name of taxpayer",
  "tax_year": "Tax year (e.g., 2023)",
  "filing_status": "Filing status (Single, Married Filing Jointly, etc.)",
  "ssn_last_4": "Last 4 digits of SSN",
  "gross_income": "Total gross income as number",
  "adjusted_gross_income": "AGI as number",
  "total_income": "Total income as number",
  "total_tax": "Total tax liability as number",
  "tax_paid": "Total tax paid as number",
  "refund_or_owed": "Refund amount (positive) or amount owed (negative)",
  "business_income": "Business income if self-employed as number",
  "capital_gains": "Capital gains/losses as number",
  "rental_income": "Rental income as number",
  "deductions": "Total deductions as number",
  "dependents": "Number of dependents",
  "form_type": "Type of form (1040, 1040-SR, etc.)",
  "schedules_attached": ["List of attached schedules (Schedule C, D, E, etc.)"]
}

Extract only information that is clearly visible on the document. If information is not available, omit the field.
Focus on accuracy over completeness. Flag any unclear or ambiguous data in the warnings.`;

  static async extract(input: DocumentAnalysisInput): Promise<DocumentAnalysisOutput> {
    // Validate input
    DocumentAnalysisEngine.validateDocument(input);

    try {
      // Call Claude Vision API
      const { extractedData, confidence, warnings } = await DocumentAnalysisEngine.callClaudeVision(
        input.documentUrl,
        this.EXTRACTION_PROMPT
      );

      // Validate extracted data
      const validation = DocumentAnalysisEngine.validateExtractedData(extractedData, this.REQUIRED_FIELDS);

      // Determine validation status
      let validationStatus: 'valid' | 'partial' | 'invalid' = 'valid';
      if (!validation.valid) {
        validationStatus = validation.missingFields.length > 2 ? 'invalid' : 'partial';
        warnings.push(`Missing fields: ${validation.missingFields.join(', ')}`);
      }

      // Check confidence threshold
      if (confidence < 75) {
        validationStatus = validationStatus === 'valid' ? 'partial' : validationStatus;
        warnings.push(`Low confidence score: ${confidence}%`);
      }

      return {
        documentId: input.documentId,
        documentType: input.documentType,
        extractedData: this.normalizeData(extractedData),
        confidence: Math.round(confidence),
        validationStatus,
        warnings,
        keyMetrics: {
          gross_income: extractedData.gross_income || 0,
          adjusted_gross_income: extractedData.adjusted_gross_income || 0,
          total_tax: extractedData.total_tax || 0,
          business_income: extractedData.business_income || 0,
        },
        generatedAt: new Date(),
      };
    } catch (error) {
      console.error('[TaxReturnExtractor] Error extracting tax return:', error);
      throw error;
    }
  }

  /**
   * Normalize extracted data
   */
  private static normalizeData(data: Record<string, any>): Record<string, any> {
    return {
      taxpayer_name: data.taxpayer_name?.trim() || '',
      tax_year: Number(data.tax_year) || new Date().getFullYear(),
      filing_status: data.filing_status?.trim() || '',
      ssn_last_4: data.ssn_last_4?.toString().slice(-4) || '',
      gross_income: Number(data.gross_income) || 0,
      adjusted_gross_income: Number(data.adjusted_gross_income) || 0,
      total_income: Number(data.total_income) || 0,
      total_tax: Number(data.total_tax) || 0,
      tax_paid: Number(data.tax_paid) || 0,
      refund_or_owed: Number(data.refund_or_owed) || 0,
      business_income: Number(data.business_income) || 0,
      capital_gains: Number(data.capital_gains) || 0,
      rental_income: Number(data.rental_income) || 0,
      deductions: Number(data.deductions) || 0,
      dependents: Number(data.dependents) || 0,
      form_type: data.form_type?.trim() || '1040',
      schedules_attached: Array.isArray(data.schedules_attached) ? data.schedules_attached : [],
    };
  }
}
