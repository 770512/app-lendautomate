/**
 * Risk Score Benchmarking Service
 * Compares individual deal risk scores against portfolio averages and industry benchmarks
 */

export interface PortfolioStatistics {
  averageCreditScore: number;
  averageRiskScore: number;
  medianCreditScore: number;
  medianRiskScore: number;
  minCreditScore: number;
  maxCreditScore: number;
  minRiskScore: number;
  maxRiskScore: number;
  stdDevCreditScore: number;
  stdDevRiskScore: number;
  totalDeals: number;
  performingDeals: number;
  defaultedDeals: number;
  prepaidDeals: number;
}

export interface RiskBenchmark {
  dealId: number;
  creditScore: number;
  riskScore: number;
  creditPercentile: number; // 0-100
  riskPercentile: number; // 0-100
  creditVsAverage: number; // difference from average
  riskVsAverage: number; // difference from average
  classification: "outlier_high" | "outlier_low" | "above_average" | "average" | "below_average";
  recommendation: string;
}

/**
 * Calculate portfolio statistics
 */
export function calculatePortfolioStatistics(deals: Array<{
  creditScore: number;
  riskScore: number;
  outcome?: "performing" | "defaulted" | "prepaid";
}>): PortfolioStatistics {
  if (deals.length === 0) {
    return getDefaultPortfolioStatistics();
  }

  const creditScores = deals.map((d) => d.creditScore).sort((a, b) => a - b);
  const riskScores = deals.map((d) => d.riskScore).sort((a, b) => a - b);

  const avgCredit = creditScores.reduce((a, b) => a + b, 0) / creditScores.length;
  const avgRisk = riskScores.reduce((a, b) => a + b, 0) / riskScores.length;

  const medianCredit =
    creditScores.length % 2 === 0
      ? (creditScores[creditScores.length / 2 - 1] + creditScores[creditScores.length / 2]) / 2
      : creditScores[Math.floor(creditScores.length / 2)];

  const medianRisk =
    riskScores.length % 2 === 0
      ? (riskScores[riskScores.length / 2 - 1] + riskScores[riskScores.length / 2]) / 2
      : riskScores[Math.floor(riskScores.length / 2)];

  const stdDevCredit = calculateStdDev(creditScores, avgCredit);
  const stdDevRisk = calculateStdDev(riskScores, avgRisk);

  const performingCount = deals.filter((d) => d.outcome === "performing").length;
  const defaultedCount = deals.filter((d) => d.outcome === "defaulted").length;
  const prepaidCount = deals.filter((d) => d.outcome === "prepaid").length;

  return {
    averageCreditScore: Math.round(avgCredit * 10) / 10,
    averageRiskScore: Math.round(avgRisk * 10) / 10,
    medianCreditScore: Math.round(medianCredit * 10) / 10,
    medianRiskScore: Math.round(medianRisk * 10) / 10,
    minCreditScore: creditScores[0],
    maxCreditScore: creditScores[creditScores.length - 1],
    minRiskScore: riskScores[0],
    maxRiskScore: riskScores[riskScores.length - 1],
    stdDevCreditScore: Math.round(stdDevCredit * 10) / 10,
    stdDevRiskScore: Math.round(stdDevRisk * 10) / 10,
    totalDeals: deals.length,
    performingDeals: performingCount,
    defaultedDeals: defaultedCount,
    prepaidDeals: prepaidCount,
  };
}

/**
 * Calculate percentile rank for a score
 */
function calculatePercentile(value: number, scores: number[]): number {
  const sortedScores = scores.sort((a, b) => a - b);
  const count = sortedScores.filter((s) => s <= value).length;
  return Math.round((count / sortedScores.length) * 100);
}

/**
 * Calculate standard deviation
 */
