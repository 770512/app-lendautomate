/**
 * Risk Assessment Engine
 * Combines credit scores and document analysis into unified risk ratings
 */

import { aiConfig } from '../../config';
import type {
  CreditScoreOutput,
  DocumentAnalysisOutput,
  RiskAssessmentInput,
  RiskAssessmentOutput,
  RiskFactor,
} from '../../types';

export class RiskAssessmentEngine {
  /**
   * Assess overall risk by combining credit score and document analysis
   */
  static async assessRisk(input: RiskAssessmentInput): Promise<RiskAssessmentOutput> {
    const { borrowerId, creditScore, documentAnalysis, loanDetails } = input;

    // Calculate component scores
    const creditScoreComponent = this.calculateCreditScoreComponent(creditScore);
    const documentQualityComponent = this.calculateDocumentQualityComponent(documentAnalysis);
    const financialHealthComponent = this.calculateFinancialHealthComponent(documentAnalysis);
    const collateralComponent = this.calculateCollateralComponent(documentAnalysis, loanDetails);

    // Calculate weighted overall risk score
    const weights = aiConfig.riskAssessment.weights;
    const baseScore =
      creditScoreComponent * weights.creditScore +
      documentQualityComponent * weights.documentQuality +
      financialHealthComponent * weights.financialHealth +
      collateralComponent * weights.collateralCoverage;

    // Aggregate risk factors early so their impact can adjust the score
    const riskFactors = this.aggregateRiskFactors(
      creditScore,
      documentAnalysis,
      loanDetails,
      baseScore
    );

    // Apply risk factor impact penalties to the overall score
    const totalImpact = riskFactors.reduce((sum, f) => sum + (f.impact < 0 ? f.impact : 0), 0);
    const overallRiskScore = Math.max(0, Math.min(100, baseScore + totalImpact * 1.0));

    // Determine risk rating
    const riskRating = this.determineRiskRating(overallRiskScore);

    // Get mitigating factors
    const mitigatingFactors = this.getMitigatingFactors(creditScore, documentAnalysis, loanDetails);

    // Get recommendations
    const recommendations = this.getRecommendations(riskRating, riskFactors, mitigatingFactors);

    // Calculate approval probability
    const approvalProbability = this.calculateApprovalProbability(overallRiskScore, riskFactors);

    // Get suggested conditions
    const suggestedConditions = this.getSuggestedConditions(riskRating, riskFactors);

    return {
      borrowerId,
      overallRiskRating: riskRating,
      riskScore: Math.round(overallRiskScore),
      creditScoreWeight: weights.creditScore,
      documentQualityWeight: weights.documentQuality,
      financialHealthWeight: weights.financialHealth,
      riskFactors,
      mitigatingFactors,
      recommendations,
      approvalProbability: Math.round(approvalProbability),
      suggestedConditions,
      generatedAt: new Date(),
    };
  }

  /**
   * Calculate credit score component (0-100)
   * Normalizes FICO-style score (300-850) to 0-100 scale
   */
  private static calculateCreditScoreComponent(creditScore: CreditScoreOutput): number {
    // Normalize from FICO range (300-850) to 0-100
    const normalized = ((creditScore.creditScore - 300) / (850 - 300)) * 100;
    return Math.max(0, Math.min(100, normalized));
  }

