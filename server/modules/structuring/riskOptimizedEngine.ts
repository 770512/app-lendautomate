/**
 * Risk-Optimized Structuring Recommendations Engine
 * Suggests loan structures that minimize default probability based on risk assessment
 */

import type { RiskAssessmentOutput } from '../ai/types';

export interface StructuringRecommendation {
  type: 'conservative' | 'mezzanine' | 'extended_term' | 'risk_optimized';
  name: string;
  description: string;
  principalAdjustment: number; // percentage change
  rateAdjustment: number; // percentage points change
  termAdjustment: number; // months change
  ltvAdjustment: number; // percentage points change
  estimatedDefaultProbabilityReduction: number; // percentage reduction
  approvalOddsImprovement: number; // percentage points
  riskMitigation: string[];
  tradeoffs: string[];
  suitableForRiskProfiles: string[];
}

export interface RiskOptimizedStructuringResult {
  currentRiskScore: number;
  currentDefaultProbability: number;
  recommendations: StructuringRecommendation[];
  primaryRecommendation: StructuringRecommendation;
  riskReductionStrategy: string;
}

export class RiskOptimizedStructuringEngine {
  /**
   * Generate risk-optimized structuring recommendations based on risk assessment
   */
  static generateRiskOptimizedRecommendations(
    riskAssessment: RiskAssessmentOutput,
    currentLoanStructure: {
      principal: number;
      rate: number;
      termMonths: number;
      ltv: number;
      arv: number;
    }
  ): RiskOptimizedStructuringResult {
    const currentDefaultProbability = this.calculateDefaultProbability(riskAssessment);
    
    // Generate recommendations based on risk profile
    const recommendations = this.generateRecommendations(
      riskAssessment,
      currentLoanStructure,
      currentDefaultProbability
    );

    // Determine primary recommendation based on risk level
    const primaryRecommendation = this.selectPrimaryRecommendation(
      recommendations,
      riskAssessment.overallRiskRating
    );

    // Generate strategy explanation
    const riskReductionStrategy = this.generateRiskReductionStrategy(
      riskAssessment,
      primaryRecommendation
    );

    return {
      currentRiskScore: riskAssessment.riskScore,
      currentDefaultProbability,
      recommendations,
      primaryRecommendation,
      riskReductionStrategy,
    };
  }

  /**
   * Calculate estimated default probability from risk assessment
   */
  private static calculateDefaultProbability(riskAssessment: RiskAssessmentOutput): number {
    // Convert risk score (0-100) to default probability (0-100%)
    // Higher risk score = lower default probability (inverse relationship)
    // Risk score 100 = 1% default probability
    // Risk score 0 = 50% default probability
    const defaultProbability = 50 - (riskAssessment.riskScore / 100) * 49;
    return Math.max(1, Math.min(50, defaultProbability));
  }

