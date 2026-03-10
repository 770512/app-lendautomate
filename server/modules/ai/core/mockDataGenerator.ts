/**
 * Mock AI Data Generator
 * Generates realistic AI scoring data for testing and demonstration
 */

export interface MockAIScores {
  creditScore: {
    score: number;
    confidence: number;
    riskFactors: string[];
    positiveFactors: string[];
    assessmentReport: string;
  };
  documentAnalysis: {
    documentsProcessed: number;
    anomalies: number;
    extractedData: Record<string, any>;
    anomalyDetails: string[];
  };
  riskAssessment: {
    riskScore: number;
    riskFactors: string[];
    mitigatingFactors: string[];
    recommendations: string[];
    assessmentSummary: string;
  };
  lastUpdated: Date;
}

export interface ScoreHistoryEntry {
  timestamp: Date;
  creditScore: number;
  riskScore: number;
  documentScore: number;
  stage: string;
}

export interface PortfolioComparison {
  borrowerScore: number;
  portfolioAverage: number;
  portfolioMedian: number;
  percentile: number;
  comparison: "above" | "below" | "average";
  trend: "improving" | "declining" | "stable";
}

/**
 * Generate realistic mock AI scores for a borrower
 */
export function generateMockAIScores(
  borrowerId: number,
  dealStage?: string
): MockAIScores {
  // Use borrowerId as seed for consistent but varied scores
  const seed = borrowerId * 7919; // Prime number for better distribution

  // Credit Score (0-100)
  const creditScore = 45 + ((seed % 100) * 0.55); // Skew towards higher scores
  const creditConfidence = 0.75 + (((seed * 13) % 25) * 0.01);

  // Risk Score (0-100)
  const riskScore = 30 + ((seed * 17) % 70);

  // Document Score (0-100)
  const documentScore = 50 + ((seed * 23) % 50);

  // Generate risk factors based on credit score
  const riskFactors = generateRiskFactors(creditScore, seed);

  // Generate positive factors
  const positiveFactors = generatePositiveFactors(creditScore, seed);

  // Generate extracted document data
  const extractedData = generateExtractedData(borrowerId, seed);

  // Generate anomalies
  const anomalies = generateAnomalies(seed);

  // Generate recommendations
  const recommendations = generateRecommendations(creditScore, riskScore, seed);

  return {
    creditScore: {
      score: Math.round(creditScore),
      confidence: Math.round(creditConfidence * 100) / 100,
      riskFactors,
      positiveFactors,
      assessmentReport: generateAssessmentReport(
        creditScore,
        riskScore,
        documentScore
      ),
    },
    documentAnalysis: {
      documentsProcessed: 3 + (seed % 5),
      anomalies: anomalies.length,
      extractedData,
      anomalyDetails: anomalies,
    },
    riskAssessment: {
      riskScore: Math.round(riskScore),
      riskFactors,
      mitigatingFactors: positiveFactors,
      recommendations,
      assessmentSummary: generateRiskSummary(riskScore, creditScore),
    },
    lastUpdated: new Date(),
  };
}

/**
 * Generate score history timeline
 */
export function generateScoreHistory(
  borrowerId: number,
  dealStage?: string
): ScoreHistoryEntry[] {
  const history: ScoreHistoryEntry[] = [];
  const stages = [
    "application",
    "processing",
    "underwriting",
    "approved",
    "clear_to_close",
  ];

  // Generate 5 historical entries
  for (let i = 0; i < 5; i++) {
    const daysAgo = (5 - i) * 2;
    const timestamp = new Date();
    timestamp.setDate(timestamp.getDate() - daysAgo);

    const stage = stages[Math.min(i, stages.length - 1)];

    // Scores gradually improve as deal progresses
    const creditScore = 40 + i * 8 + ((borrowerId * 7919) % 20);
    const riskScore = 50 - i * 5 - ((borrowerId * 7919) % 10);
    const documentScore = 45 + i * 7 + ((borrowerId * 7919) % 15);

    history.push({
      timestamp,
      creditScore: Math.round(creditScore),
      riskScore: Math.round(Math.max(0, riskScore)),
      documentScore: Math.round(documentScore),
      stage,
    });
  }

  return history;
}

/**
 * Generate portfolio comparison metrics
 */
export function generatePortfolioComparison(
  borrowerScore: number
): PortfolioComparison {
  // Portfolio statistics (these would come from real data in production)
  const portfolioAverage = 68;
  const portfolioMedian = 70;
  const portfolioStdDev = 12;

  // Calculate percentile
  const zScore = (borrowerScore - portfolioAverage) / portfolioStdDev;
  const percentile = Math.round(
    (1 / (1 + Math.exp(-zScore))) * 100
  );

  // Determine comparison
  const comparison =
    borrowerScore > portfolioAverage + 5
      ? "above"
      : borrowerScore < portfolioAverage - 5
        ? "below"
        : "average";

  // Determine trend (mock: random for now)
  const trend = Math.random() > 0.5 ? "improving" : "stable";

  return {
    borrowerScore,
    portfolioAverage,
    portfolioMedian,
    percentile,
    comparison,
    trend,
  };
}

/**
 * Generate realistic risk factors
 */