function calculateStdDev(values: number[], mean: number): number {
  const squaredDiffs = values.map((v) => Math.pow(v - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Benchmark a deal against portfolio
 */
export function benchmarkDeal(
  deal: { creditScore: number; riskScore: number },
  portfolio: PortfolioStatistics,
  allDeals: Array<{ creditScore: number; riskScore: number }>
): RiskBenchmark {
  const creditPercentile = calculatePercentile(
    deal.creditScore,
    allDeals.map((d) => d.creditScore)
  );
  const riskPercentile = calculatePercentile(
    deal.riskScore,
    allDeals.map((d) => d.riskScore)
  );

  const creditVsAverage = deal.creditScore - portfolio.averageCreditScore;
  const riskVsAverage = deal.riskScore - portfolio.averageRiskScore;

  // Use portfolio stdDev for outlier classification (2 standard deviations = outlier)
  const creditStdDev = portfolio.stdDevCreditScore || 50;
  const riskStdDev = portfolio.stdDevRiskScore || 20;
  const isHighCreditOutlier = creditVsAverage > 2 * creditStdDev;
  const isLowCreditOutlier = creditVsAverage < -2 * creditStdDev;
  const isLowRiskOutlier = riskVsAverage < -2 * riskStdDev; // low risk = good
  const isHighRiskOutlier = riskVsAverage > 2 * riskStdDev; // high risk = bad

  // Classify the deal
  let classification: "outlier_high" | "outlier_low" | "above_average" | "average" | "below_average";

  if (isHighCreditOutlier || isLowRiskOutlier) {
    classification = "outlier_high";
  } else if (isLowCreditOutlier || isHighRiskOutlier) {
    classification = "outlier_low";
  } else if (creditVsAverage > 20 || riskVsAverage < -20) {
    classification = "above_average";
  } else if (creditVsAverage < -20 || riskVsAverage > 20) {
    classification = "below_average";
  } else {
    classification = "average";
  }

  // Generate recommendation
  const recommendation = generateBenchmarkRecommendation(
    deal,
    portfolio,
    classification,
    creditPercentile,
    riskPercentile
  );

  return {
    dealId: 0, // Will be set by caller
    creditScore: deal.creditScore,
    riskScore: deal.riskScore,
    creditPercentile,
    riskPercentile,
    creditVsAverage: Math.round(creditVsAverage * 10) / 10,
    riskVsAverage: Math.round(riskVsAverage * 10) / 10,
    classification,
    recommendation,
  };
}

/**
 * Generate benchmark recommendation
 */
function generateBenchmarkRecommendation(
  deal: { creditScore: number; riskScore: number },
  portfolio: PortfolioStatistics,
  classification: string,
  creditPercentile: number,
  riskPercentile: number
): string {
  if (classification === "outlier_high") {
    return `Excellent deal - ${creditPercentile}th percentile credit score, ${riskPercentile}th percentile risk. Strong approval candidate.`;
  }

  if (classification === "outlier_low") {
    return `High-risk deal - ${creditPercentile}th percentile credit score, ${riskPercentile}th percentile risk. Requires additional scrutiny.`;
  }

  if (classification === "above_average") {
    return `Above-average deal - Credit score ${deal.creditScore} vs portfolio average ${portfolio.averageCreditScore}. Good approval candidate.`;
  }

  if (classification === "below_average") {
    return `Below-average deal - Risk score ${deal.riskScore} vs portfolio average ${portfolio.averageRiskScore}. Consider additional collateral or guarantees.`;
  }

  return `Average deal - Scores align with portfolio averages. Standard underwriting process recommended.`;
}

/**
 * Compare multiple deals
 */
export function compareDeals(
  deals: Array<{ id: number; creditScore: number; riskScore: number }>,
  portfolio: PortfolioStatistics
): RiskBenchmark[] {
  const allScores = deals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore }));

  return deals.map((deal) => {
    const benchmark = benchmarkDeal({ creditScore: deal.creditScore, riskScore: deal.riskScore }, portfolio, allScores);
    return { ...benchmark, dealId: deal.id };
  });
}

/**
 * Identify outliers in portfolio
 */
export function identifyOutliers(
  deals: Array<{ id: number; creditScore: number; riskScore: number }>,
  portfolio: PortfolioStatistics
): {
  highOutliers: RiskBenchmark[];
  lowOutliers: RiskBenchmark[];
} {
  const benchmarks = compareDeals(deals, portfolio);

  return {
    highOutliers: benchmarks.filter((b) => b.classification === "outlier_high"),
    lowOutliers: benchmarks.filter((b) => b.classification === "outlier_low"),
  };
}

/**
 * Get default portfolio statistics
 */
function getDefaultPortfolioStatistics(): PortfolioStatistics {
  return {
    averageCreditScore: 700,
    averageRiskScore: 50,
    medianCreditScore: 710,
    medianRiskScore: 48,
    minCreditScore: 550,
    maxCreditScore: 850,
    minRiskScore: 10,
    maxRiskScore: 90,
    stdDevCreditScore: 50,
    stdDevRiskScore: 20,
    totalDeals: 0,
    performingDeals: 0,
    defaultedDeals: 0,
    prepaidDeals: 0,
  };
}

/**
 * Generate portfolio summary report
 */
export function generatePortfolioSummary(portfolio: PortfolioStatistics): {
  summary: string;
  healthScore: number;
  riskLevel: "low" | "medium" | "high";
} {
  const performanceRate = portfolio.totalDeals > 0 
    ? (portfolio.performingDeals / portfolio.totalDeals) * 100 
    : 0;

  const defaultRate = portfolio.totalDeals > 0 
    ? (portfolio.defaultedDeals / portfolio.totalDeals) * 100 
    : 0;

  // Calculate health score (0-100)
  const healthScore = Math.round(
    performanceRate * 0.6 + (100 - defaultRate) * 0.4
  );

  // Determine risk level
  let riskLevel: "low" | "medium" | "high" = "medium";
  if (defaultRate < 2 && portfolio.averageRiskScore < 40) {
    riskLevel = "low";
  } else if (defaultRate > 5 || portfolio.averageRiskScore > 60) {
    riskLevel = "high";
  }

  const summary = `Portfolio of ${portfolio.totalDeals} deals with ${performanceRate.toFixed(1)}% performing rate and ${defaultRate.toFixed(1)}% default rate. Average credit score: ${portfolio.averageCreditScore}, Average risk score: ${portfolio.averageRiskScore}.`;

  return { summary, healthScore, riskLevel };
}