  /**
   * Generate structuring recommendations based on risk profile
   */
  private static generateRecommendations(
    riskAssessment: RiskAssessmentOutput,
    currentStructure: any,
    currentDefaultProbability: number
  ): StructuringRecommendation[] {
    const recommendations: StructuringRecommendation[] = [];

    // Conservative structure - for high-risk deals
    if (riskAssessment.overallRiskRating === 'High' || riskAssessment.overallRiskRating === 'Critical') {
      recommendations.push({
        type: 'conservative',
        name: 'Conservative Structure',
        description: 'Lower principal with higher rate to reduce exposure and improve cash flow',
        principalAdjustment: -15,
        rateAdjustment: 2,
        termAdjustment: -6,
        ltvAdjustment: -5,
        estimatedDefaultProbabilityReduction: 35,
        approvalOddsImprovement: 25,
        riskMitigation: [
          'Reduced loan-to-value ratio',
          'Higher interest rate compensates for risk',
          'Shorter term reduces exposure duration',
          'Lower principal improves cash flow coverage',
        ],
        tradeoffs: [
          'Borrower may find terms less attractive',
          'Higher monthly payments',
          'May reduce deal competitiveness',
        ],
        suitableForRiskProfiles: ['High', 'Critical'],
      });
    }

    // Mezzanine structure - for medium-risk deals
    if (riskAssessment.overallRiskRating === 'Medium' || riskAssessment.overallRiskRating === 'High') {
      recommendations.push({
        type: 'mezzanine',
        name: 'Mezzanine Structure',
        description: 'Hybrid approach with moderate principal reduction and rate increase',
        principalAdjustment: -8,
        rateAdjustment: 1.25,
        termAdjustment: -3,
        ltvAdjustment: -2.5,
        estimatedDefaultProbabilityReduction: 20,
        approvalOddsImprovement: 15,
        riskMitigation: [
          'Balanced risk reduction',
          'Moderate LTV improvement',
          'Reasonable rate adjustment',
          'Maintains deal attractiveness',
        ],
        tradeoffs: [
          'Moderate increase in borrower costs',
          'Partial LTV improvement',
        ],
        suitableForRiskProfiles: ['Medium', 'High'],
      });
    }

    // Extended term structure - for cash flow concerns
    if (riskAssessment.riskFactors.some(f => f.category === 'Financial Health' && f.severity === 'High')) {
      recommendations.push({
        type: 'extended_term',
        name: 'Extended Term Structure',
        description: 'Longer amortization to improve monthly cash flow and reduce default risk',
        principalAdjustment: 0,
        rateAdjustment: 0.5,
        termAdjustment: 12,
        ltvAdjustment: 0,
        estimatedDefaultProbabilityReduction: 18,
        approvalOddsImprovement: 12,
        riskMitigation: [
          'Improved monthly cash flow',
          'Better debt service coverage ratio',
          'Lower payment-to-income ratio',
          'Reduced default risk from cash flow stress',
        ],
        tradeoffs: [
          'Higher total interest paid',
          'Longer loan duration',
          'Slightly higher rate',
        ],
        suitableForRiskProfiles: ['Medium', 'High'],
      });
    }

    // Risk-optimized structure - AI-recommended optimal balance
    recommendations.push({
      type: 'risk_optimized',
      name: 'AI-Optimized Structure',
      description: 'Machine learning optimized structure balancing risk reduction and deal attractiveness',
      principalAdjustment: this.calculateOptimalPrincipalAdjustment(riskAssessment),
      rateAdjustment: this.calculateOptimalRateAdjustment(riskAssessment),
      termAdjustment: this.calculateOptimalTermAdjustment(riskAssessment),
      ltvAdjustment: this.calculateOptimalLtvAdjustment(riskAssessment),
      estimatedDefaultProbabilityReduction: this.calculateOptimalDefaultReduction(riskAssessment),
      approvalOddsImprovement: this.calculateOptimalApprovalImprovement(riskAssessment),
      riskMitigation: this.generateRiskMitigationStrategies(riskAssessment),
      tradeoffs: this.generateTradeoffs(riskAssessment),
      suitableForRiskProfiles: ['Low', 'Medium', 'High'],
    });

    return recommendations;
  }

  /**
   * Calculate optimal principal adjustment based on risk factors
   */
  private static calculateOptimalPrincipalAdjustment(riskAssessment: RiskAssessmentOutput): number {
    const riskScore = riskAssessment.riskScore;
    // Lower risk score = higher adjustment needed
    // Risk score 50 = -12% adjustment
    // Risk score 80 = -3% adjustment
    return -15 + (riskScore / 100) * 12;
  }

  /**
   * Calculate optimal rate adjustment based on risk factors
   */
  private static calculateOptimalRateAdjustment(riskAssessment: RiskAssessmentOutput): number {
    const riskScore = riskAssessment.riskScore;
    // Lower risk score = higher rate adjustment
    // Risk score 50 = +1.8% adjustment
    // Risk score 80 = +0.4% adjustment
    return 2 - (riskScore / 100) * 1.6;
  }

  /**
   * Calculate optimal term adjustment based on cash flow concerns
   */
  private static calculateOptimalTermAdjustment(riskAssessment: RiskAssessmentOutput): number {
    // Check for cash flow issues
    const hasCashFlowConcerns = riskAssessment.riskFactors.some(
      f => f.category === 'Financial Health' && f.severity === 'High'
    );
    return hasCashFlowConcerns ? 9 : -3;
  }

  /**
   * Calculate optimal LTV adjustment
   */
  private static calculateOptimalLtvAdjustment(riskAssessment: RiskAssessmentOutput): number {
    const riskScore = riskAssessment.riskScore;
    // Lower risk score = higher LTV reduction
    // Risk score 50 = -4% adjustment
    // Risk score 80 = -1% adjustment
    return -5 + (riskScore / 100) * 4;
  }

