/**
 * Comparative Deal Analysis Service
 * Analyzes and compares AI scores across multiple deals
 */

export interface DealScoreComparison {
  dealId: number;
  loanNumber: string;
  borrowerName: string;
  creditScore: number;
  riskScore: number;
  documentScore: number;
  stage: string;
  createdAt: Date;
}

export interface ComparativeAnalysis {
  deals: DealScoreComparison[];
  averageCredit: number;
  averageRisk: number;
  averageDocument: number;
  medianCredit: number;
  medianRisk: number;
  medianDocument: number;
  bestPerformer: DealScoreComparison | null;
  worstPerformer: DealScoreComparison | null;
  scoreDistribution: {
    creditScoreRanges: Record<string, number>;
    riskScoreRanges: Record<string, number>;
  };
  trends: {
    creditScoreTrend: "improving" | "declining" | "stable";
    riskScoreTrend: "improving" | "declining" | "stable";
    averageProcessingTime: number; // days
  };
}

/**
 * Compare scores across multiple deals
 */
export function compareDeals(
  deals: DealScoreComparison[]
): ComparativeAnalysis {
  if (deals.length === 0) {
    return {
      deals: [],
      averageCredit: 0,
      averageRisk: 0,
      averageDocument: 0,
      medianCredit: 0,
      medianRisk: 0,
      medianDocument: 0,
      bestPerformer: null,
      worstPerformer: null,
      scoreDistribution: {
        creditScoreRanges: {},
        riskScoreRanges: {},
      },
      trends: {
        creditScoreTrend: "stable",
        riskScoreTrend: "stable",
        averageProcessingTime: 0,
      },
    };
  }

  // Calculate averages
  const creditScores = deals.map((d) => d.creditScore);
  const riskScores = deals.map((d) => d.riskScore);
  const documentScores = deals.map((d) => d.documentScore);

  const averageCredit = creditScores.reduce((a, b) => a + b, 0) / deals.length;
  const averageRisk = riskScores.reduce((a, b) => a + b, 0) / deals.length;
  const averageDocument =
    documentScores.reduce((a, b) => a + b, 0) / deals.length;

  // Calculate medians
  const medianCredit = calculateMedian(creditScores);
  const medianRisk = calculateMedian(riskScores);
  const medianDocument = calculateMedian(documentScores);

  // Find best and worst performers
  const bestPerformer = deals.reduce((best, current) => {
    const bestScore = best.creditScore - best.riskScore;
    const currentScore = current.creditScore - current.riskScore;
    return currentScore > bestScore ? current : best;
  });

  const worstPerformer = deals.reduce((worst, current) => {
    const worstScore = worst.creditScore - worst.riskScore;
    const currentScore = current.creditScore - current.riskScore;
    return currentScore < worstScore ? current : worst;
  });

  // Calculate score distributions
  const creditScoreRanges = calculateDistribution(creditScores);
  const riskScoreRanges = calculateDistribution(riskScores);

  // Determine trends
  const creditScoreTrend = determineTrend(creditScores);
  const riskScoreTrend = determineTrend(riskScores);

  // Calculate average processing time
  const now = new Date();
  const processingTimes = deals.map((d) => {
    const days = Math.floor(
      (now.getTime() - d.createdAt.getTime()) / (1000 * 60 * 60 * 24)
    );
    return days;
  });
  const averageProcessingTime =
    processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length;

  return {
    deals,
    averageCredit,
    averageRisk,
    averageDocument,
    medianCredit,
    medianRisk,
    medianDocument,
    bestPerformer,
    worstPerformer,
    scoreDistribution: {
      creditScoreRanges,
      riskScoreRanges,
    },
    trends: {
      creditScoreTrend,
      riskScoreTrend,
      averageProcessingTime: Math.round(averageProcessingTime),
    },
  };
}

/**
 * Calculate median value
 */
function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  return sorted[mid];
}

/**
 * Calculate score distribution across ranges
 */
