/**
 * LLM A/B Test Report Generator
 * Generates weekly reports comparing Groq vs Forge performance
 */

import { getABTestingFramework } from './llmABTesting';

export interface ABTestReport {
  reportId: string;
  generatedAt: Date;
  period: {
    startDate: Date;
    endDate: Date;
  };
  summary: {
    totalTests: number;
    groqTests: number;
    forgeTests: number;
  };
  metrics: {
    provider: 'groq' | 'forge';
    avgLatency: number;
    avgQualityScore: number;
    successRate: number;
    totalRequests: number;
    estimatedCost: number;
  }[];
  recommendations: {
    preferredProvider: 'groq' | 'forge';
    reason: string;
    estimatedMonthlySavings: number;
  };
  useCase: {
    name: string;
    groqMetrics: any;
    forgeMetrics: any;
    winner: 'groq' | 'forge' | 'tie';
  }[];
}

export class ABTestReporter {
  private static instance: ABTestReporter;

  private constructor() {}

  static getInstance(): ABTestReporter {
    if (!this.instance) {
      this.instance = new ABTestReporter();
    }
    return this.instance;
  }

  /**
   * Generate weekly A/B test report
   */
  generateWeeklyReport(startDate: Date, endDate: Date): ABTestReport {
    const testing = getABTestingFramework();
    const results = testing.getResults();

    // Filter results for the period
    const periodResults = results.filter(
      (r: any) => r.timestamp >= startDate && r.timestamp <= endDate
    );

    // Group by provider
    const groqResults = periodResults.filter((r: any) => r.provider === 'groq');
    const forgeResults = periodResults.filter((r: any) => r.provider === 'forge');

    // Calculate metrics
    const groqMetrics = this.calculateMetrics(groqResults, 'groq');
    const forgeMetrics = this.calculateMetrics(forgeResults, 'forge');

    // Group by use case
    const useCaseMap = new Map<string, any>();
    periodResults.forEach((result: any) => {
      if (!useCaseMap.has(result.useCase)) {
        useCaseMap.set(result.useCase, { groq: [], forge: [] });
      }
      const useCase = useCaseMap.get(result.useCase);
      if (result.provider === 'groq') {
        useCase.groq.push(result);
      } else {
        useCase.forge.push(result);
      }
    });

    const useCases = Array.from(useCaseMap.entries()).map(([name, data]) => ({
      name,
      groqMetrics: this.calculateMetrics(data.groq, 'groq'),
      forgeMetrics: this.calculateMetrics(data.forge, 'forge'),
      winner: this.determineWinner(
        this.calculateMetrics(data.groq, 'groq'),
        this.calculateMetrics(data.forge, 'forge')
      ),
    }));

    // Determine overall winner
    const preferredProvider = this.determineWinner(groqMetrics, forgeMetrics);
    const estimatedMonthlySavings = this.estimateMonthlySavings(
      groqMetrics,
      forgeMetrics
    );

    return {
      reportId: 'report-' + Date.now(),
      generatedAt: new Date(),
      period: { startDate, endDate },
      summary: {
        totalTests: periodResults.length,
        groqTests: groqResults.length,
        forgeTests: forgeResults.length,
      },
      metrics: [groqMetrics, forgeMetrics],
      recommendations: {
        preferredProvider,
        reason: this.getRecommendationReason(
          preferredProvider,
          groqMetrics,
          forgeMetrics
        ),
        estimatedMonthlySavings,
      },
      useCase: useCases,
    };
  }

  /**
   * Calculate metrics for a set of results
   */
  private calculateMetrics(
    results: any[],
    provider: 'groq' | 'forge'
  ): {
    provider: 'groq' | 'forge';
    avgLatency: number;
    avgQualityScore: number;
    successRate: number;
    totalRequests: number;
    estimatedCost: number;
  } {
    if (results.length === 0) {
      return {
        provider,
        avgLatency: 0,
        avgQualityScore: 0,
        successRate: 0,
        totalRequests: 0,
        estimatedCost: 0,
      };
    }

    const avgLatency =
      results.reduce((sum, r) => sum + (r.latency || 0), 0) / results.length;
    const avgQualityScore =
      results.reduce((sum, r) => sum + (r.qualityScore || 0), 0) /
      results.length;
    const successCount = results.filter((r) => r.success).length;
    const successRate = (successCount / results.length) * 100;

    // Estimate cost: Groq is free, Forge is ~$0.01 per request
    const costPerRequest = provider === 'groq' ? 0 : 0.01;
    const estimatedCost = results.length * costPerRequest;

    return {
      provider,
      avgLatency: Math.round(avgLatency),
      avgQualityScore: Math.round(avgQualityScore * 100) / 100,
      successRate: Math.round(successRate),
      totalRequests: results.length,
      estimatedCost: Math.round(estimatedCost * 100) / 100,
    };
  }

  /**
   * Determine winner between two providers
   */
  private determineWinner(
    groqMetrics: any,
    forgeMetrics: any
  ): 'groq' | 'forge' | 'tie' {
    if (groqMetrics.totalRequests === 0 && forgeMetrics.totalRequests === 0) {
      return 'tie';
    }
    if (groqMetrics.totalRequests === 0) return 'forge';
    if (forgeMetrics.totalRequests === 0) return 'groq';

    // Score: quality (40%) + speed (40%) + cost (20%)
    const groqScore =
      groqMetrics.avgQualityScore * 0.4 +
      (100 - Math.min(groqMetrics.avgLatency / 10, 100)) * 0.4 +
      (100 - Math.min(groqMetrics.estimatedCost * 10, 100)) * 0.2;

    const forgeScore =
      forgeMetrics.avgQualityScore * 0.4 +
      (100 - Math.min(forgeMetrics.avgLatency / 10, 100)) * 0.4 +
      (100 - Math.min(forgeMetrics.estimatedCost * 10, 100)) * 0.2;

    if (Math.abs(groqScore - forgeScore) < 5) return 'tie';
    return groqScore > forgeScore ? 'groq' : 'forge';
  }

  /**
   * Get recommendation reason
   */
  private getRecommendationReason(
    winner: 'groq' | 'forge' | 'tie',
    groqMetrics: any,
    forgeMetrics: any
  ): string {
    if (winner === 'tie') {
      return 'Both providers show similar performance. Choose based on your preference.';
    }

    if (winner === 'groq') {
      const savings =
        forgeMetrics.estimatedCost - groqMetrics.estimatedCost;
      return `Groq offers ${savings.toFixed(2)} cost savings with ${groqMetrics.avgQualityScore.toFixed(2)} quality score vs Forge's ${forgeMetrics.avgQualityScore.toFixed(2)}.`;
    }

    return `Forge provides ${forgeMetrics.avgQualityScore.toFixed(2)} quality score (vs Groq's ${groqMetrics.avgQualityScore.toFixed(2)}) with acceptable cost difference.`;
  }

  /**
   * Estimate monthly savings
   */
  private estimateMonthlySavings(
    groqMetrics: any,
    forgeMetrics: any
  ): number {
    // Assuming 4.3 weeks per month
    const weeklyCostDifference =
      forgeMetrics.estimatedCost - groqMetrics.estimatedCost;
    return Math.round(weeklyCostDifference * 4.3 * 100) / 100;
  }
}

export function getABTestReporter(): ABTestReporter {
  return ABTestReporter.getInstance();
}
