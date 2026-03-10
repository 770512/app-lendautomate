/**
 * A/B Testing Framework for LLM Providers
 * Compares Groq vs Forge on quality, cost, and performance
 */

export interface ABTestResult {
  testId: string;
  timestamp: Date;
  useCase: string;
  provider: "groq" | "forge";
  model: string;
  input: string;
  output: string;
  latencyMs: number;
  tokenCount: number;
  estimatedCost: number;
  qualityScore?: number; // 0-100, set by manual review or automated metrics
  userId?: string;
}

export interface ABTestComparison {
  useCase: string;
  groqResults: ABTestResult[];
  forgeResults: ABTestResult[];
  summary: {
    groqAverageLatency: number;
    forgeAverageLatency: number;
    groqAverageQuality: number;
    forgeAverageQuality: number;
    groqTotalCost: number;
    forgeTotalCost: number;
    costSavings: number;
    costSavingsPercentage: number;
    latencyDifference: number; // ms
    qualityDifference: number; // 0-100
    recommendation: "groq" | "forge" | "equivalent";
  };
}

class ABTestingFramework {
  private results: ABTestResult[] = [];
  private readonly MAX_RESULTS = 50000;

  /**
   * Record an A/B test result
   */
  recordResult(result: ABTestResult): void {
    this.results.push(result);

    // Keep memory bounded
    if (this.results.length > this.MAX_RESULTS) {
      this.results = this.results.slice(-this.MAX_RESULTS);
    }
  }

  /**
   * Compare providers for a specific use case
   */
  compareProviders(useCase: string, hoursAgo: number = 24): ABTestComparison {
    const cutoffTime = new Date(Date.now() - hoursAgo * 3600000);
    const useCaseResults = this.results.filter(
      (r) => r.useCase === useCase && r.timestamp > cutoffTime
    );

    const groqResults = useCaseResults.filter((r) => r.provider === "groq");
    const forgeResults = useCaseResults.filter((r) => r.provider === "forge");

    // Calculate averages
    const groqAverageLatency =
      groqResults.length > 0
        ? groqResults.reduce((sum, r) => sum + r.latencyMs, 0) /
          groqResults.length
        : 0;

    const forgeAverageLatency =
      forgeResults.length > 0
        ? forgeResults.reduce((sum, r) => sum + r.latencyMs, 0) /
          forgeResults.length
        : 0;

    const groqAverageQuality =
      groqResults.length > 0
        ? groqResults.reduce((sum, r) => sum + (r.qualityScore || 0), 0) /
          groqResults.length
        : 0;

    const forgeAverageQuality =
      forgeResults.length > 0
        ? forgeResults.reduce((sum, r) => sum + (r.qualityScore || 0), 0) /
          forgeResults.length
        : 0;

    const groqTotalCost = groqResults.reduce(
      (sum, r) => sum + r.estimatedCost,
      0
    );
    const forgeTotalCost = forgeResults.reduce(
      (sum, r) => sum + r.estimatedCost,
      0
    );

    const costSavings = forgeTotalCost - groqTotalCost;
    const costSavingsPercentage =
      forgeTotalCost > 0 ? (costSavings / forgeTotalCost) * 100 : 0;

    const latencyDifference = forgeAverageLatency - groqAverageLatency;
    const qualityDifference = forgeAverageQuality - groqAverageQuality;

    // Make recommendation
    let recommendation: "groq" | "forge" | "equivalent" = "equivalent";

    // If Groq is significantly cheaper and quality is similar or better
    if (costSavingsPercentage > 20 && qualityDifference > -5) {
      recommendation = "groq";
    }
    // If Forge has significantly better quality and cost difference is small
    else if (qualityDifference > 10 && costSavingsPercentage < 50) {
      recommendation = "forge";
    }

    return {
      useCase,
      groqResults,
      forgeResults,
      summary: {
        groqAverageLatency,
        forgeAverageLatency,
        groqAverageQuality,
        forgeAverageQuality,
        groqTotalCost,
        forgeTotalCost,
        costSavings,
        costSavingsPercentage,
        latencyDifference,
        qualityDifference,
        recommendation,
      },
    };
  }

  /**
   * Get all comparisons across use cases
   */
  getAllComparisons(hoursAgo: number = 24): {
    [useCase: string]: ABTestComparison;
  } {
    const cutoffTime = new Date(Date.now() - hoursAgo * 3600000);
    const recentResults = this.results.filter((r) => r.timestamp > cutoffTime);

    const useCases = new Set(recentResults.map((r) => r.useCase));
    const comparisons: { [useCase: string]: ABTestComparison } = {};

    useCases.forEach((useCase) => {
      comparisons[useCase] = this.compareProviders(useCase, hoursAgo);
    });

    return comparisons;
  }

  /**
   * Get summary statistics
   */
  getSummaryStats(hoursAgo: number = 24): {
    totalTests: number;
    groqTests: number;
    forgeTests: number;
    averageCostSavings: number;
    averageLatencyDifference: number;
    recommendedProvider: "groq" | "forge" | "hybrid";
  } {
    const cutoffTime = new Date(Date.now() - hoursAgo * 3600000);
    const recentResults = this.results.filter((r) => r.timestamp > cutoffTime);

    const groqResults = recentResults.filter((r) => r.provider === "groq");
    const forgeResults = recentResults.filter((r) => r.provider === "forge");

    const groqTotalCost = groqResults.reduce(
      (sum, r) => sum + r.estimatedCost,
      0
    );
    const forgeTotalCost = forgeResults.reduce(
      (sum, r) => sum + r.estimatedCost,
      0
    );

    const costSavings = forgeTotalCost - groqTotalCost;
    const averageCostSavings =
      recentResults.length > 0 ? costSavings / recentResults.length : 0;

    const groqAverageLatency =
      groqResults.length > 0
        ? groqResults.reduce((sum, r) => sum + r.latencyMs, 0) /
          groqResults.length
        : 0;

    const forgeAverageLatency =
      forgeResults.length > 0
        ? forgeResults.reduce((sum, r) => sum + r.latencyMs, 0) /
          forgeResults.length
        : 0;

    const averageLatencyDifference = forgeAverageLatency - groqAverageLatency;

    // Recommend provider based on savings
    let recommendedProvider: "groq" | "forge" | "hybrid" = "hybrid";
    if (costSavings > forgeTotalCost * 0.3) {
      recommendedProvider = "groq";
    } else if (costSavings < 0) {
      recommendedProvider = "forge";
    }

    return {
      totalTests: recentResults.length,
      groqTests: groqResults.length,
      forgeTests: forgeResults.length,
      averageCostSavings,
      averageLatencyDifference,
      recommendedProvider,
    };
  }

  /**
   * Export results for analysis
   */
  exportResults(hoursAgo: number = 24): ABTestResult[] {
    const cutoffTime = new Date(Date.now() - hoursAgo * 3600000);
    return this.results.filter((r) => r.timestamp > cutoffTime);
  }

  /**
   * Clear old results
   */
  clearOldResults(daysAgo: number = 7): void {
    const cutoffTime = new Date(Date.now() - daysAgo * 24 * 3600000);
    this.results = this.results.filter((r) => r.timestamp > cutoffTime);
  }
}

// Singleton instance
let testingInstance: ABTestingFramework | null = null;

export function getABTestingFramework(): ABTestingFramework {
  if (!testingInstance) {
    testingInstance = new ABTestingFramework();
  }
  return testingInstance;
}
