/**
 * Property Appraisal Extractor
 * Extracts property valuation data from appraisal reports
 */

import { DocumentAnalysisEngine } from '../engine';
import type { DocumentAnalysisInput, DocumentAnalysisOutput } from '../../../types';

export class PropertyAppraisalExtractor {
  private static readonly REQUIRED_FIELDS = ['property_address', 'appraised_value', 'property_type'];

  private static readonly EXTRACTION_PROMPT = `Analyze this property appraisal report and extract the following information in JSON format:
{
  "property_address": "Full property address",
  "property_type": "Type of property (Single Family, Multi-Family, Commercial, etc.)",
  "appraised_value": "Appraised value as number",
  "land_value": "Land value as number",
  "building_value": "Building/improvement value as number",
  "square_footage": "Total square footage as number",
  "lot_size": "Lot size (in acres or sq ft)",
  "year_built": "Year property was built",
  "condition": "Property condition (Excellent, Good, Fair, Poor)",
  "number_of_bedrooms": "Number of bedrooms",
  "number_of_bathrooms": "Number of bathrooms",
  "garage_spaces": "Number of garage spaces",
  "basement": "Basement information (Finished, Unfinished, None)",
  "roof_condition": "Roof condition and material",
  "foundation_type": "Foundation type",
  "utilities": "Utilities available (Water, Sewer, Electric, Gas, etc.)",
  "zoning": "Zoning classification",
  "comparable_sales": [
    {
      "address": "Comparable property address",
      "sale_price": "Sale price as number",
      "sale_date": "Sale date",
      "similarity": "Similarity to subject property"
    }
  ],
  "appraiser_name": "Name of appraiser",
  "appraisal_date": "Date of appraisal",
  "appraisal_company": "Appraisal company name",
  "loan_amount": "Loan amount (if applicable) as number",
  "ltv_ratio": "LTV ratio as percentage"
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
          appraised_value: extractedData.appraised_value || 0,
          land_value: extractedData.land_value || 0,
          square_footage: extractedData.square_footage || 0,
          ltv_ratio: extractedData.ltv_ratio || 0,
        },
        generatedAt: new Date(),
      };
    } catch (error) {
      console.error('[PropertyAppraisalExtractor] Error extracting appraisal:', error);
      throw error;
    }
  }

  /**
   * Normalize extracted data
   */
  private static normalizeData(data: Record<string, any>): Record<string, any> {
    return {
      property_address: data.property_address?.trim() || '',
      property_type: data.property_type?.trim() || '',
      appraised_value: Number(data.appraised_value) || 0,
      land_value: Number(data.land_value) || 0,
      building_value: Number(data.building_value) || 0,
      square_footage: Number(data.square_footage) || 0,
      lot_size: data.lot_size?.toString() || '',
      year_built: Number(data.year_built) || 0,
      condition: data.condition?.trim() || '',
      number_of_bedrooms: Number(data.number_of_bedrooms) || 0,
      number_of_bathrooms: Number(data.number_of_bathrooms) || 0,
      garage_spaces: Number(data.garage_spaces) || 0,
      basement: data.basement?.trim() || '',
      roof_condition: data.roof_condition?.trim() || '',
      foundation_type: data.foundation_type?.trim() || '',
      utilities: Array.isArray(data.utilities) ? data.utilities : [],
      zoning: data.zoning?.trim() || '',
      comparable_sales: (data.comparable_sales || []).map((c: any) => ({
        address: c.address?.trim() || '',
        sale_price: Number(c.sale_price) || 0,
        sale_date: c.sale_date?.trim() || '',
        similarity: c.similarity?.trim() || '',
      })),
      appraiser_name: data.appraiser_name?.trim() || '',
      appraisal_date: data.appraisal_date?.trim() || '',
      appraisal_company: data.appraisal_company?.trim() || '',
      loan_amount: Number(data.loan_amount) || 0,
      ltv_ratio: Number(data.ltv_ratio) || 0,
    };
  }
}
