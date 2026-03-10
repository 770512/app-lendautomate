import { describe, it, expect, beforeEach } from "vitest";
import {
  checkScoreAlerts,
  getAlertStatistics,
  suppressAlerts,
  areAlertsSuppressed,
  type ScoreAlert,
  type ScoreAlertConfig,
} from "../services/scoreAlertService";
import {
  compareDeals,
  getDealsByScoreRange,
  sortDealsByScore,
  getPerformanceInsights,
  type DealScoreComparison,
  type ComparativeAnalysis,
} from "../services/comparativeDealAnalysis";

describe("Score Alert Service", () => {
  describe("checkScoreAlerts", () => {
    it("should detect low credit score alert", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 45, riskScore: 50, anomalies: 0 },
        { creditScoreLowThreshold: 50 }
      );

      expect(alerts).toHaveLength(1);
      expect(alerts[0].alertType).toBe("credit_score_low");
      expect(alerts[0].severity).toBe("warning");
    });

    it("should detect critical credit score alert", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 35, riskScore: 50, anomalies: 0 },
        { creditScoreLowThreshold: 50 }
      );

      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe("critical");
    });

    it("should detect high risk score alert", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 75, riskScore: 75, anomalies: 0 },
        { riskScoreHighThreshold: 70 }
      );

      expect(alerts).toHaveLength(1);
      expect(alerts[0].alertType).toBe("risk_score_high");
    });

    it("should detect anomaly alert", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 75, riskScore: 50, anomalies: 5 },
        { anomalyThreshold: 2 }
      );

      expect(alerts).toHaveLength(1);
      expect(alerts[0].alertType).toBe("anomaly_detected");
    });

    it("should detect multiple alerts", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 40, riskScore: 80, anomalies: 5 },
        {
          creditScoreLowThreshold: 50,
          riskScoreHighThreshold: 70,
          anomalyThreshold: 2,
        }
      );

      expect(alerts).toHaveLength(3);
    });

    it("should return empty array when alerts disabled", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 40, riskScore: 80, anomalies: 5 },
        { enableAlerts: false }
      );

      expect(alerts).toHaveLength(0);
    });

    it("should return empty array when scores pass thresholds", async () => {
      const alerts = await checkScoreAlerts(
        1,
        1,
        { creditScore: 75, riskScore: 50, anomalies: 1 },
        {
          creditScoreLowThreshold: 50,
          riskScoreHighThreshold: 70,
          anomalyThreshold: 2,
        }
      );

      expect(alerts).toHaveLength(0);
    });
  });

  describe("getAlertStatistics", () => {
    it("should return alert statistics", async () => {
      const stats = await getAlertStatistics(1, 30);

      expect(stats).toHaveProperty("totalAlerts");
      expect(stats).toHaveProperty("criticalAlerts");
      expect(stats).toHaveProperty("warningAlerts");
      expect(stats).toHaveProperty("infoAlerts");
      expect(stats).toHaveProperty("affectedDeals");
    });

    it("should have non-negative counts", async () => {
      const stats = await getAlertStatistics(1, 30);

      expect(stats.totalAlerts).toBeGreaterThanOrEqual(0);
      expect(stats.criticalAlerts).toBeGreaterThanOrEqual(0);
      expect(stats.warningAlerts).toBeGreaterThanOrEqual(0);
    });
  });

  describe("suppressAlerts", () => {
    it("should suppress alerts for a deal", async () => {
      const result = await suppressAlerts(1, 60, "Maintenance");
      expect(result).toBe(true);
    });

    it("should use default duration", async () => {
      const result = await suppressAlerts(1);
      expect(result).toBe(true);
    });
  });

  describe("areAlertsSuppressed", () => {
    it("should check if alerts are suppressed", async () => {
      const suppressed = await areAlertsSuppressed(1);
      expect(typeof suppressed).toBe("boolean");
    });
  });
});