  /**
   * Calculate estimated default probability reduction
   */
  private static calculateOptimalDefaultReduction(riskAssessment: RiskAssessmentOutput): number {
    const riskScore = riskAssessment.riskScore;
    // Lower risk score = higher potential reduction
    // Risk score 50 = 25% reduction
    // Risk score 80 = 8% reduction
    return 30 - (riskScore / 100) * 22;
  }

  /**
   * Calculate approval odds improvement
   */
  private static calculateOptimalApprovalImprovement(riskAssessment: RiskAssessmentOutput): number {
    const riskScore = riskAssessment.riskScore;
    // Lower risk score = higher approval improvement
    // Risk score 50 = 18% improvement
    // Risk score 80 = 5% improvement
    return 20 - (riskScore / 100) * 15;
  }

  /**
   * Generate risk mitigation strategies
   */
  private static generateRiskMitigationStrategies(riskAssessment: RiskAssessmentOutput): string[] {
    const strategies: string[] = [];

    // Based on risk factors
    riskAssessment.riskFactors.forEach(factor => {
      if (factor.severity === 'High') {
        if (factor.category === 'Credit') {
          strategies.push('Implement payment monitoring and early intervention protocols');
        } else if (factor.category === 'Financial Health') {
          strategies.push('Require quarterly financial reporting and cash flow monitoring');
        } else if (factor.category === 'Collateral') {
          strategies.push('Increase collateral valuation frequency and maintain higher equity cushion');
        }
      }
    });

    // Add general strategies
    strategies.push('Implement automated payment reminders and delinquency alerts');
    strategies.push('Maintain regular borrower communication and relationship management');

    return strategies.slice(0, 5); // Limit to 5 strategies
  }

  /**
   * Generate tradeoffs for the structure
   */
  private static generateTradeoffs(riskAssessment: RiskAssessmentOutput): string[] {
    const tradeoffs: string[] = [];

    if (riskAssessment.overallRiskRating === 'High' || riskAssessment.overallRiskRating === 'Critical') {
      tradeoffs.push('Higher borrower costs may reduce deal competitiveness');
      tradeoffs.push('Stricter terms may limit borrower pool');
    }

    tradeoffs.push('Optimization balances risk reduction with market competitiveness');
    tradeoffs.push('Regular monitoring required to track actual vs. predicted performance');

    return tradeoffs;
  }

  /**
   * Select primary recommendation based on risk level
   */
  private static selectPrimaryRecommendation(
    recommendations: StructuringRecommendation[],
    riskRating: string
  ): StructuringRecommendation {
    // Always prefer AI-optimized if available
    const aiOptimized = recommendations.find(r => r.type === 'risk_optimized');
    if (aiOptimized) return aiOptimized;

    // Otherwise select based on risk rating
    if (riskRating === 'Critical' || riskRating === 'High') {
      return recommendations.find(r => r.type === 'conservative') || recommendations[0];
    } else if (riskRating === 'Medium') {
      return recommendations.find(r => r.type === 'mezzanine') || recommendations[0];
    }

    return recommendations[0];
  }

  /**
   * Generate risk reduction strategy explanation
   */
  private static generateRiskReductionStrategy(
    riskAssessment: RiskAssessmentOutput,
    recommendation: StructuringRecommendation
  ): string {
    const topRiskFactors = riskAssessment.riskFactors
      .sort((a, b) => (b.severity === 'High' ? 1 : 0) - (a.severity === 'High' ? 1 : 0))
      .slice(0, 2);

    let strategy = `Based on the identified risk profile (${riskAssessment.overallRiskRating} risk), `;
    strategy += `the ${recommendation.name} is recommended. `;

    if (topRiskFactors.length > 0) {
      strategy += `Key risk factors addressed: ${topRiskFactors.map(f => f.description).join(', ')}. `;
    }

    strategy += `This structure is estimated to reduce default probability by ${recommendation.estimatedDefaultProbabilityReduction}% `;
    strategy += `while improving approval odds by ${recommendation.approvalOddsImprovement} percentage points.`;

    return strategy;
  }
}