  /**
   * Calculate document quality component (0-100)
   */
  private static calculateDocumentQualityComponent(documentAnalysis: DocumentAnalysisOutput[]): number {
    if (documentAnalysis.length === 0) return 0;

    // Average confidence across all documents
    const avgConfidence = documentAnalysis.reduce((sum, doc) => sum + doc.confidence, 0) / documentAnalysis.length;

    // Penalize for invalid or partial documents
    const invalidCount = documentAnalysis.filter((doc) => doc.validationStatus === 'invalid').length;
    const partialCount = documentAnalysis.filter((doc) => doc.validationStatus === 'partial').length;

    let score = avgConfidence;
    score -= invalidCount * 20; // -20 per invalid document
    score -= partialCount * 10; // -10 per partial document

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Calculate financial health component (0-100)
   */
  private static calculateFinancialHealthComponent(documentAnalysis: DocumentAnalysisOutput[]): number {
    let financialHealthScore = 50; // Start at neutral

    for (const doc of documentAnalysis) {
      if (doc.documentType === 'bank_statement') {
        const avgBalance = doc.extractedData.average_balance || 0;
        const closingBalance = doc.extractedData.closing_balance || 0;

        // Strong balance = higher score
        if (closingBalance > 100000) financialHealthScore += 20;
        else if (closingBalance > 50000) financialHealthScore += 10;
        else if (closingBalance < 10000) financialHealthScore -= 15;

        // Stable balance = higher score
        if (avgBalance > 0 && closingBalance > avgBalance * 0.8) financialHealthScore += 10;
      }

      if (doc.documentType === 'tax_return') {
        const grossIncome = doc.extractedData.gross_income || 0;
        const taxPaid = doc.extractedData.total_tax || 0;

        // Higher income = higher score
        if (grossIncome > 200000) financialHealthScore += 15;
        else if (grossIncome > 100000) financialHealthScore += 10;
        else if (grossIncome < 50000) financialHealthScore -= 10;

        // Tax compliance = higher score
        if (taxPaid > 0) financialHealthScore += 5;
      }

      if (doc.documentType === 'pay_stub') {
        const ytdGross = doc.extractedData.ytd_gross || 0;

        // Stable employment = higher score
        if (ytdGross > 0) financialHealthScore += 10;
      }
    }

    return Math.max(0, Math.min(100, financialHealthScore));
  }

  /**
   * Calculate collateral component (0-100)
   */
  private static calculateCollateralComponent(
    documentAnalysis: DocumentAnalysisOutput[],
    loanDetails: { amount: number; term: number; type: string }
  ): number {
    let collateralScore = 50; // Start at neutral

    for (const doc of documentAnalysis) {
      if (doc.documentType === 'property_appraisal') {
        const appraisedValue = doc.extractedData.appraised_value || 0;
        const loanAmount = loanDetails.amount;

        // Calculate LTV
        const ltv = loanAmount / appraisedValue;

        // LTV scoring
        if (ltv < 0.5) collateralScore += 25; // Excellent collateral
        else if (ltv < 0.65) collateralScore += 15; // Good collateral
        else if (ltv < 0.8) collateralScore += 5; // Acceptable collateral
        else if (ltv < 0.95) collateralScore -= 10; // High LTV
        else collateralScore -= 25; // Very high LTV

        // Property condition
        const condition = doc.extractedData.condition?.toLowerCase() || '';
        if (condition.includes('excellent')) collateralScore += 10;
        else if (condition.includes('good')) collateralScore += 5;
        else if (condition.includes('poor')) collateralScore -= 15;
      }
    }

    return Math.max(0, Math.min(100, collateralScore));
  }

  /**
   * Aggregate risk factors from all sources
   */
  private static aggregateRiskFactors(
    creditScore: CreditScoreOutput,
    documentAnalysis: DocumentAnalysisOutput[],
    loanDetails: { amount: number; term: number; type: string },
    overallRiskScore: number
  ): RiskFactor[] {
    const riskFactors: RiskFactor[] = [];

    // Add credit score risk factors
    riskFactors.push(...creditScore.riskFactors);

    // Add document quality risk factors
    for (const doc of documentAnalysis) {
      if (doc.validationStatus === 'invalid') {
        riskFactors.push({
          name: `Invalid ${doc.documentType.replace('_', ' ')}`,
          severity: 'high',
          description: `Document validation failed: ${doc.warnings.join(', ')}`,
          impact: -15,
        });
      }

      if (doc.validationStatus === 'partial') {
        riskFactors.push({
          name: `Incomplete ${doc.documentType.replace('_', ' ')}`,
          severity: 'medium',
          description: `Missing or unclear fields: ${doc.warnings.join(', ')}`,
          impact: -8,
        });
      }
    }

    // Add LTV risk factor from property appraisal
    for (const doc of documentAnalysis) {
      if (doc.documentType === 'property_appraisal') {
        const appraisedValue = doc.extractedData.appraised_value || 0;
        if (appraisedValue > 0) {
          const ltv = loanDetails.amount / appraisedValue;
          if (ltv >= 0.8) {
            riskFactors.push({
              name: `High LTV ratio (${(ltv * 100).toFixed(1)}%)`,
              severity: ltv >= 0.95 ? 'high' : 'medium',
              description: `Loan-to-value ratio of ${(ltv * 100).toFixed(1)}% exceeds preferred 80% threshold`,
              impact: ltv >= 0.95 ? -25 : -20,
            });
          }
        }
      }
    }

    // Penalize for missing expected document types
    const docTypes = documentAnalysis.map((d) => d.documentType);
    const expectedTypes = ['bank_statement', 'tax_return', 'property_appraisal'];
    for (const expected of expectedTypes) {
      if (!docTypes.includes(expected)) {
        riskFactors.push({
          name: `Missing ${expected.replace(/_/g, ' ')}`,
          severity: 'high',
          description: `Required document type '${expected.replace(/_/g, ' ')}' was not provided`,
          impact: -15,
        });
      }
    }

    // Add loan structure risk factors
    if (loanDetails.amount > 1000000) {
      riskFactors.push({
        name: 'Large loan amount',
        severity: 'medium',
        description: `Loan amount $${loanDetails.amount.toLocaleString()} exceeds $1M threshold`,
        impact: -10,
      });
    }

    if (loanDetails.term > 24) {
      riskFactors.push({
        name: 'Extended loan term',
        severity: 'low',
        description: `Loan term ${loanDetails.term} months extends beyond standard 24-month bridge`,
        impact: -5,
      });
    }

    return riskFactors;
  }

  /**
   * Get mitigating factors
   */
  private static getMitigatingFactors(
    creditScore: CreditScoreOutput,
    documentAnalysis: DocumentAnalysisOutput[],
    loanDetails: { amount: number; term: number; type: string }
  ): string[] {
    const factors: string[] = [];

    // Credit score mitigating factors
    factors.push(...creditScore.strengths);

    // Document quality mitigating factors
    const validDocuments = documentAnalysis.filter((doc) => doc.validationStatus === 'valid').length;
    if (validDocuments === documentAnalysis.length) {
      factors.push('All documents valid and complete');
    }

    // High confidence documents
    const highConfidenceDocs = documentAnalysis.filter((doc) => doc.confidence >= 90).length;
    if (highConfidenceDocs > 0) {
      factors.push(`${highConfidenceDocs} document(s) with 90%+ confidence`);
    }

    // Financial health mitigating factors
    for (const doc of documentAnalysis) {
      if (doc.documentType === 'bank_statement' && doc.extractedData.closing_balance > 100000) {
        factors.push(`Strong liquid assets: $${doc.extractedData.closing_balance.toLocaleString()}`);
      }

      if (doc.documentType === 'tax_return' && doc.extractedData.gross_income > 200000) {
        factors.push(`Strong income: $${doc.extractedData.gross_income.toLocaleString()}`);
      }
    }

    // Collateral mitigating factors
    for (const doc of documentAnalysis) {
      if (doc.documentType === 'property_appraisal') {
        const ltv = loanDetails.amount / (doc.extractedData.appraised_value || 1);
        if (ltv < 0.65) {
          factors.push(`Conservative LTV: ${(ltv * 100).toFixed(1)}%`);
        }
      }
    }

    return factors;
  }

  /**
   * Get recommendations
   */
  private static getRecommendations(
    riskRating: 'low' | 'medium' | 'high' | 'critical',
    riskFactors: RiskFactor[],
    mitigatingFactors: string[]
  ): string[] {
    const recommendations: string[] = [];

    if (riskRating === 'low') {
      recommendations.push('Proceed with standard loan terms');
      recommendations.push('Consider expedited approval process');
    } else if (riskRating === 'medium') {
      recommendations.push('Proceed with standard underwriting');
      recommendations.push('Consider additional verification of income');
      recommendations.push('Monitor for any changes in financial condition');
    } else if (riskRating === 'high') {
      recommendations.push('Require enhanced due diligence');
      recommendations.push('Consider additional collateral or guarantees');
      recommendations.push('Implement enhanced monitoring post-close');
      recommendations.push('Consider higher interest rate or additional fees');
    } else if (riskRating === 'critical') {
      recommendations.push('Recommend decline or significant restructuring');
      recommendations.push('If proceeding, require substantial additional collateral');
      recommendations.push('Require personal guarantees from principals');
      recommendations.push('Implement strict monitoring and reporting requirements');
    }

    return recommendations;
  }

  /**
   * Calculate approval probability
   */
  private static calculateApprovalProbability(overallRiskScore: number, riskFactors: RiskFactor[]): number {
    let probability = overallRiskScore;

    // Adjust based on high-severity risk factors
    const highSeverityFactors = riskFactors.filter((f) => f.severity === 'high').length;
    probability -= highSeverityFactors * 15;

    // Adjust based on medium-severity risk factors
    const mediumSeverityFactors = riskFactors.filter((f) => f.severity === 'medium').length;
    probability -= mediumSeverityFactors * 5;

    return Math.max(0, Math.min(100, probability));
  }

  /**
   * Get suggested conditions
   */
  private static getSuggestedConditions(
    riskRating: 'low' | 'medium' | 'high' | 'critical',
    riskFactors: RiskFactor[]
  ): string[] {
    const conditions: string[] = [];

    if (riskRating === 'medium' || riskRating === 'high' || riskRating === 'critical') {
      // Add conditions based on risk factors (high and medium severity)
      const significantFactors = riskFactors.filter((f) => f.severity === 'high' || f.severity === 'medium');

      if (significantFactors.some((f) => f.name.toLowerCase().includes('income') || f.name.toLowerCase().includes('credit score') || f.name.toLowerCase().includes('below average'))) {
        conditions.push('Provide recent bank statements (60 days)');
      }

      if (significantFactors.some((f) => f.name.toLowerCase().includes('credit'))) {
        conditions.push('Provide explanation letter for credit issues');
      }

      if (significantFactors.some((f) => f.name.toLowerCase().includes('collateral') || f.name.toLowerCase().includes('ltv'))) {
        conditions.push('Provide updated property appraisal');
      }

      if (significantFactors.some((f) => f.name.toLowerCase().includes('document') || f.name.toLowerCase().includes('missing'))) {
        conditions.push('Provide missing or clarified documentation');
      }

      // Always add at least one condition for medium+ risk
      if (conditions.length === 0) {
        conditions.push('Additional verification of financial information required');
      }
    }

    if (riskRating === 'high' || riskRating === 'critical') {
      conditions.push('Personal guarantee from principal(s)');
      conditions.push('Additional collateral or security interest');
      conditions.push('Quarterly financial reporting requirement');
    }

    return conditions;
  }

  /**
   * Determine risk rating from score
   */
  private static determineRiskRating(
    score: number
  ): 'low' | 'medium' | 'high' | 'critical' {
    const thresholds = aiConfig.riskAssessment.ratingThresholds;

    if (score >= thresholds.low) return 'low';
    if (score >= thresholds.medium) return 'medium';
    if (score >= thresholds.high) return 'high';
    return 'critical';
  }
}
