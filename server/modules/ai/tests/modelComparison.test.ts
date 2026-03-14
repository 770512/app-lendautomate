import { describe, it, expect, beforeEach, vi } from "vitest";
import { ModelComparisonEngine } from "../core/modelComparisonEngine";
import * as db from "../database/modelComparison.db";

// Mock the database module
vi.mock("../database/modelComparison.db");

describe("ModelComparisonEngine", () => {
  let engine: ModelComparisonEngine;
  const tenantId = 1;
  const userId = 1;

  beforeEach(() => {
    engine = new ModelComparisonEngine(tenantId, userId);
    vi.clearAllMocks();
  });

  describe("registerModel", () => {
    it("should register a new model successfully", async () => {
      const mockResult = { insertId: 1 };
      vi.mocked(db.registerModel).mockResolvedValue(mockResult as any);

      const result = await engine.registerModel({
        name: "Credit Scoring v1.0",
        modelType: "credit_scoring",
        version: "1.0.0",
        description: "Initial credit scoring model",
      });

      expect(result).toEqual(mockResult);
      expect(db.registerModel).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          name: "Credit Scoring v1.0",
          modelType: "credit_scoring",
          version: "1.0.0",
          createdBy: userId,
        })
      );
    });

    it("should include parameters when provided", async () => {
      const mockResult = { insertId: 1 };
      vi.mocked(db.registerModel).mockResolvedValue(mockResult as any);

      const parameters = { threshold: 0.7, weights: { credit: 0.4 } };
      await engine.registerModel({
        name: "Credit Scoring v1.0",
        modelType: "credit_scoring",
        version: "1.0.0",
        parameters,
      });

      expect(db.registerModel).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          parameters,
        })
      );
    });
  });

  describe("listModels", () => {
    it("should list all models for tenant", async () => {
      const mockModels = [
        {
          id: 1,
          name: "Credit Scoring v1.0",
          modelType: "credit_scoring",
          version: "1.0.0",
          status: "active",
          isProduction: true,
        },
        {
          id: 2,
          name: "Risk Assessment v1.0",
          modelType: "risk_assessment",
          version: "1.0.0",
          status: "testing",
          isProduction: false,
        },
      ];

      vi.mocked(db.listModels).mockResolvedValue(mockModels as any);

      const result = await engine.listModels();

      expect(result).toEqual(mockModels);
      expect(db.listModels).toHaveBeenCalledWith(tenantId, undefined);
    });

    it("should filter models by type", async () => {
      const mockModels = [
        {
          id: 1,
          name: "Credit Scoring v1.0",
          modelType: "credit_scoring",
          version: "1.0.0",
          status: "active",
          isProduction: true,
        },
      ];

      vi.mocked(db.listModels).mockResolvedValue(mockModels as any);

      const result = await engine.listModels({ modelType: "credit_scoring" });

      expect(result).toEqual(mockModels);
      expect(db.listModels).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          modelType: "credit_scoring",
        })
      );
    });

    it("should filter models by status", async () => {
      const mockModels = [
        {
          id: 1,
          name: "Credit Scoring v1.0",
          modelType: "credit_scoring",
          version: "1.0.0",
          status: "active",
          isProduction: true,
        },
      ];

      vi.mocked(db.listModels).mockResolvedValue(mockModels as any);

      const result = await engine.listModels({ status: "active" });

      expect(result).toEqual(mockModels);
      expect(db.listModels).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          status: "active",
        })
      );
    });

    it("should filter models by production status", async () => {
      const mockModels = [
        {
          id: 1,
          name: "Credit Scoring v1.0",
          modelType: "credit_scoring",
          version: "1.0.0",
          status: "active",
          isProduction: true,
        },
      ];

      vi.mocked(db.listModels).mockResolvedValue(mockModels as any);

      const result = await engine.listModels({ isProduction: true });

      expect(result).toEqual(mockModels);
      expect(db.listModels).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          isProduction: true,
        })
      );
    });
  });

  describe("getModel", () => {
    it("should get a specific model", async () => {
      const mockModel = {
        id: 1,
        name: "Credit Scoring v1.0",
        modelType: "credit_scoring",
        version: "1.0.0",
        status: "active",
        isProduction: true,
      };

      vi.mocked(db.getModel).mockResolvedValue(mockModel as any);

      const result = await engine.getModel(1);

      expect(result).toEqual(mockModel);
      expect(db.getModel).toHaveBeenCalledWith(1, tenantId);
    });

    it("should return null if model not found", async () => {
      vi.mocked(db.getModel).mockResolvedValue(null);

      const result = await engine.getModel(999);

      expect(result).toBeNull();
    });
  });

  describe("setAsProduction", () => {
    it("should set a model as production", async () => {
      const mockModel = {
        id: 2,
        name: "Credit Scoring v2.0",
        modelType: "credit_scoring",
        version: "2.0.0",
        status: "active",
        isProduction: false,
      };

      const otherModel = {
        id: 1,
        name: "Credit Scoring v1.0",
        modelType: "credit_scoring",
        version: "1.0.0",
        status: "active",
        isProduction: true,
      };

      vi.mocked(db.getModel).mockResolvedValue(mockModel as any);
      vi.mocked(db.listModels).mockResolvedValue([otherModel, mockModel] as any);
      vi.mocked(db.updateModelStatus).mockResolvedValue({} as any);

      await engine.setAsProduction(2);

      // Should deactivate the old production model
      expect(db.updateModelStatus).toHaveBeenCalledWith(1, tenantId, "active", false);

      // Should set the new model as production
      expect(db.updateModelStatus).toHaveBeenCalledWith(2, tenantId, "active", true);
    });

    it("should throw error if model not found", async () => {
      vi.mocked(db.getModel).mockResolvedValue(null);

      await expect(engine.setAsProduction(999)).rejects.toThrow("Model not found");
    });
  });

  describe("recordScore", () => {
    it("should record a model score", async () => {
      const mockResult = { insertId: 1 };
      vi.mocked(db.recordModelScore).mockResolvedValue(mockResult as any);

      const scoreData = {
        modelId: 1,
        borrowerId: 100,
        dealId: 50,
        score: 85.5,
        confidence: 92.3,
        riskRating: "low" as const,
        recommendedAction: "approve" as const,
        executionTimeMs: 1250,
      };

      const result = await engine.recordScore(scoreData);

      expect(result).toEqual(mockResult);
      expect(db.recordModelScore).toHaveBeenCalledWith(tenantId, scoreData);
    });

    it("should include factors and metadata when provided", async () => {
      const mockResult = { insertId: 1 };
      vi.mocked(db.recordModelScore).mockResolvedValue(mockResult as any);

      const scoreData = {
        modelId: 1,
        borrowerId: 100,
        score: 85.5,
        confidence: 92.3,
        riskRating: "low" as const,
        recommendedAction: "approve" as const,
        factors: { creditScore: 750, debtRatio: 0.35 },
        metadata: { version: "1.0.0", timestamp: "2024-01-01" },
      };

      await engine.recordScore(scoreData);

      expect(db.recordModelScore).toHaveBeenCalledWith(tenantId, scoreData);
    });
  });

  describe("compareModels", () => {
    it("should compare multiple models", async () => {
      const mockModels = [
        {
          id: 1,
          name: "Credit Scoring v1.0",
          modelType: "credit_scoring",
          version: "1.0.0",
        },
        {
          id: 2,
          name: "Credit Scoring v2.0",
          modelType: "credit_scoring",
          version: "2.0.0",
        },
      ];

      const mockMetrics = [
        {
          id: 1,
          f1Score: 0.85,
          accuracy: 0.88,
          precision: 0.87,
          recall: 0.83,
          avgExecutionTimeMs: 1200,
          totalScores: 100,
        },
        {
          id: 2,
          f1Score: 0.92,
          accuracy: 0.94,
          precision: 0.93,
          recall: 0.91,
          avgExecutionTimeMs: 1500,
          totalScores: 100,
        },
      ];

      vi.mocked(db.getModel)
        .mockResolvedValueOnce(mockModels[0] as any)
        .mockResolvedValueOnce(mockModels[1] as any);
      vi.mocked(db.listModels).mockResolvedValue(mockModels as any);
      vi.mocked(db.getLatestModelMetrics)
        .mockResolvedValueOnce(mockMetrics[0] as any)
        .mockResolvedValueOnce(mockMetrics[1] as any);
      vi.mocked(db.createComparison).mockResolvedValue({} as any);

      const result = await engine.compareModels([1, 2]);

      expect(result.winnerModelId).toBe(2); // Model 2 has higher F1 score
      expect(result.results.models).toHaveLength(2);
      expect(db.createComparison).toHaveBeenCalled();
    });

    it("should throw error if less than 2 models provided", async () => {
      await expect(engine.compareModels([1])).rejects.toThrow(
        "At least 2 models required for comparison"
      );
    });

    it("should throw error if any model not found", async () => {
      vi.mocked(db.getModel)
        .mockResolvedValueOnce({ id: 1 } as any)
        .mockResolvedValueOnce(null);

      await expect(engine.compareModels([1, 999])).rejects.toThrow(
        "One or more models not found"
      );
    });
  });

  describe("getScoreStats", () => {
    it("should get score statistics for a model", async () => {
      const mockStats = {
        totalScores: 100,
        avgScore: 82.5,
        minScore: 45,
        maxScore: 99,
        avgConfidence: 88.3,
        lowRiskCount: 60,
        mediumRiskCount: 30,
        highRiskCount: 8,
        criticalRiskCount: 2,
        approveCount: 75,
        declineCount: 25,
      };

      vi.mocked(db.getModelScoreStats).mockResolvedValue(mockStats as any);

      const result = await engine.getScoreStats(1);

      expect(result).toEqual(mockStats);
      expect(db.getModelScoreStats).toHaveBeenCalledWith(1, tenantId, undefined);
    });

    it("should get score statistics for a period", async () => {
      const mockStats = {
        totalScores: 50,
        avgScore: 85.2,
        minScore: 60,
        maxScore: 98,
        avgConfidence: 90.1,
        lowRiskCount: 35,
        mediumRiskCount: 12,
        highRiskCount: 2,
        criticalRiskCount: 1,
        approveCount: 42,
        declineCount: 8,
      };

      vi.mocked(db.getModelScoreStats).mockResolvedValue(mockStats as any);

      const periodStart = new Date("2024-01-01");
      const periodEnd = new Date("2024-01-31");

      const result = await engine.getScoreStats(1, { periodStart, periodEnd });

      expect(result).toEqual(mockStats);
      expect(db.getModelScoreStats).toHaveBeenCalledWith(
        1,
        tenantId,
        expect.objectContaining({
          periodStart,
          periodEnd,
        })
      );
    });
  });

  describe("getComparisonHistory", () => {
    it("should get comparison history", async () => {
      const mockHistory = [
        {
          id: 1,
          comparisonName: "v1.0 vs v2.0",
          modelIds: JSON.stringify([1, 2]),
          sampleSize: 100,
          winnerModelId: 2,
          createdAt: new Date(),
        },
      ];

      vi.mocked(db.getComparisonHistory).mockResolvedValue(mockHistory as any);

      const result = await engine.getComparisonHistory();

      expect(result).toEqual(mockHistory);
      expect(db.getComparisonHistory).toHaveBeenCalledWith(tenantId, undefined);
    });

    it("should get comparison history with pagination", async () => {
      const mockHistory = [];

      vi.mocked(db.getComparisonHistory).mockResolvedValue(mockHistory as any);

      const result = await engine.getComparisonHistory({ limit: 10, offset: 0 });

      expect(result).toEqual(mockHistory);
      expect(db.getComparisonHistory).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          limit: 10,
          offset: 0,
        })
      );
    });
  });

  describe("generateRecommendations", () => {
    it("should generate recommendations for model comparison", async () => {
      const mockModels = [
        {
          id: 1,
          name: "Credit Scoring v1.0",
          version: "1.0.0",
        },
        {
          id: 2,
          name: "Credit Scoring v2.0",
          version: "2.0.0",
        },
      ];

      const mockMetrics = [
        {
          f1Score: 0.85,
          accuracy: 0.88,
          avgExecutionTimeMs: 1200,
          avgConfidence: 85.0,
          approvalRate: 75,
        },
        {
          f1Score: 0.92,
          accuracy: 0.94,
          avgExecutionTimeMs: 1500,
          avgConfidence: 90.0,
          approvalRate: 78,
        },
      ];

      vi.mocked(db.getModel)
        .mockResolvedValueOnce(mockModels[0] as any)
        .mockResolvedValueOnce(mockModels[1] as any);
      vi.mocked(db.listModels).mockResolvedValue(mockModels as any);
      vi.mocked(db.getLatestModelMetrics)
        .mockResolvedValueOnce(mockMetrics[0] as any)
        .mockResolvedValueOnce(mockMetrics[1] as any);
      vi.mocked(db.createComparison).mockResolvedValue({} as any);

      const result = await engine.compareModels([1, 2]);

      expect(result.recommendations).toContain("v2.0");
      expect(result.recommendations).toContain("best overall performance");
    });
  });
});
