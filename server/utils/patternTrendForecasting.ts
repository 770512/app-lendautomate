export interface PerformanceMetric {
  timestamp: Date;
  healthScore: number;
  falsePositiveRate: number;
  errorReductionPercentage: number;
  affectedUsers: number;
}

export interface TrendForecast {
  patternId: string;
  patternName: string;
  currentTrend: 'improving' | 'stable' | 'degrading';
  trendStrength: number; // 0-1
  forecastedHealthScore: number;
  forecastedFalsePositiveRate: number;
  forecastedErrorReduction: number;
  forecastConfidence: number; // 0-1
  recommendedActions: string[];
  nextCheckpoint: Date;
  historicalDataPoints: number;
}

export interface OptimizationRecommendation {
  patternId: string;
  patternName: string;
  recommendationType: 'adjust_threshold' | 'refine_regex' | 'merge_patterns' | 'split_pattern' | 'retire_pattern';
  currentMetric: number;
  recommendedMetric: number;
  expectedImprovement: number; // percentage
  confidence: number; // 0-1
  rationale: string;
  implementation: string;
}

export class PatternTrendForecasting {
  /**
   * Calculate trend from historical metrics
   */
  static calculateTrend(metrics: PerformanceMetric[]): {
    trend: 'improving' | 'stable' | 'degrading';
    strength: number;
  } {
    if (metrics.length < 2) {
      return { trend: 'stable', strength: 0 };
    }

    // Sort by timestamp
    const sorted = [...metrics].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Calculate linear regression for health score
    const n = sorted.length;
    const xValues = Array.from({ length: n }, (_, i) => i);
    const yValues = sorted.map(m => m.healthScore);

    const xMean = xValues.reduce((a, b) => a + b) / n;
    const yMean = yValues.reduce((a, b) => a + b) / n;

    const numerator = xValues.reduce((sum, x, i) => sum + (x - xMean) * (yValues[i] - yMean), 0);
    const denominator = xValues.reduce((sum, x) => sum + Math.pow(x - xMean, 2), 0);

    const slope = denominator === 0 ? 0 : numerator / denominator;

    // Determine trend
    let trend: 'improving' | 'stable' | 'degrading';
    if (slope > 0.05) {
      trend = 'improving';
    } else if (slope < -0.05) {
      trend = 'degrading';
    } else {
      trend = 'stable';
    }

    const strength = Math.min(1, Math.abs(slope) * 10);

    return { trend, strength };
  }

  /**
   * Forecast future performance using exponential smoothing
   */
  static forecastMetrics(
    metrics: PerformanceMetric[],
    alpha: number = 0.3
  ): {
    forecastedHealthScore: number;
    forecastedFalsePositiveRate: number;
    forecastedErrorReduction: number;
  } {
    if (metrics.length === 0) {
      return {
        forecastedHealthScore: 0,
        forecastedFalsePositiveRate: 0,
        forecastedErrorReduction: 0,
      };
    }

    const sorted = [...metrics].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Exponential smoothing for each metric
    let healthScoreForecast = sorted[0].healthScore;
    let fpRateForecast = sorted[0].falsePositiveRate;
    let errorReductionForecast = sorted[0].errorReductionPercentage;

    for (let i = 1; i < sorted.length; i++) {
      healthScoreForecast = alpha * sorted[i].healthScore + (1 - alpha) * healthScoreForecast;
      fpRateForecast = alpha * sorted[i].falsePositiveRate + (1 - alpha) * fpRateForecast;
      errorReductionForecast = alpha * sorted[i].errorReductionPercentage + (1 - alpha) * errorReductionForecast;
    }

    return {
      forecastedHealthScore: Math.min(1, Math.max(0, healthScoreForecast)),
      forecastedFalsePositiveRate: Math.min(1, Math.max(0, fpRateForecast)),
      forecastedErrorReduction: Math.min(100, Math.max(0, errorReductionForecast)),
    };
  }

  /**
   * Calculate forecast confidence based on data consistency
   */
  static calculateForecastConfidence(metrics: PerformanceMetric[]): number {
    if (metrics.length < 3) return 0.3; // Low confidence with few data points

    // Calculate coefficient of variation for health score
    const healthScores = metrics.map(m => m.healthScore);
    const mean = healthScores.reduce((a, b) => a + b) / healthScores.length;
    const variance = healthScores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / healthScores.length;
    const stdDev = Math.sqrt(variance);
    const cv = mean === 0 ? 0 : stdDev / mean;

    // Lower CV = more consistent = higher confidence
    const consistencyConfidence = Math.max(0, 1 - cv);

    // More data points = higher confidence
    const dataPointsConfidence = Math.min(1, metrics.length / 10);

    // Combined confidence
    return (consistencyConfidence * 0.6 + dataPointsConfidence * 0.4);
  }

  /**
   * Generate trend forecast
   */
  static generateTrendForecast(
    patternId: string,
    patternName: string,
    metrics: PerformanceMetric[]
  ): TrendForecast {
    const { trend, strength } = this.calculateTrend(metrics);
    const { forecastedHealthScore, forecastedFalsePositiveRate, forecastedErrorReduction } = this.forecastMetrics(metrics);
    const confidence = this.calculateForecastConfidence(metrics);

    const recommendedActions = this.generateRecommendedActions(trend, strength, forecastedHealthScore, forecastedFalsePositiveRate);

    return {
      patternId,
      patternName,
      currentTrend: trend,
      trendStrength: strength,
      forecastedHealthScore,
      forecastedFalsePositiveRate,
      forecastedErrorReduction,
      forecastConfidence: confidence,
      recommendedActions,
      nextCheckpoint: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      historicalDataPoints: metrics.length,
    };
  }

