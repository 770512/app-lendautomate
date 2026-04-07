export interface PatternVariant {
  variantId: string;
  patternId: string;
  variantName: string;
  regex: string;
  config: Record<string, unknown>;
  description: string;
}

export interface ABTestMetrics {
  variantId: string;
  errorsSuppressed: number;
  falsePositiveCount: number;
  falsePositiveRate: number;
  errorReductionPercentage: number;
  affectedUsers: number;
  sampleSize: number;
}

export interface ABTestResult {
  testId: string;
  patternId: string;
  variantA: PatternVariant;
  variantB: PatternVariant;
  metricsA: ABTestMetrics;
  metricsB: ABTestMetrics;
  startDate: Date;
  endDate: Date | null;
  status: 'running' | 'completed' | 'failed';
  statisticalSignificance: number; // 0-1, p-value
  winnerVariant: 'A' | 'B' | 'tie' | null;
  recommendation: string;
  confidenceLevel: number; // 0-1
}

export class PatternABTestingFramework {
  /**
   * Initialize A/B test for two pattern variants
   */
  static initializeTest(
    patternId: string,
    variantA: PatternVariant,
    variantB: PatternVariant
  ): ABTestResult {
    return {
      testId: `abtest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patternId,
      variantA,
      variantB,
      metricsA: {
        variantId: variantA.variantId,
        errorsSuppressed: 0,
        falsePositiveCount: 0,
        falsePositiveRate: 0,
        errorReductionPercentage: 0,
        affectedUsers: 0,
        sampleSize: 0,
      },
      metricsB: {
        variantId: variantB.variantId,
        errorsSuppressed: 0,
        falsePositiveCount: 0,
        falsePositiveRate: 0,
        errorReductionPercentage: 0,
        affectedUsers: 0,
        sampleSize: 0,
      },
      startDate: new Date(),
      endDate: null,
      status: 'running',
      statisticalSignificance: 0,
      winnerVariant: null,
      recommendation: 'Test in progress',
      confidenceLevel: 0,
    };
  }

  /**
   * Update test metrics
   */
  static updateMetrics(
    test: ABTestResult,
    variantId: string,
    metrics: Partial<ABTestMetrics>
  ): ABTestResult {
    if (variantId === test.variantA.variantId) {
      return {
        ...test,
        metricsA: { ...test.metricsA, ...metrics },
      };
    } else if (variantId === test.variantB.variantId) {
      return {
        ...test,
        metricsB: { ...test.metricsB, ...metrics },
      };
    }
    return test;
  }

  /**
   * Calculate statistical significance using chi-square test
   */
  static calculateStatisticalSignificance(metricsA: ABTestMetrics, metricsB: ABTestMetrics): number {
    // Chi-square test for false positive rates
    const fpA = metricsA.falsePositiveCount;
    const fpB = metricsB.falsePositiveCount;
    const totalA = metricsA.sampleSize;
    const totalB = metricsB.sampleSize;

    if (totalA === 0 || totalB === 0) return 0;

    const expectedA = ((fpA + fpB) / (totalA + totalB)) * totalA;
    const expectedB = ((fpA + fpB) / (totalA + totalB)) * totalB;

    if (expectedA === 0 || expectedB === 0) return 0;

    const chiSquare = Math.pow(fpA - expectedA, 2) / expectedA + Math.pow(fpB - expectedB, 2) / expectedB;

    // Convert chi-square to p-value (approximate)
    // For 1 degree of freedom: p ≈ 1 - erf(sqrt(chi-square/2))
    const pValue = Math.exp(-chiSquare / 2);

    return Math.min(1, Math.max(0, pValue));
  }

  /**
   * Determine winner variant based on metrics
   */
  static determineWinner(
    test: ABTestResult,
    significanceThreshold: number = 0.05
  ): { winner: 'A' | 'B' | 'tie'; recommendation: string; confidence: number } {
    const significance = this.calculateStatisticalSignificance(test.metricsA, test.metricsB);

    // Check if result is statistically significant
    if (significance > significanceThreshold) {
      return {
        winner: 'tie',
        recommendation: 'Results are not statistically significant. Continue testing or increase sample size.',
        confidence: 0,
      };
    }

    // Compare error reduction rates
    const errorReductionDiff = test.metricsA.errorReductionPercentage - test.metricsB.errorReductionPercentage;

    // Compare false positive rates (lower is better)
    const fpRateDiff = test.metricsB.falsePositiveRate - test.metricsA.falsePositiveRate;

    // Combined score: 70% error reduction, 30% false positive rate
    const scoreA = test.metricsA.errorReductionPercentage * 0.7 - test.metricsA.falsePositiveRate * 100 * 0.3;
    const scoreB = test.metricsB.errorReductionPercentage * 0.7 - test.metricsB.falsePositiveRate * 100 * 0.3;

    const confidence = Math.abs(1 - significance); // Higher confidence for lower p-values

    if (scoreA > scoreB) {
      return {
        winner: 'A',
        recommendation: `Variant A is the clear winner with ${(errorReductionDiff).toFixed(1)}% better error reduction and ${(fpRateDiff * 100).toFixed(2)}% lower false positive rate.`,
        confidence,
      };
    } else if (scoreB > scoreA) {
      return {
        winner: 'B',
        recommendation: `Variant B is the clear winner with ${(Math.abs(errorReductionDiff)).toFixed(1)}% better error reduction and ${(Math.abs(fpRateDiff) * 100).toFixed(2)}% lower false positive rate.`,
        confidence,
      };
    }

    return {
      winner: 'tie',
      recommendation: 'Both variants perform similarly. Choose based on implementation complexity or other factors.',
      confidence,
    };
  }

  /**
   * Complete A/B test and generate report
   */
  static completeTest(test: ABTestResult): ABTestResult {
    const { winner, recommendation, confidence } = this.determineWinner(test);
    const significance = this.calculateStatisticalSignificance(test.metricsA, test.metricsB);

    return {
      ...test,
      endDate: new Date(),
      status: 'completed',
      winnerVariant: winner === 'tie' ? null : winner,
      statisticalSignificance: significance,
      recommendation,
      confidenceLevel: confidence,
    };
  }

  /**
   * Generate A/B test report
   */
  static generateReport(test: ABTestResult): string {
    const duration = test.endDate
      ? ((test.endDate.getTime() - test.startDate.getTime()) / 1000 / 60 / 60).toFixed(1)
      : 'ongoing';

    return `
A/B Test Report: ${test.patternId}
Test ID: ${test.testId}
Status: ${test.status}
Duration: ${duration} hours
Start Date: ${test.startDate.toISOString()}
${test.endDate ? `End Date: ${test.endDate.toISOString()}` : ''}

Variant A: ${test.variantA.variantName}
- Errors Suppressed: ${test.metricsA.errorsSuppressed}
- False Positives: ${test.metricsA.falsePositiveCount}
- False Positive Rate: ${(test.metricsA.falsePositiveRate * 100).toFixed(2)}%
- Error Reduction: ${test.metricsA.errorReductionPercentage.toFixed(1)}%
- Affected Users: ${test.metricsA.affectedUsers}
- Sample Size: ${test.metricsA.sampleSize}

Variant B: ${test.variantB.variantName}
- Errors Suppressed: ${test.metricsB.errorsSuppressed}
- False Positives: ${test.metricsB.falsePositiveCount}
- False Positive Rate: ${(test.metricsB.falsePositiveRate * 100).toFixed(2)}%
- Error Reduction: ${test.metricsB.errorReductionPercentage.toFixed(1)}%
- Affected Users: ${test.metricsB.affectedUsers}
- Sample Size: ${test.metricsB.sampleSize}

Statistical Analysis:
- P-Value: ${test.statisticalSignificance.toFixed(4)}
- Confidence Level: ${(test.confidenceLevel * 100).toFixed(1)}%
- Winner: ${test.winnerVariant || 'Tie'}

Recommendation:
${test.recommendation}
    `.trim();
  }

  /**
   * Calculate power analysis for required sample size
   */
  static calculateRequiredSampleSize(
    effectSize: number = 0.2, // Small effect size
    alpha: number = 0.05, // 5% significance level
    beta: number = 0.2 // 80% power
  ): number {
    // Simplified power analysis formula for two proportions
    // n = 2 * ((z_alpha + z_beta) / effectSize)^2
    const zAlpha = 1.96; // 95% confidence
    const zBeta = 0.84; // 80% power

    return Math.ceil((2 * Math.pow((zAlpha + zBeta) / effectSize, 2)));
  }

  /**
   * Check if test has sufficient sample size
   */
  static hasSufficientSampleSize(test: ABTestResult, requiredSize: number = 100): boolean {
    return test.metricsA.sampleSize >= requiredSize && test.metricsB.sampleSize >= requiredSize;
  }

  /**
   * Get test progress percentage
   */
  static getTestProgress(test: ABTestResult, targetSampleSize: number = 100): number {
    const avgSampleSize = (test.metricsA.sampleSize + test.metricsB.sampleSize) / 2;
    return Math.min(100, (avgSampleSize / targetSampleSize) * 100);
  }
}
