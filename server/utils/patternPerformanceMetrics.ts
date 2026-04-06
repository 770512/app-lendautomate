import { randomUUID } from 'crypto';

export interface PatternMetricsSnapshot {
  patternId: string;
  timestamp: Date;
  falsePositiveRate: number;
  errorReductionPercent: number;
  affectedUsers: number;
  suppressedErrors: number;
  totalErrors: number;
  avgResponseTime: number;
}

export interface PerformanceDegradationAlert {
  alertId: string;
  patternId: string;
  severity: 'warning' | 'critical';
  reason: string;
  threshold: number;
  currentValue: number;
  createdAt: Date;
  acknowledged: boolean;
}

/**
 * Calculate false positive rate from metrics
 */
export function calculateFalsePositiveRate(
  falsePositives: number,
  totalSuppressed: number
): number {
  if (totalSuppressed === 0) return 0;
  return falsePositives / totalSuppressed;
}

/**
 * Calculate error reduction percentage
 */
export function calculateErrorReduction(
  baselineErrors: number,
  currentErrors: number
): number {
  if (baselineErrors === 0) return 0;
  return ((baselineErrors - currentErrors) / baselineErrors) * 100;
}

/**
 * Detect performance degradation based on trend
 */
export function detectPerformanceDegradation(
  currentMetrics: PatternMetricsSnapshot,
  previousMetrics: PatternMetricsSnapshot[],
  thresholds: {
    falsePositiveRateIncrease: number; // e.g., 0.05 for 5% increase
    errorReductionDecrease: number; // e.g., 10 for 10% decrease
    responseTimeIncrease: number; // e.g., 50 for 50ms increase
  }
): PerformanceDegradationAlert[] {
  const alerts: PerformanceDegradationAlert[] = [];

  if (previousMetrics.length === 0) {
    return alerts;
  }

  const prevMetrics = previousMetrics[previousMetrics.length - 1];

  // Check false positive rate increase
  const fpRateIncrease = currentMetrics.falsePositiveRate - prevMetrics.falsePositiveRate;
  if (fpRateIncrease > thresholds.falsePositiveRateIncrease) {
    alerts.push({
      alertId: randomUUID(),
      patternId: currentMetrics.patternId,
      severity: fpRateIncrease > thresholds.falsePositiveRateIncrease * 2 ? 'critical' : 'warning',
      reason: `False positive rate increased by ${(fpRateIncrease * 100).toFixed(2)}%`,
      threshold: thresholds.falsePositiveRateIncrease,
      currentValue: fpRateIncrease,
      createdAt: new Date(),
      acknowledged: false,
    });
  }

  // Check error reduction decrease
  const errorReductionDecrease = prevMetrics.errorReductionPercent - currentMetrics.errorReductionPercent;
  if (errorReductionDecrease > thresholds.errorReductionDecrease) {
    alerts.push({
      alertId: randomUUID(),
      patternId: currentMetrics.patternId,
      severity: errorReductionDecrease > thresholds.errorReductionDecrease * 2 ? 'critical' : 'warning',
      reason: `Error reduction decreased by ${errorReductionDecrease.toFixed(1)}%`,
      threshold: thresholds.errorReductionDecrease,
      currentValue: errorReductionDecrease,
      createdAt: new Date(),
      acknowledged: false,
    });
  }

  // Check response time increase
  const responseTimeIncrease = currentMetrics.avgResponseTime - prevMetrics.avgResponseTime;
  if (responseTimeIncrease > thresholds.responseTimeIncrease) {
    alerts.push({
      alertId: randomUUID(),
      patternId: currentMetrics.patternId,
      severity: responseTimeIncrease > thresholds.responseTimeIncrease * 2 ? 'critical' : 'warning',
      reason: `Average response time increased by ${responseTimeIncrease.toFixed(0)}ms`,
      threshold: thresholds.responseTimeIncrease,
      currentValue: responseTimeIncrease,
      createdAt: new Date(),
      acknowledged: false,
    });
  }

  return alerts;
}

/**
 * Calculate trend direction based on historical data
 */