  /**
   * Generate recommended actions based on trend
   */
  static generateRecommendedActions(
    trend: string,
    strength: number,
    healthScore: number,
    falsePositiveRate: number
  ): string[] {
    const actions: string[] = [];

    if (trend === 'degrading' && strength > 0.5) {
      actions.push('Consider rolling back pattern due to significant degradation');
      actions.push('Review recent changes to error patterns or system behavior');
    }

    if (falsePositiveRate > 0.1) {
      actions.push('High false positive rate detected - consider refining pattern regex');
      actions.push('Review false positive samples to identify common false matches');
    }

    if (healthScore < 0.6) {
      actions.push('Pattern health score below threshold - schedule review meeting');
      actions.push('Analyze root causes of performance decline');
    }

    if (trend === 'improving' && strength > 0.3) {
      actions.push('Pattern is improving - consider using as template for similar errors');
    }

    if (actions.length === 0) {
      actions.push('Continue monitoring - pattern performance is stable');
    }

    return actions;
  }

  /**
   * Generate optimization recommendations
   */
  static generateOptimizationRecommendations(
    patternId: string,
    patternName: string,
    currentMetrics: PerformanceMetric,
    historicalMetrics: PerformanceMetric[]
  ): OptimizationRecommendation[] {
    const recommendations: OptimizationRecommendation[] = [];

    // Analyze false positive rate
    if (currentMetrics.falsePositiveRate > 0.15) {
      recommendations.push({
        patternId,
        patternName,
        recommendationType: 'refine_regex',
        currentMetric: currentMetrics.falsePositiveRate,
        recommendedMetric: 0.05,
        expectedImprovement: ((currentMetrics.falsePositiveRate - 0.05) / currentMetrics.falsePositiveRate) * 100,
        confidence: 0.7,
        rationale: 'High false positive rate indicates pattern is too broad',
        implementation: 'Review false positive samples and add negative lookaheads or anchors to regex',
      });
    }

    // Analyze health score trend
    if (historicalMetrics.length >= 5) {
      const recentMetrics = historicalMetrics.slice(-5);
      const avgHealthScore = recentMetrics.reduce((sum, m) => sum + m.healthScore, 0) / recentMetrics.length;

      if (avgHealthScore < 0.7 && currentMetrics.healthScore < 0.7) {
        recommendations.push({
          patternId,
          patternName,
          recommendationType: 'adjust_threshold',
          currentMetric: currentMetrics.healthScore,
          recommendedMetric: 0.8,
          expectedImprovement: ((0.8 - currentMetrics.healthScore) / currentMetrics.healthScore) * 100,
          confidence: 0.6,
          rationale: 'Consistent low health score suggests threshold may be too strict',
          implementation: 'Adjust confidence threshold or error matching criteria',
        });
      }
    }

    // Analyze error reduction
    if (currentMetrics.errorReductionPercentage < 50) {
      recommendations.push({
        patternId,
        patternName,
        recommendationType: 'split_pattern',
        currentMetric: currentMetrics.errorReductionPercentage,
        recommendedMetric: 75,
        expectedImprovement: ((75 - currentMetrics.errorReductionPercentage) / currentMetrics.errorReductionPercentage) * 100,
        confidence: 0.5,
        rationale: 'Pattern may be catching too many unrelated errors',
        implementation: 'Split into multiple patterns targeting specific error types',
      });
    }

    return recommendations;
  }

  /**
   * Identify patterns for retirement
   */
  static identifyRetirementCandidates(
    patterns: Array<{
      patternId: string;
      patternName: string;
      metrics: PerformanceMetric[];
    }>
  ): OptimizationRecommendation[] {
    const candidates: OptimizationRecommendation[] = [];

    for (const pattern of patterns) {
      if (pattern.metrics.length === 0) continue;

      const recentMetrics = pattern.metrics.slice(-10);
      const avgHealthScore = recentMetrics.reduce((sum, m) => sum + m.healthScore, 0) / recentMetrics.length;
      const avgAffectedUsers = recentMetrics.reduce((sum, m) => sum + m.affectedUsers, 0) / recentMetrics.length;

      // Retire if health score is consistently low and affects few users
      if (avgHealthScore < 0.4 && avgAffectedUsers < 10) {
        candidates.push({
          patternId: pattern.patternId,
          patternName: pattern.patternName,
          recommendationType: 'retire_pattern',
          currentMetric: avgHealthScore,
          recommendedMetric: 0,
          expectedImprovement: 100,
          confidence: 0.8,
          rationale: 'Pattern has consistently low performance and minimal impact',
          implementation: 'Disable pattern and monitor for any negative effects',
        });
      }
    }

    return candidates;
  }

  /**
   * Generate forecast report
   */
  static generateForecastReport(forecast: TrendForecast): string {
    return `
Pattern Trend Forecast Report
=============================

Pattern: ${forecast.patternName}
Pattern ID: ${forecast.patternId}

Current Trend: ${forecast.currentTrend.toUpperCase()}
Trend Strength: ${(forecast.trendStrength * 100).toFixed(1)}%
Forecast Confidence: ${(forecast.forecastConfidence * 100).toFixed(1)}%

Forecasted Metrics:
- Health Score: ${forecast.forecastedHealthScore.toFixed(2)}
- False Positive Rate: ${(forecast.forecastedFalsePositiveRate * 100).toFixed(2)}%
- Error Reduction: ${forecast.forecastedErrorReduction.toFixed(1)}%

Historical Data Points: ${forecast.historicalDataPoints}
Next Checkpoint: ${forecast.nextCheckpoint.toISOString()}

Recommended Actions:
${forecast.recommendedActions.map(action => `- ${action}`).join('\n')}
    `.trim();
  }
}
