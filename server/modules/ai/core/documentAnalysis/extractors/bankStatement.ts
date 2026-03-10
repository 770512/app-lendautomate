/**
 * Bank Statement Extractor
 * Extracts financial data from bank statements
 */

import { DocumentAnalysisEngine } from '../engine';
import type { DocumentAnalysisInput, DocumentAnalysisOutput } from '../../../types';

export class BankStatementExtractor {
  private static readonly REQUIRED_FIELDS = [
    'account_holder_name',
    'account_number',
    'account_balance',
    'statement_period',
  ];

  private static readonly EXTRACTION_PROMPT = `Analyze this bank statement and extract the following information in JSON format:
{
  "account_holder_name": "Full name of account holder",
  "account_number": "Last 4 digits of account number",
  "bank_name": "Name of the bank",
  "statement_period": "Statement period (e.g., Jan 1 - Jan 31, 2024)",
  "opening_balance": "Opening balance as number",
  "closing_balance": "Closing balance as number",
  "average_balance": "Average balance during period as number",
  "total_deposits": "Total deposits during period as number",
  "total_withdrawals": "Total withdrawals during period as number",
  "number_of_transactions": "Total number of transactions",
  "account_type": "Type of account (e.g., Checking, Savings)",
  "statement_date": "Date statement was generated",
  "key_transactions": [
    {
      "date": "Transaction date",
      "description": "Transaction description",
      "amount": "Transaction amount as number",
      "type": "deposit or withdrawal"
    }
  ]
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
          closing_balance: extractedData.closing_balance || 0,
          average_balance: extractedData.average_balance || 0,
          total_deposits: extractedData.total_deposits || 0,
          total_withdrawals: extractedData.total_withdrawals || 0,
        },
        generatedAt: new Date(),
      };
    } catch (error) {
      console.error('[BankStatementExtractor] Error extracting bank statement:', error);
      throw error;
    }
  }

  /**
   * Normalize extracted data
   */
  private static normalizeData(data: Record<string, any>): Record<string, any> {
    return {
      account_holder_name: data.account_holder_name?.trim() || '',
      account_number: data.account_number?.toString().slice(-4) || '',
      bank_name: data.bank_name?.trim() || '',
      statement_period: data.statement_period?.trim() || '',
      opening_balance: Number(data.opening_balance) || 0,
      closing_balance: Number(data.closing_balance) || 0,
      average_balance: Number(data.average_balance) || 0,
      total_deposits: Number(data.total_deposits) || 0,
      total_withdrawals: Number(data.total_withdrawals) || 0,
      number_of_transactions: Number(data.number_of_transactions) || 0,
      account_type: data.account_type?.trim() || '',
      statement_date: data.statement_date?.trim() || '',
      key_transactions: (data.key_transactions || []).map((t: any) => ({
        date: t.date?.trim() || '',
        description: t.description?.trim() || '',
        amount: Number(t.amount) || 0,
        type: t.type?.toLowerCase() || '',
      })),
    };
  }
}