function calculateDistribution(
  scores: number[]
): Record<string, number> {
  const ranges = {
    "0-25": 0,
    "26-50": 0,
    "51-75": 0,
    "76-100": 0,
  };

  scores.forEach((score) => {
    if (score <= 25) ranges["0-25"]++;
    else if (score <= 50) ranges["26-50"]++;
    else if (score <= 75) ranges["51-75"]++;
    else ranges["76-100"]++;
  });

  return ranges;
}

/**
 * Determine trend direction
 */
function determineTrend(
  scores: number[]
): "improving" | "declining" | "stable" {
  if (scores.length < 2) return "stable";

  // Compare first half average to second half average
  const mid = Math.floor(scores.length / 2);
  const firstHalf = scores.slice(0, mid);
  const secondHalf = scores.slice(mid);

  const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

  const difference = secondAvg - firstAvg;

  if (Math.abs(difference) < 5) return "stable";
  if (difference > 0) return "improving";
  return "declining";
}

/**
 * Get deals by score range
 */
export function getDealsByScoreRange(
  deals: DealScoreComparison[],
  scoreType: "credit" | "risk" | "document",
  minScore: number,
  maxScore: number
): DealScoreComparison[] {
  return deals.filter((deal) => {
    const score =
      scoreType === "credit"
        ? deal.creditScore
        : scoreType === "risk"
          ? deal.riskScore
          : deal.documentScore;

    return score >= minScore && score <= maxScore;
  });
}

/**
 * Get deals sorted by score
 */
export function sortDealsByScore(
  deals: DealScoreComparison[],
  scoreType: "credit" | "risk" | "document",
  order: "asc" | "desc" = "desc"
): DealScoreComparison[] {
  return [...deals].sort((a, b) => {
    const scoreA =
      scoreType === "credit"
        ? a.creditScore
        : scoreType === "risk"
          ? a.riskScore
          : a.documentScore;

    const scoreB =
      scoreType === "credit"
        ? b.creditScore
        : scoreType === "risk"
          ? b.riskScore
          : b.documentScore;

    return order === "desc" ? scoreB - scoreA : scoreA - scoreB;
  });
}

/**
 * Get performance insights
 */
export function getPerformanceInsights(
  analysis: ComparativeAnalysis
): string[] {
  const insights: string[] = [];

  // Credit score insights
  if (analysis.averageCredit > 70) {
    insights.push(
      "Portfolio shows strong credit quality with average score above 70"
    );
  } else if (analysis.averageCredit < 50) {
    insights.push(
      "Portfolio credit quality is below average - consider enhanced underwriting"
    );
  }

  // Risk score insights
  if (analysis.averageRisk > 60) {
    insights.push(
      "Portfolio risk is elevated - monitor closely for potential defaults"
    );
  } else if (analysis.averageRisk < 40) {
    insights.push("Portfolio risk is well-controlled");
  } else {
    insights.push(
      `Portfolio risk score is moderate at ${analysis.averageRisk.toFixed(1)} - maintain current monitoring`
    );
  }

  // Trend insights - always include a trend summary
  const creditTrend = analysis.trends.creditScoreTrend;
  const riskTrend = analysis.trends.riskScoreTrend;
  if (creditTrend === "improving") {
    insights.push("Credit scores are improving over time - positive trend");
  } else if (creditTrend === "declining") {
    insights.push(
      "Credit scores are declining - investigate root causes and improve underwriting"
    );
  } else {
    insights.push("Credit score trend is stable - consistent portfolio performance");
  }

  if (riskTrend === "declining") {
    insights.push("Risk scores are improving - good risk management");
  } else if (riskTrend === "improving") {
    insights.push("Risk scores are increasing - heightened monitoring needed");
  } else {
    insights.push("Risk score trend is stable - portfolio risk is consistent");
  }

  // Processing time insights
  if (analysis.trends.averageProcessingTime > 30) {
    insights.push(
      `Average processing time is ${analysis.trends.averageProcessingTime} days - consider workflow optimization`
    );
  }

  return insights;
}
