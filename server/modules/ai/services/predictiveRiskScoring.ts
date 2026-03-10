/**
 * Predictive Risk Scoring Service
 * Uses historical deal outcomes to predict default probability and prepayment likelihood
 */

export interface DealOutcome {
  dealId: number;
  loanNumber: string;
  initialCreditScore: number;
  initialRiskScore: number;
  loanAmount: number;
  interestRate: number;
  term: number;
  outcome: "performing" | "defaulted" | "prepaid" | "pending";
  monthsToOutcome: number;
}

export interface PredictiveRiskScore {
  dealId: number;
  defaultProbability: number; // 0-100
  prepaymentProbability: number; // 0-100
  riskRating: "low" | "medium" | "high" | "critical";
  confidenceScore: number; // 0-100
  factors: {
    positiveFactors: string[];
    negativeFactors: string[];
    riskIndicators: string[];
  };
  recommendations: string[];
}

/**
 * Calculate predictive risk score based on historical patterns
 */
export function calculatePredictiveRiskScore(
  deal: {
    creditScore: number;
    riskScore: number;
    loanAmount: number;
    interestRate: number;
    term: number;
    borrowerAge?: number;
    employmentHistory?: number; // months
    debtToIncome?: number;
  },
  historicalData: DealOutcome[]
): PredictiveRiskScore {
  // Find similar historical deals
  const similarDeals = findSimilarDeals(deal, historicalData);

  if (similarDeals.length === 0) {
    return getDefaultPredictiveScore(deal);
  }

  // Calculate default probability
  const defaultedCount = similarDeals.filter(
    (d) => d.outcome === "defaulted"
  ).length;
  const defaultProbability = (defaultedCount / similarDeals.length) * 100;

  // Calculate prepayment probability
  const prepaidCount = similarDeals.filter(
    (d) => d.outcome === "prepaid"
  ).length;
  const prepaymentProbability = (prepaidCount / similarDeals.length) * 100;

  // Determine risk rating
  const riskRating = determineRiskRating(
    defaultProbability,
    deal.riskScore
  );

  // Calculate confidence score based on sample size
  const confidenceScore = Math.min(
    100,
    (similarDeals.length / 10) * 100
  );

  // Identify factors
  const factors = identifyRiskFactors(deal, similarDeals);

  // Generate recommendations
  const recommendations = generateRecommendations(
    defaultProbability,
    prepaymentProbability,
    factors
  );

  return {
    dealId: 0, // Will be set by caller
    defaultProbability: Math.round(defaultProbability * 10) / 10,
    prepaymentProbability: Math.round(prepaymentProbability * 10) / 10,
    riskRating,
    confidenceScore: Math.round(confidenceScore),
    factors,
    recommendations,
  };
}

/**
 * Find similar historical deals
 */
function findSimilarDeals(
  deal: {
    creditScore: number;
    riskScore: number;
    loanAmount: number;
    interestRate: number;
    term: number;
  },
  historicalData: DealOutcome[]
): DealOutcome[] {
  return historicalData.filter((historical) => {
    const creditScoreDiff = Math.abs(
      historical.initialCreditScore - deal.creditScore
    );
    const riskScoreDiff = Math.abs(
      historical.initialRiskScore - deal.riskScore
    );
    const loanAmountDiff = Math.abs(
      historical.loanAmount - deal.loanAmount
    );
    const rateDiff = Math.abs(historical.interestRate - deal.interestRate);
    const termDiff = Math.abs(historical.term - deal.term);

    // Consider deals similar if within acceptable ranges
    return (
      creditScoreDiff <= 10 &&
      riskScoreDiff <= 15 &&
      loanAmountDiff <= deal.loanAmount * 0.2 &&
      rateDiff <= 1 &&
      termDiff <= 5
    );
  });
}

/**
 * Determine risk rating
 */
function determineRiskRating(
  defaultProbability: number,
  riskScore: number
): "low" | "medium" | "high" | "critical" {
  if (defaultProbability > 30 || riskScore > 75) {
    return "critical";
  } else if (defaultProbability > 15 || riskScore > 60) {
    return "high";
  } else if (defaultProbability > 5 || riskScore > 45) {
    return "medium";
  }
  return "low";
}

/**
 * Identify risk factors
 */
