import { randomUUID } from 'crypto';

export interface ABTestConfig {
  patternId: string;
  testId: string;
  controlGroup: string; // no suppression
  treatmentGroup: string; // with suppression
  sampleSize: number; // per group
  duration: number; // in hours
  startedAt: Date;
  endedAt?: Date;
  status: 'running' | 'completed' | 'cancelled';
  hypothesis: string;
  successMetric: 'error_reduction' | 'false_positive_rate' | 'user_satisfaction';
}

export interface ABTestMetrics {
  testId: string;
  controlMetrics: {
    totalErrors: number;
    uniqueUsers: number;
    errorRate: number; // errors per user
    avgResponseTime: number;
    userSatisfaction: number; // 0-100
  };
  treatmentMetrics: {
    totalErrors: number;
    uniqueUsers: number;
    errorRate: number;
    avgResponseTime: number;
    userSatisfaction: number;
  };
  statisticalSignificance: number; // p-value
  confidenceInterval: {
    lower: number;
    upper: number;
  };
  recommendation: 'approve' | 'reject' | 'continue_testing';
  powerAnalysis: {
    sampleSizeAchieved: boolean;
    statisticalPower: number;
    minimumDetectableEffect: number;
  };
}

/**
 * Create a new A/B test for a suppression pattern
 */
export function createABTest(
  patternId: string,
  sampleSize: number = 1000,
  durationHours: number = 24
): ABTestConfig {
  return {
    patternId,
    testId: randomUUID(),
    controlGroup: 'control',
    treatmentGroup: 'treatment',
    sampleSize,
    duration: durationHours,
    startedAt: new Date(),
    status: 'running',
    hypothesis: `Suppression pattern ${patternId} reduces error noise without suppressing legitimate errors`,
    successMetric: 'false_positive_rate',
  };
}

/**
 * Calculate statistical significance using chi-square test
 */
export function calculateStatisticalSignificance(
  controlErrors: number,
  controlTotal: number,
  treatmentErrors: number,
  treatmentTotal: number
): { pValue: number; isSignificant: boolean } {
  const controlRate = controlErrors / controlTotal;
  const treatmentRate = treatmentErrors / treatmentTotal;

  // Chi-square test
  const expectedControl = controlTotal * ((controlErrors + treatmentErrors) / (controlTotal + treatmentTotal));
  const expectedTreatment = treatmentTotal * ((controlErrors + treatmentErrors) / (controlTotal + treatmentTotal));

  const chiSquare =
    Math.pow(controlErrors - expectedControl, 2) / expectedControl +
    Math.pow(treatmentErrors - expectedTreatment, 2) / expectedTreatment;

  // Approximate p-value using chi-square distribution (df=1)
  // For simplicity, using normal approximation
  const pValue = 2 * (1 - normalCDF(Math.sqrt(chiSquare)));

  return {
    pValue,
    isSignificant: pValue < 0.05, // 95% confidence level
  };
}

/**
 * Normal cumulative distribution function approximation
 */
function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);

  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);

  return 0.5 * (1.0 + sign * y);
}

/**
 * Calculate confidence interval for effect size
 */
export function calculateConfidenceInterval(
  controlRate: number,
  treatmentRate: number,
  controlSize: number,
  treatmentSize: number,
  confidenceLevel: number = 0.95
): { lower: number; upper: number } {
  const effectSize = treatmentRate - controlRate;
  const standardError = Math.sqrt(
    (controlRate * (1 - controlRate)) / controlSize + (treatmentRate * (1 - treatmentRate)) / treatmentSize
  );

  // Z-score for 95% confidence
  const zScore = confidenceLevel === 0.95 ? 1.96 : confidenceLevel === 0.99 ? 2.576 : 1.645;
  const marginOfError = zScore * standardError;

  return {
    lower: effectSize - marginOfError,
    upper: effectSize + marginOfError,
  };
}

/**
 * Perform power analysis to determine if sample size is sufficient
 */
export function performPowerAnalysis(
  controlSize: number,
  treatmentSize: number,
  controlRate: number,
  treatmentRate: number,
  minimumDetectableEffect: number = 0.05
): {
  sampleSizeAchieved: boolean;
  statisticalPower: number;
  minimumDetectableEffect: number;
} {
  const effectSize = Math.abs(treatmentRate - controlRate);
  const pooledRate = (controlRate + treatmentRate) / 2;
  const standardError = Math.sqrt((2 * pooledRate * (1 - pooledRate)) / Math.min(controlSize, treatmentSize));

  // Approximate statistical power using normal distribution
  const zAlpha = 1.96; // 0.05 significance level, two-tailed
  const zBeta = Math.abs(effectSize / standardError) - zAlpha;
  const power = normalCDF(zBeta);

  return {
    sampleSizeAchieved: power > 0.8, // 80% power threshold
    statisticalPower: Math.max(0, Math.min(1, power)),
    minimumDetectableEffect,
  };
}