export function calculateTrend(
  metrics: PatternMetricsSnapshot[]
): 'improving' | 'stable' | 'degrading' {
  if (metrics.length < 2) return 'stable';

  // Calculate average false positive rate change
  let fpRateChanges = 0;
  let errorReductionChanges = 0;

  for (let i = 1; i < Math.min(metrics.length, 5); i++) {
    fpRateChanges += metrics[i].falsePositiveRate - metrics[i - 1].falsePositiveRate;
    errorReductionChanges += metrics[i].errorReductionPercent - metrics[i - 1].errorReductionPercent;
  }

  const avgFpRateChange = fpRateChanges / Math.min(metrics.length - 1, 4);
  const avgErrorReductionChange = errorReductionChanges / Math.min(metrics.length - 1, 4);

  // If false positive rate is increasing or error reduction is decreasing, it's degrading
  if (avgFpRateChange > 0.01 || avgErrorReductionChange < -2) {
    return 'degrading';
  }

  // If false positive rate is decreasing or error reduction is increasing, it's improving
  if (avgFpRateChange < -0.01 || avgErrorReductionChange > 2) {
    return 'improving';
  }

  return 'stable';
}

/**
 * Determine pattern status based on metrics
 */
export function determinePatternStatus(
  metrics: PatternMetricsSnapshot,
  alerts: PerformanceDegradationAlert[]
): 'active' | 'degraded' | 'critical' {
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical' && !a.acknowledged);
  const warningAlerts = alerts.filter((a) => a.severity === 'warning' && !a.acknowledged);

  if (criticalAlerts.length > 0) {
    return 'critical';
  }

  if (warningAlerts.length > 0 || metrics.falsePositiveRate > 0.1) {
    return 'degraded';
  }

  return 'active';
}

/**
 * Generate performance report for a pattern
 */
export function generatePerformanceReport(
  patternId: string,
  metrics: PatternMetricsSnapshot[],
  alerts: PerformanceDegradationAlert[]
): string {
  if (metrics.length === 0) {
    return 'No metrics available for this pattern.';
  }

  const current = metrics[metrics.length - 1];
  const previous = metrics.length > 1 ? metrics[metrics.length - 2] : null;

  const fpRateChange = previous ? ((current.falsePositiveRate - previous.falsePositiveRate) * 100).toFixed(2) : 'N/A';
  const errorReductionChange = previous
    ? (current.errorReductionPercent - previous.errorReductionPercent).toFixed(1)
    : 'N/A';

  const trend = calculateTrend(metrics);
  const status = determinePatternStatus(current, alerts);

  return `
Pattern Performance Report
===========================

Pattern ID: ${patternId}
Status: ${status.toUpperCase()}
Trend: ${trend.charAt(0).toUpperCase() + trend.slice(1)}

Current Metrics:
- False Positive Rate: ${(current.falsePositiveRate * 100).toFixed(2)}%
- Error Reduction: ${current.errorReductionPercent.toFixed(1)}%
- Affected Users: ${current.affectedUsers.toLocaleString()}
- Suppressed Errors: ${current.suppressedErrors.toLocaleString()}
- Avg Response Time: ${current.avgResponseTime.toFixed(0)}ms

Changes from Previous Period:
- False Positive Rate Change: ${fpRateChange}%
- Error Reduction Change: ${errorReductionChange}%

Active Alerts: ${alerts.filter((a) => !a.acknowledged).length}
${alerts
  .filter((a) => !a.acknowledged)
  .map((a) => `- [${a.severity.toUpperCase()}] ${a.reason}`)
  .join('\n')}

Last Updated: ${current.timestamp.toISOString()}
`;
}

/**
 * Calculate pattern health score (0-100)
 */
export function calculateHealthScore(metrics: PatternMetricsSnapshot): number {
  let score = 100;

  // Deduct points for false positive rate
  score -= Math.min(50, metrics.falsePositiveRate * 500);

  // Add points for error reduction
  score += Math.min(30, (metrics.errorReductionPercent / 100) * 30);

  // Deduct points for high response time
  if (metrics.avgResponseTime > 500) {
    score -= Math.min(20, (metrics.avgResponseTime - 500) / 50);
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Recommend action based on pattern performance
 */
export function recommendAction(
  metrics: PatternMetricsSnapshot,
  alerts: PerformanceDegradationAlert[],
  trend: 'improving' | 'stable' | 'degrading'
): string {
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical' && !a.acknowledged);

  if (criticalAlerts.length > 0) {
    return 'CRITICAL: Immediate action required. Consider disabling this pattern.';
  }

  if (trend === 'degrading' && metrics.falsePositiveRate > 0.08) {
    return 'WARNING: Performance degrading rapidly. Review pattern configuration.';
  }

  if (metrics.falsePositiveRate > 0.1) {
    return 'ACTION: High false positive rate. Consider adjusting pattern threshold.';
  }

  if (metrics.errorReductionPercent < 50) {
    return 'REVIEW: Low error reduction effectiveness. Pattern may need refinement.';
  }

  if (trend === 'improving') {
    return 'GOOD: Pattern performance is improving. Continue monitoring.';
  }

  return 'STABLE: Pattern performing as expected. Continue monitoring.';
}