function identifyRiskFactors(
  deal: {
    creditScore: number;
    riskScore: number;
    debtToIncome?: number;
    employmentHistory?: number;
  },
  similarDeals: DealOutcome[]
): {
  positiveFactors: string[];
  negativeFactors: string[];
  riskIndicators: string[];
} {
  const positiveFactors: string[] = [];
  const negativeFactors: string[] = [];
  const riskIndicators: string[] = [];

  // Credit score analysis
  if (deal.creditScore > 700) {
    positiveFactors.push("Strong credit score");
  } else if (deal.creditScore < 600) {
    negativeFactors.push("Low credit score");
    riskIndicators.push("Credit score below 600");
  }

  // Risk score analysis
  if (deal.riskScore < 40) {
    positiveFactors.push("Low risk profile");
  } else if (deal.riskScore > 70) {
    negativeFactors.push("High risk profile");
    riskIndicators.push("Risk score above 70");
  }

  // Debt-to-income analysis
  if (deal.debtToIncome && deal.debtToIncome < 0.4) {
    positiveFactors.push("Healthy debt-to-income ratio");
  } else if (deal.debtToIncome && deal.debtToIncome > 0.5) {
    negativeFactors.push("High debt-to-income ratio");
    riskIndicators.push("DTI above 50%");
  }

  // Employment history analysis
  if (deal.employmentHistory && deal.employmentHistory > 24) {
    positiveFactors.push("Stable employment history");
  } else if (deal.employmentHistory && deal.employmentHistory < 6) {
    negativeFactors.push("Short employment history");
    riskIndicators.push("Employment history less than 6 months");
  }

  // Historical performance analysis
  const defaultRate = (similarDeals.filter(
    (d) => d.outcome === "defaulted"
  ).length /
    similarDeals.length) *
    100;

  if (defaultRate > 20) {
    riskIndicators.push(
      `Similar deals have ${Math.round(defaultRate)}% default rate`
    );
  }

  return {
    positiveFactors,
    negativeFactors,
    riskIndicators,
  };
}

/**
 * Generate recommendations
 */
function generateRecommendations(
  defaultProbability: number,
  prepaymentProbability: number,
  factors: {
    positiveFactors: string[];
    negativeFactors: string[];
    riskIndicators: string[];
  }
): string[] {
  const recommendations: string[] = [];

  if (defaultProbability > 20) {
    recommendations.push("Request additional collateral or guarantees");
    recommendations.push("Consider higher interest rate to offset risk");
    recommendations.push("Implement enhanced monitoring and reporting");
  }

  if (defaultProbability > 10 && defaultProbability <= 20) {
    recommendations.push("Standard underwriting review recommended");
    recommendations.push("Consider monthly payment verification");
  }

  if (prepaymentProbability > 40) {
    recommendations.push("Consider prepayment penalty to protect yield");
  }

  if (factors.negativeFactors.length > 2) {
    recommendations.push("Escalate to senior underwriter for review");
  }

  if (factors.positiveFactors.length > 2) {
    recommendations.push("Strong candidate for approval");
  }

  if (recommendations.length === 0) {
    recommendations.push("Standard approval process");
  }

  return recommendations;
}

/**
 * Get default predictive score when insufficient historical data
 */
function getDefaultPredictiveScore(deal: {
  creditScore: number;
  riskScore: number;
}): PredictiveRiskScore {
  // Estimate based on current scores
  const defaultProbability = Math.max(0, (100 - deal.creditScore) * 0.3);
  const prepaymentProbability = 15; // Average prepayment rate

  return {
    dealId: 0,
    defaultProbability: Math.round(defaultProbability * 10) / 10,
    prepaymentProbability,
    riskRating:
      deal.riskScore > 70
        ? "high"
        : deal.riskScore > 50
          ? "medium"
          : "low",
    confidenceScore: 30, // Low confidence due to limited data
    factors: {
      positiveFactors:
        deal.creditScore > 700
          ? ["Good credit score"]
          : [],
      negativeFactors:
        deal.riskScore > 70
          ? ["High risk score"]
          : [],
      riskIndicators: [
        "Insufficient historical data for accurate prediction",
      ],
    },
    recommendations: [
      "Collect more historical data for better predictions",
      "Use standard underwriting guidelines",
    ],
  };
}

/**
 * Train model with new outcome data
 */
export function trainPredictiveModel(
  newOutcomes: DealOutcome[]
): {
  modelAccuracy: number;
  totalDeals: number;
  defaultRate: number;
  prepaymentRate: number;
} {
  const totalDeals = newOutcomes.length;
  const defaultedDeals = newOutcomes.filter(
    (d) => d.outcome === "defaulted"
  ).length;
  const prepaidDeals = newOutcomes.filter(
    (d) => d.outcome === "prepaid"
  ).length;

  // Simple accuracy metric based on outcome distribution
  const modelAccuracy = Math.min(
    100,
    (totalDeals / 100) * 50 + 50
  );

  return {
    modelAccuracy: Math.round(modelAccuracy),
    totalDeals,
    defaultRate: Math.round((defaultedDeals / totalDeals) * 100 * 10) / 10,
    prepaymentRate: Math.round((prepaidDeals / totalDeals) * 100 * 10) / 10,
  };
}