/**
 * Analyze A/B test results and provide recommendation
 */
export function analyzeABTestResults(
  controlMetrics: ABTestMetrics['controlMetrics'],
  treatmentMetrics: ABTestMetrics['treatmentMetrics'],
  successMetric: 'error_reduction' | 'false_positive_rate' | 'user_satisfaction' = 'false_positive_rate'
): ABTestMetrics {
  const testId = randomUUID();

  // Calculate statistical significance
  let controlValue: number;
  let treatmentValue: number;

  switch (successMetric) {
    case 'error_reduction':
      controlValue = controlMetrics.totalErrors;
      treatmentValue = treatmentMetrics.totalErrors;
      break;
    case 'false_positive_rate':
      controlValue = controlMetrics.errorRate * controlMetrics.uniqueUsers;
      treatmentValue = treatmentMetrics.errorRate * treatmentMetrics.uniqueUsers;
      break;
    case 'user_satisfaction':
      controlValue = controlMetrics.userSatisfaction;
      treatmentValue = treatmentMetrics.userSatisfaction;
      break;
  }

  const { pValue, isSignificant } = calculateStatisticalSignificance(
    controlValue,
    controlMetrics.uniqueUsers,
    treatmentValue,
    treatmentMetrics.uniqueUsers
  );

  const confidenceInterval = calculateConfidenceInterval(
    controlMetrics.errorRate,
    treatmentMetrics.errorRate,
    controlMetrics.uniqueUsers,
    treatmentMetrics.uniqueUsers
  );

  const powerAnalysis = performPowerAnalysis(
    controlMetrics.uniqueUsers,
    treatmentMetrics.uniqueUsers,
    controlMetrics.errorRate,
    treatmentMetrics.errorRate
  );

  // Determine recommendation
  let recommendation: 'approve' | 'reject' | 'continue_testing' = 'continue_testing';

  if (powerAnalysis.sampleSizeAchieved) {
    if (isSignificant && treatmentMetrics.errorRate < controlMetrics.errorRate) {
      recommendation = 'approve';
    } else if (treatmentMetrics.errorRate > controlMetrics.errorRate * 1.1) {
      // More than 10% worse
      recommendation = 'reject';
    }
  }

  return {
    testId,
    controlMetrics,
    treatmentMetrics,
    statisticalSignificance: pValue,
    confidenceInterval,
    recommendation,
    powerAnalysis,
  };
}

/**
 * Calculate improvement percentage
 */
export function calculateImprovement(controlValue: number, treatmentValue: number): number {
  if (controlValue === 0) return 0;
  return ((controlValue - treatmentValue) / controlValue) * 100;
}

/**
 * Generate A/B test report
 */
export function generateABTestReport(metrics: ABTestMetrics): string {
  const improvement = calculateImprovement(metrics.controlMetrics.errorRate, metrics.treatmentMetrics.errorRate);

  return `
A/B Test Report
===============

Control Group:
- Total Errors: ${metrics.controlMetrics.totalErrors}
- Unique Users: ${metrics.controlMetrics.uniqueUsers}
- Error Rate: ${(metrics.controlMetrics.errorRate * 100).toFixed(2)}%
- Avg Response Time: ${metrics.controlMetrics.avgResponseTime.toFixed(0)}ms
- User Satisfaction: ${metrics.controlMetrics.userSatisfaction.toFixed(0)}/100

Treatment Group:
- Total Errors: ${metrics.treatmentMetrics.totalErrors}
- Unique Users: ${metrics.treatmentMetrics.uniqueUsers}
- Error Rate: ${(metrics.treatmentMetrics.errorRate * 100).toFixed(2)}%
- Avg Response Time: ${metrics.treatmentMetrics.avgResponseTime.toFixed(0)}ms
- User Satisfaction: ${metrics.treatmentMetrics.userSatisfaction.toFixed(0)}/100

Statistical Analysis:
- P-Value: ${metrics.statisticalSignificance.toFixed(4)}
- Confidence Interval: [${metrics.confidenceInterval.lower.toFixed(4)}, ${metrics.confidenceInterval.upper.toFixed(4)}]
- Statistical Power: ${(metrics.powerAnalysis.statisticalPower * 100).toFixed(1)}%
- Sample Size Achieved: ${metrics.powerAnalysis.sampleSizeAchieved ? 'Yes' : 'No'}

Improvement: ${improvement > 0 ? '+' : ''}${improvement.toFixed(1)}%

Recommendation: ${metrics.recommendation.toUpperCase()}
`;
}