function generateRiskFactors(creditScore: number, seed: number): string[] {
  const allFactors = [
    "High debt-to-income ratio",
    "Recent late payments",
    "Limited credit history",
    "Multiple recent inquiries",
    "High credit utilization",
    "Recent bankruptcy filing",
    "Inconsistent employment history",
    "Low liquid reserves",
    "High loan-to-value ratio",
    "Property in declining market",
  ];

  const factors: string[] = [];

  if (creditScore < 50) {
    factors.push(allFactors[seed % allFactors.length]);
    factors.push(allFactors[(seed * 3) % allFactors.length]);
    factors.push(allFactors[(seed * 7) % allFactors.length]);
  } else if (creditScore < 70) {
    factors.push(allFactors[seed % allFactors.length]);
    factors.push(allFactors[(seed * 5) % allFactors.length]);
  } else {
    factors.push(allFactors[(seed * 11) % allFactors.length]);
  }

  return [...new Set(factors)]; // Remove duplicates
}

/**
 * Generate positive factors
 */
function generatePositiveFactors(creditScore: number, seed: number): string[] {
  const allFactors = [
    "Stable employment history",
    "Good payment history",
    "Low debt-to-income ratio",
    "Significant liquid reserves",
    "Strong credit score",
    "Consistent income",
    "Low credit utilization",
    "Long credit history",
    "No recent delinquencies",
    "Professional background",
  ];

  const factors: string[] = [];

  if (creditScore > 70) {
    factors.push(allFactors[seed % allFactors.length]);
    factors.push(allFactors[(seed * 3) % allFactors.length]);
    factors.push(allFactors[(seed * 7) % allFactors.length]);
  } else if (creditScore > 50) {
    factors.push(allFactors[seed % allFactors.length]);
    factors.push(allFactors[(seed * 5) % allFactors.length]);
  } else {
    factors.push(allFactors[(seed * 11) % allFactors.length]);
  }

  return [...new Set(factors)];
}

/**
 * Generate extracted document data
 */
function generateExtractedData(
  borrowerId: number,
  seed: number
): Record<string, any> {
  const baseIncome = 60000 + (seed % 200000);
  const baseAssets = 150000 + (seed % 500000);

  return {
    "Annual Income": `$${(baseIncome + seed % 50000).toLocaleString()}`,
    "Total Assets": `$${(baseAssets + seed % 200000).toLocaleString()}`,
    "Total Liabilities": `$${(baseAssets * 0.4 + seed % 100000).toLocaleString()}`,
    "Employment Status": ["Employed", "Self-Employed", "Retired"][seed % 3],
    "Years at Current Job": 2 + (seed % 15),
    "Bank Statements Verified": "Yes",
    "Tax Returns Verified": "Yes",
  };
}

/**
 * Generate anomalies detected in documents
 */
function generateAnomalies(seed: number): string[] {
  const allAnomalies = [
    "Income spike detected in Q4",
    "Unusual transaction pattern",
    "Multiple account transfers",
    "Large cash deposits",
    "Inconsistent employment dates",
    "Missing tax return for one year",
    "Discrepancy in reported assets",
  ];

  const anomalies: string[] = [];

  if (seed % 3 === 0) {
    anomalies.push(allAnomalies[seed % allAnomalies.length]);
  }
  if (seed % 5 === 0) {
    anomalies.push(allAnomalies[(seed * 7) % allAnomalies.length]);
  }

  return [...new Set(anomalies)];
}

/**
 * Generate recommendations
 */
function generateRecommendations(
  creditScore: number,
  riskScore: number,
  seed: number
): string[] {
  const recommendations: string[] = [];

  if (creditScore < 50) {
    recommendations.push("Request additional documentation for verification");
    recommendations.push("Consider requiring a co-signer");
    recommendations.push("Recommend financial counseling");
  }

  if (riskScore > 60) {
    recommendations.push("Increase loan monitoring frequency");
    recommendations.push("Consider higher interest rate");
  }

  if (creditScore > 70) {
    recommendations.push("Approve with standard terms");
    recommendations.push("Consider offering preferred rate");
  }

  recommendations.push("Verify all employment information");

  return recommendations;
}

/**
 * Generate assessment report
 */
function generateAssessmentReport(
  creditScore: number,
  riskScore: number,
  documentScore: number
): string {
  let report = "";

  if (creditScore > 70) {
    report =
      "Borrower demonstrates strong creditworthiness with a solid payment history and stable financial profile. ";
  } else if (creditScore > 50) {
    report =
      "Borrower shows moderate creditworthiness with some areas of concern that require monitoring. ";
  } else {
    report =
      "Borrower presents elevated credit risk with multiple factors requiring careful consideration. ";
  }

  report += `Document analysis reveals ${documentScore > 70 ? "complete" : "partial"} verification of stated income and assets. `;

  if (riskScore > 60) {
    report +=
      "Overall risk assessment suggests heightened monitoring and potentially stricter loan terms are warranted.";
  } else {
    report +=
      "Overall risk assessment suggests the borrower is suitable for standard lending terms.";
  }

  return report;
}

/**
 * Generate risk summary
 */
function generateRiskSummary(riskScore: number, creditScore: number): string {
  let summary = "";

  if (riskScore > 70) {
    summary = "High Risk: ";
  } else if (riskScore > 50) {
    summary = "Medium Risk: ";
  } else {
    summary = "Low Risk: ";
  }

  summary += `This borrower presents a ${riskScore > 60 ? "challenging" : "manageable"} risk profile. `;
  summary += `With a credit score of ${Math.round(creditScore)}, `;

  if (creditScore > 70) {
    summary +=
      "the borrower demonstrates strong financial discipline and should be considered a favorable candidate.";
  } else if (creditScore > 50) {
    summary +=
      "the borrower shows mixed signals that require additional verification and monitoring.";
  } else {
    summary +=
      "the borrower requires enhanced due diligence and may need additional safeguards.";
  }

  return summary;
}