describe("Comparative Deal Analysis", () => {
  let mockDeals: DealScoreComparison[];

  beforeEach(() => {
    mockDeals = [
      {
        dealId: 1,
        loanNumber: "LN-2026-001",
        borrowerName: "John Doe",
        creditScore: 75,
        riskScore: 45,
        documentScore: 85,
        stage: "approved",
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      },
      {
        dealId: 2,
        loanNumber: "LN-2026-002",
        borrowerName: "Jane Smith",
        creditScore: 65,
        riskScore: 55,
        documentScore: 75,
        stage: "underwriting",
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      },
      {
        dealId: 3,
        loanNumber: "LN-2026-003",
        borrowerName: "Bob Johnson",
        creditScore: 85,
        riskScore: 35,
        documentScore: 95,
        stage: "funded",
        createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // 15 days ago
      },
    ];
  });

  describe("compareDeals", () => {
    it("should calculate averages correctly", () => {
      const analysis = compareDeals(mockDeals);

      expect(analysis.averageCredit).toBe(75); // (75 + 65 + 85) / 3
      expect(analysis.averageRisk).toBe(45); // (45 + 55 + 35) / 3
      expect(analysis.averageDocument).toBe(85); // (85 + 75 + 95) / 3
    });

    it("should calculate medians correctly", () => {
      const analysis = compareDeals(mockDeals);

      expect(analysis.medianCredit).toBe(75);
      expect(analysis.medianRisk).toBe(45);
      expect(analysis.medianDocument).toBe(85);
    });

    it("should identify best performer", () => {
      const analysis = compareDeals(mockDeals);

      expect(analysis.bestPerformer?.dealId).toBe(3); // Highest credit - risk
    });

    it("should identify worst performer", () => {
      const analysis = compareDeals(mockDeals);

      expect(analysis.worstPerformer?.dealId).toBe(2); // Lowest credit - risk
    });

    it("should calculate score distributions", () => {
      const analysis = compareDeals(mockDeals);

      expect(analysis.scoreDistribution.creditScoreRanges).toHaveProperty(
        "76-100"
      );
      expect(analysis.scoreDistribution.creditScoreRanges["76-100"]).toBeGreaterThan(
        0
      );
    });

    it("should determine trends", () => {
      const analysis = compareDeals(mockDeals);

      expect(["improving", "declining", "stable"]).toContain(
        analysis.trends.creditScoreTrend
      );
      expect(["improving", "declining", "stable"]).toContain(
        analysis.trends.riskScoreTrend
      );
    });

    it("should handle empty deals array", () => {
      const analysis = compareDeals([]);

      expect(analysis.deals).toHaveLength(0);
      expect(analysis.averageCredit).toBe(0);
      expect(analysis.bestPerformer).toBeNull();
    });
  });

  describe("getDealsByScoreRange", () => {
    it("should filter deals by credit score range", () => {
      const filtered = getDealsByScoreRange(mockDeals, "credit", 70, 80);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].dealId).toBe(1);
    });

    it("should filter deals by risk score range", () => {
      const filtered = getDealsByScoreRange(mockDeals, "risk", 30, 50);

      expect(filtered).toHaveLength(2);
    });

    it("should filter deals by document score range", () => {
      const filtered = getDealsByScoreRange(mockDeals, "document", 80, 100);

      expect(filtered).toHaveLength(2);
    });

    it("should return empty array when no matches", () => {
      const filtered = getDealsByScoreRange(mockDeals, "credit", 0, 10);

      expect(filtered).toHaveLength(0);
    });
  });

  describe("sortDealsByScore", () => {
    it("should sort by credit score descending", () => {
      const sorted = sortDealsByScore(mockDeals, "credit", "desc");

      expect(sorted[0].creditScore).toBe(85);
      expect(sorted[2].creditScore).toBe(65);
    });

    it("should sort by credit score ascending", () => {
      const sorted = sortDealsByScore(mockDeals, "credit", "asc");

      expect(sorted[0].creditScore).toBe(65);
      expect(sorted[2].creditScore).toBe(85);
    });

    it("should sort by risk score", () => {
      const sorted = sortDealsByScore(mockDeals, "risk", "asc");

      expect(sorted[0].riskScore).toBe(35);
      expect(sorted[2].riskScore).toBe(55);
    });

    it("should not mutate original array", () => {
      const original = [...mockDeals];
      sortDealsByScore(mockDeals, "credit", "desc");

      expect(mockDeals).toEqual(original);
    });
  });

  describe("getPerformanceInsights", () => {
    it("should generate insights from analysis", () => {
      const analysis = compareDeals(mockDeals);
      const insights = getPerformanceInsights(analysis);

      expect(Array.isArray(insights)).toBe(true);
      expect(insights.length).toBeGreaterThan(0);
    });

    it("should include credit quality insight", () => {
      const analysis = compareDeals(mockDeals);
      const insights = getPerformanceInsights(analysis);

      const hasCreditInsight = insights.some((i) =>
        i.toLowerCase().includes("credit")
      );
      expect(hasCreditInsight).toBe(true);
    });

    it("should include risk insight", () => {
      const analysis = compareDeals(mockDeals);
      const insights = getPerformanceInsights(analysis);

      const hasRiskInsight = insights.some((i) =>
        i.toLowerCase().includes("risk")
      );
      expect(hasRiskInsight).toBe(true);
    });

    it("should include trend insights", () => {
      const analysis = compareDeals(mockDeals);
      const insights = getPerformanceInsights(analysis);

      const hasTrendInsight = insights.some((i) =>
        i.toLowerCase().includes("trend")
      );
      expect(hasTrendInsight).toBe(true);
    });
  });
});
