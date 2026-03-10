import { describe, it, expect, beforeEach } from "vitest";
import {
  calculatePortfolioStatistics,
  benchmarkDeal,
  compareDeals,
  identifyOutliers,
  generatePortfolioSummary,
} from "../services/riskBenchmarking";

describe("Risk Benchmarking Service", () => {
  const mockDeals = [
    { creditScore: 750, riskScore: 40, outcome: "performing" as const },
    { creditScore: 720, riskScore: 50, outcome: "performing" as const },
    { creditScore: 680, riskScore: 60, outcome: "performing" as const },
    { creditScore: 650, riskScore: 70, outcome: "defaulted" as const },
    { creditScore: 800, riskScore: 30, outcome: "performing" as const },
  ];

  describe("calculatePortfolioStatistics", () => {
    it("should calculate correct average scores", () => {
      const stats = calculatePortfolioStatistics(mockDeals);
      expect(stats.averageCreditScore).toBe(720);
      expect(stats.averageRiskScore).toBe(50);
    });

    it("should calculate correct median scores", () => {
      const stats = calculatePortfolioStatistics(mockDeals);
      expect(stats.medianCreditScore).toBe(720);
      expect(stats.medianRiskScore).toBe(50);
    });

    it("should identify min and max scores", () => {
      const stats = calculatePortfolioStatistics(mockDeals);
      expect(stats.minCreditScore).toBe(650);
      expect(stats.maxCreditScore).toBe(800);
      expect(stats.minRiskScore).toBe(30);
      expect(stats.maxRiskScore).toBe(70);
    });

    it("should count deal outcomes correctly", () => {
      const stats = calculatePortfolioStatistics(mockDeals);
      expect(stats.totalDeals).toBe(5);
      expect(stats.performingDeals).toBe(4);
      expect(stats.defaultedDeals).toBe(1);
    });

    it("should handle empty deals array", () => {
      const stats = calculatePortfolioStatistics([]);
      expect(stats.totalDeals).toBe(0);
      expect(stats.averageCreditScore).toBe(700);
    });

    it("should calculate standard deviation", () => {
      const stats = calculatePortfolioStatistics(mockDeals);
      expect(stats.stdDevCreditScore).toBeGreaterThan(0);
      expect(stats.stdDevRiskScore).toBeGreaterThan(0);
    });
  });

  describe("benchmarkDeal", () => {
    let portfolio: ReturnType<typeof calculatePortfolioStatistics>;

    beforeEach(() => {
      portfolio = calculatePortfolioStatistics(mockDeals);
    });

    it("should classify excellent deals as outlier_high", () => {
      const deal = { creditScore: 850, riskScore: 20 };
      const benchmark = benchmarkDeal(deal, portfolio, mockDeals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore })));
      expect(benchmark.classification).toBe("outlier_high");
    });

    it("should classify poor deals as outlier_low", () => {
      const deal = { creditScore: 550, riskScore: 85 };
      const benchmark = benchmarkDeal(deal, portfolio, mockDeals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore })));
      expect(benchmark.classification).toBe("outlier_low");
    });

    it("should classify above average deals correctly", () => {
      const deal = { creditScore: 760, riskScore: 35 };
      const benchmark = benchmarkDeal(deal, portfolio, mockDeals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore })));
      expect(["above_average", "outlier_high"]).toContain(benchmark.classification);
    });

    it("should calculate correct percentiles", () => {
      const deal = { creditScore: 750, riskScore: 40 };
      const benchmark = benchmarkDeal(deal, portfolio, mockDeals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore })));
      expect(benchmark.creditPercentile).toBeGreaterThanOrEqual(0);
      expect(benchmark.creditPercentile).toBeLessThanOrEqual(100);
      expect(benchmark.riskPercentile).toBeGreaterThanOrEqual(0);
      expect(benchmark.riskPercentile).toBeLessThanOrEqual(100);
    });

    it("should calculate vs average correctly", () => {
      const deal = { creditScore: 750, riskScore: 40 };
      const benchmark = benchmarkDeal(deal, portfolio, mockDeals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore })));
      expect(benchmark.creditVsAverage).toBe(30);
      expect(benchmark.riskVsAverage).toBe(-10);
    });

    it("should generate appropriate recommendations", () => {
      const deal = { creditScore: 850, riskScore: 20 };
      const benchmark = benchmarkDeal(deal, portfolio, mockDeals.map((d) => ({ creditScore: d.creditScore, riskScore: d.riskScore })));
      expect(benchmark.recommendation).toContain("Excellent");
    });
  });

  describe("compareDeals", () => {
    it("should compare multiple deals", () => {
      const dealsToCompare = [
        { id: 1, creditScore: 750, riskScore: 40 },
        { id: 2, creditScore: 680, riskScore: 60 },
        { id: 3, creditScore: 800, riskScore: 30 },
      ];
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const results = compareDeals(dealsToCompare, portfolio);
      expect(results).toHaveLength(3);
      expect(results[0].dealId).toBe(1);
      expect(results[1].dealId).toBe(2);
      expect(results[2].dealId).toBe(3);
    });

    it("should maintain deal IDs in comparison results", () => {
      const dealsToCompare = [
        { id: 101, creditScore: 750, riskScore: 40 },
        { id: 102, creditScore: 680, riskScore: 60 },
      ];
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const results = compareDeals(dealsToCompare, portfolio);
      expect(results[0].dealId).toBe(101);
      expect(results[1].dealId).toBe(102);
    });
  });

  describe("identifyOutliers", () => {
    it("should identify high outliers", () => {
      const dealsToCheck = [
        { id: 1, creditScore: 850, riskScore: 20 },
        { id: 2, creditScore: 720, riskScore: 50 },
      ];
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const { highOutliers } = identifyOutliers(dealsToCheck, portfolio);
      expect(highOutliers.length).toBeGreaterThan(0);
      expect(highOutliers[0].classification).toBe("outlier_high");
    });

    it("should identify low outliers", () => {
      const dealsToCheck = [
        { id: 1, creditScore: 550, riskScore: 85 },
        { id: 2, creditScore: 720, riskScore: 50 },
      ];
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const { lowOutliers } = identifyOutliers(dealsToCheck, portfolio);
      expect(lowOutliers.length).toBeGreaterThan(0);
      expect(lowOutliers[0].classification).toBe("outlier_low");
    });

    it("should return empty arrays when no outliers", () => {
      const dealsToCheck = [
        { id: 1, creditScore: 720, riskScore: 50 },
        { id: 2, creditScore: 710, riskScore: 52 },
      ];
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const { highOutliers, lowOutliers } = identifyOutliers(dealsToCheck, portfolio);
      expect(highOutliers.length).toBe(0);
      expect(lowOutliers.length).toBe(0);
    });
  });

  describe("generatePortfolioSummary", () => {
    it("should generate summary with health score", () => {
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const summary = generatePortfolioSummary(portfolio);
      expect(summary.healthScore).toBeGreaterThanOrEqual(0);
      expect(summary.healthScore).toBeLessThanOrEqual(100);
    });

    it("should classify low risk portfolios", () => {
      const lowRiskDeals = [
        { creditScore: 800, riskScore: 20, outcome: "performing" as const },
        { creditScore: 790, riskScore: 25, outcome: "performing" as const },
        { creditScore: 810, riskScore: 15, outcome: "performing" as const },
      ];
      const portfolio = calculatePortfolioStatistics(lowRiskDeals);
      const summary = generatePortfolioSummary(portfolio);
      expect(summary.riskLevel).toBe("low");
    });

    it("should classify high risk portfolios", () => {
      const highRiskDeals = [
        { creditScore: 550, riskScore: 80, outcome: "defaulted" as const },
        { creditScore: 600, riskScore: 75, outcome: "defaulted" as const },
        { creditScore: 580, riskScore: 85, outcome: "defaulted" as const },
      ];
      const portfolio = calculatePortfolioStatistics(highRiskDeals);
      const summary = generatePortfolioSummary(portfolio);
      expect(summary.riskLevel).toBe("high");
    });

    it("should include summary text", () => {
      const portfolio = calculatePortfolioStatistics(mockDeals);
      const summary = generatePortfolioSummary(portfolio);
      expect(summary.summary).toContain("Portfolio");
      expect(summary.summary).toContain("deals");
    });
  });

  describe("Edge Cases", () => {
    it("should handle single deal", () => {
      const singleDeal = [{ creditScore: 750, riskScore: 40, outcome: "performing" as const }];
      const stats = calculatePortfolioStatistics(singleDeal);
      expect(stats.totalDeals).toBe(1);
      expect(stats.averageCreditScore).toBe(750);
    });

    it("should handle identical scores", () => {
      const identicalDeals = [
        { creditScore: 700, riskScore: 50, outcome: "performing" as const },
        { creditScore: 700, riskScore: 50, outcome: "performing" as const },
        { creditScore: 700, riskScore: 50, outcome: "performing" as const },
      ];
      const stats = calculatePortfolioStatistics(identicalDeals);
      expect(stats.averageCreditScore).toBe(700);
      expect(stats.stdDevCreditScore).toBe(0);
    });

    it("should handle extreme score differences", () => {
      const extremeDeals = [
        { creditScore: 300, riskScore: 95, outcome: "defaulted" as const },
        { creditScore: 850, riskScore: 10, outcome: "performing" as const },
      ];
      const stats = calculatePortfolioStatistics(extremeDeals);
      expect(stats.minCreditScore).toBe(300);
      expect(stats.maxCreditScore).toBe(850);
      expect(stats.stdDevCreditScore).toBeGreaterThan(0);
    });

    it("should handle all defaulted deals", () => {
      const defaultedDeals = [
        { creditScore: 600, riskScore: 70, outcome: "defaulted" as const },
        { creditScore: 620, riskScore: 65, outcome: "defaulted" as const },
      ];
      const stats = calculatePortfolioStatistics(defaultedDeals);
      expect(stats.performingDeals).toBe(0);
      expect(stats.defaultedDeals).toBe(2);
    });
  });
});
