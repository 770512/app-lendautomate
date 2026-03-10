/**
 * Pay Stub Extractor
 * Extracts employment and income data from pay stubs
 */

import { DocumentAnalysisEngine } from '../engine';
import type { DocumentAnalysisInput, DocumentAnalysisOutput } from '../../../types';

export class PayStubExtractor {
  private static readonly REQUIRED_FIELDS = ['employee_name', 'employer_name', 'gross_pay', 'pay_period'];

  private static readonly EXTRACTION_PROMPT = `Analyze this pay stub and extract the following information in JSON format:
{
  "employee_name": "Full name of employee",
  "employer_name": "Name of employer",
  "employer_address": "Employer address",
  "pay_period_start": "Start date of pay period",
  "pay_period_end": "End date of pay period",
  "pay_date": "Date of payment",
  "pay_frequency": "Pay frequency (Weekly, Bi-weekly, Monthly, etc.)",
  "gross_pay": "Gross pay for period as number",
  "ytd_gross": "Year-to-date gross pay as number",
  "federal_tax": "Federal tax withheld as number",
  "state_tax": "State tax withheld as number",
  "fica_tax": "FICA tax withheld as number",
  "social_security": "Social security tax as number",
  "medicare": "Medicare tax as number",
  "other_deductions": "Other deductions as number",
  "net_pay": "Net pay as number",
  "ytd_net": "Year-to-date net pay as number",
  "job_title": "Job title or position",
  "department": "Department (if available)",
  "employee_id": "Employee ID (if available)",
  "hours_worked": "Hours worked for period as number",
  "hourly_rate": "Hourly rate as number (if applicable)"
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
          gross_pay: extractedData.gross_pay || 0,
          ytd_gross: extractedData.ytd_gross || 0,
          net_pay: extractedData.net_pay || 0,
          hourly_rate: extractedData.hourly_rate || 0,
        },
        generatedAt: new Date(),
      };
    } catch (error) {
      console.error('[PayStubExtractor] Error extracting pay stub:', error);
      throw error;
    }
  }

  /**
   * Normalize extracted data
   */
  private static normalizeData(data: Record<string, any>): Record<string, any> {
    return {
      employee_name: data.employee_name?.trim() || '',
      employer_name: data.employer_name?.trim() || '',
      employer_address: data.employer_address?.trim() || '',
      pay_period_start: data.pay_period_start?.trim() || '',
      pay_period_end: data.pay_period_end?.trim() || '',
      pay_date: data.pay_date?.trim() || '',
      pay_frequency: data.pay_frequency?.trim() || '',
      gross_pay: Number(data.gross_pay) || 0,
      ytd_gross: Number(data.ytd_gross) || 0,
      federal_tax: Number(data.federal_tax) || 0,
      state_tax: Number(data.state_tax) || 0,
      fica_tax: Number(data.fica_tax) || 0,
      social_security: Number(data.social_security) || 0,
      medicare: Number(data.medicare) || 0,
      other_deductions: Number(data.other_deductions) || 0,
      net_pay: Number(data.net_pay) || 0,
      ytd_net: Number(data.ytd_net) || 0,
      job_title: data.job_title?.trim() || '',
      department: data.department?.trim() || '',
      employee_id: data.employee_id?.toString() || '',
      hours_worked: Number(data.hours_worked) || 0,
      hourly_rate: Number(data.hourly_rate) || 0,
    };
  }
}
