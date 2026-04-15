import {
  registerModel,
  listModels,
  getModel,
  updateModelStatus,
  recordModelScore,
  getModelScores,
  recordModelMetrics,
  getLatestModelMetrics,
  getModelMetricsHistory,
  createComparison,
  getComparisonHistory,
  getModelScoreStats,
} from "../database/modelComparison.cached";
import {
  invalidateOnModelChange,
  invalidateOnScoreRecorded,
  invalidateOnMetricsRecorded,
  invalidateOnComparisonCreated,
  invalidateOnModelStatusChange,
} from "../cache/cacheInvalidation";

/**
 * ModelComparisonEngine with caching support
 * Extends the base engine with automatic cache invalidation on mutations
 */
export class CachedModelComparisonEngine {
  private tenantId: number;
  private userId: number;

  constructor(tenantId: number, userId: number) {
    this.tenantId = tenantId;
    this.userId = userId;
  }

  /**
   * Register a new model version
   */
  async registerModel(data: {
    name: string;
    modelType: "credit_scoring" | "document_analysis" | "risk_assessment" | "fraud_detection";
    version: string;
    description?: string;
    parameters?: Record<string, unknown>;
  }) {
    const result = await registerModel(this.tenantId, {
      ...data,
      createdBy: this.userId,
    });

    // Invalidate cache
    await invalidateOnModelChange(this.tenantId, undefined, data.modelType);

    return result;
  }

  /**
   * Get all models for this tenant (cached)
   */
  async listModels(filters?: {
    modelType?: string;
    status?: string;
    isProduction?: boolean;
  }) {
    return listModels(this.tenantId, filters);
  }

  /**
   * Get a specific model (cached)
   */
  async getModel(modelId: number) {
    return getModel(modelId, this.tenantId);
  }

  /**
   * Set a model as production
   */
  async setAsProduction(modelId: number) {
    // First, get the model to check its type
    const model = await this.getModel(modelId);
    if (!model) {
      throw new Error("Model not found");
    }

    // Get all models of the same type that are currently production
    const allModels = await this.listModels({ modelType: model.modelType });

    // Deactivate other production models of the same type
    for (const otherModel of allModels) {
      if (otherModel.id !== modelId && otherModel.isProduction) {
        await updateModelStatus(otherModel.id, this.tenantId, "active", false);
        await invalidateOnModelStatusChange(this.tenantId, otherModel.id, model.modelType);
      }
    }

    // Set this model as production
    const result = await updateModelStatus(modelId, this.tenantId, "active", true);

    // Invalidate cache
    await invalidateOnModelStatusChange(this.tenantId, modelId, model.modelType);

    return result;
  }

  /**
   * Record a model score
   */
  async recordScore(data: {
    modelId: number;
    borrowerId?: number;
    dealId?: number;
    score: number;
    confidence: number;
    riskRating: "low" | "medium" | "high" | "critical";
    recommendedAction: "approve" | "approve_with_conditions" | "decline" | "review";
    factors?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    executionTimeMs?: number;
  }) {
    const result = await recordModelScore(this.tenantId, data);

    // Invalidate cache
    await invalidateOnScoreRecorded(
      this.tenantId,
      data.modelId,
      data.borrowerId,
      data.dealId
    );

    return result;
  }

  /**
   * Get scores for a model with pagination (cached)
   */
  async getScores(
    modelId: number,
    options?: {
      limit?: number;
      offset?: number;
      borrowerId?: number;
      dealId?: number;
      riskRating?: string;
    }
  ) {
    return getModelScores(this.tenantId, modelId, options);
  }

  /**
   * Record model metrics for a period
   */
  async recordMetrics(
    modelId: number,
    data: {
      periodStart: Date;
      periodEnd: Date;
      totalScores: number;
      accuracy?: number;
      precision?: number;
      recall?: number;
      f1Score?: number;
      avgExecutionTimeMs?: number;
      minExecutionTimeMs?: number;
      maxExecutionTimeMs?: number;
      approvalRate?: number;
      declineRate?: number;
      avgConfidence?: number;
      truePositives?: number;
      trueNegatives?: number;
      falsePositives?: number;
      falseNegatives?: number;
      confusionMatrix?: Record<string, unknown>;
      notes?: string;
    }
  ) {
    const result = await recordModelMetrics(this.tenantId, modelId, data);

    // Invalidate cache
    await invalidateOnMetricsRecorded(modelId);

    return result;
  }

  /**
   * Get latest metrics for a model (cached)
   */
  async getLatestMetrics(modelId: number) {
    return getLatestModelMetrics(modelId, this.tenantId);
  }

  /**
   * Get metrics history for a model (cached)
   */
  async getMetricsHistory(
    modelId: number,
    options?: {
      limit?: number;
      offset?: number;
    }
  ) {
    return getModelMetricsHistory(modelId, this.tenantId, options);
  }

  /**
   * Compare multiple models side-by-side
   */
  async compareModels(
    modelIds: number[],
    options?: {
      comparisonName?: string;
      periodStart?: Date;
      periodEnd?: Date;
    }
  ) {
    if (modelIds.length < 2) {
      throw new Error("At least 2 models required for comparison");
    }

    // Get all models
    const models = await Promise.all(
      modelIds.map((id) => this.getModel(id))
    );

    const validModels = models.filter((m: any) => m !== null);
    if (validModels.length !== modelIds.length) {
      throw new Error("One or more models not found");
    }

    // Get latest metrics for each model
    const metricsData = await Promise.all(
      modelIds.map((id) => this.getLatestMetrics(id))
    );

    // Build comparison results
    const comparisonResults = {
      models: validModels.map((m: any) => ({
        id: m.id,
        name: m.name,
        version: m.version,
        modelType: m.modelType,
      })),
      metrics: metricsData.map((m: any, idx: any) => ({
        modelId: modelIds[idx],
        modelName: validModels[idx].name,
        ...m,
      })),
      comparisonDate: new Date(),
    };

    // Determine winner (highest F1 score)
    let winnerModelId: number | undefined;
    let highestF1 = -1;

    metricsData.forEach((m: any, idx: any) => {
      if (m && m.f1Score && m.f1Score > highestF1) {
        highestF1 = m.f1Score;
        winnerModelId = modelIds[idx];
      }
    });

    // Generate recommendations
    const recommendations = this.generateRecommendations(
      validModels,
      metricsData,
      winnerModelId
    );

    // Create comparison record
    const comparisonName =
      options?.comparisonName ||
      `${validModels.map((m: any) => m.name).join(" vs ")} - ${new Date().toLocaleDateString()}`;

    await createComparison(this.tenantId, {
      comparisonName,
      modelIds,
      comparisonType: "metrics",
      periodStart: options?.periodStart || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: options?.periodEnd || new Date(),
      sampleSize: metricsData[0]?.totalScores || 0,
      winnerModelId,
      results: comparisonResults,
      recommendations,
      createdBy: this.userId,
    });

    // Invalidate cache
    await invalidateOnComparisonCreated(this.tenantId);

    return {
      comparisonName,
      results: comparisonResults,
      recommendations,
      winnerModelId,
    };
  }

  /**
   * Get comparison history (cached)
   */
  async getComparisonHistory(options?: {
    limit?: number;
    offset?: number;
  }) {
    return getComparisonHistory(this.tenantId, options);
  }

  /**
   * Get score statistics for a model (cached)
   */
  async getScoreStats(
    modelId: number,
    options?: {
      periodStart?: Date;
      periodEnd?: Date;
    }
  ) {
    return getModelScoreStats(modelId, this.tenantId, options);
  }

  /**
   * Generate recommendations based on comparison
   */
  private generateRecommendations(
    models: any[],
    metricsData: any[],
    winnerModelId?: number
  ): string {
    const recommendations: string[] = [];

    if (winnerModelId) {
      const winner = models.find((m) => m.id === winnerModelId);
      recommendations.push(
        `✓ ${winner.name} (v${winner.version}) shows the best overall performance with highest F1 score.`
      );
    }

    // Check accuracy
    const accuracies = metricsData.map((m) => m?.accuracy || 0);
    const maxAccuracy = Math.max(...accuracies);
    const minAccuracy = Math.min(...accuracies);
    if (maxAccuracy - minAccuracy > 5) {
      recommendations.push(
        `⚠ Accuracy variance is ${(maxAccuracy - minAccuracy).toFixed(1)}%. Consider standardizing data preprocessing.`
      );
    }

    // Check execution time
    const avgTimes = metricsData.map((m) => m?.avgExecutionTimeMs || 0);
    const maxTime = Math.max(...avgTimes);
    if (maxTime > 5000) {
      recommendations.push(
        `⚠ Some models exceed 5 seconds execution time. Consider optimization or caching strategies.`
      );
    }

    // Check confidence
    const avgConfidences = metricsData.map((m) => m?.avgConfidence || 0);
    const minConfidence = Math.min(...avgConfidences);
    if (minConfidence < 70) {
      recommendations.push(
        `⚠ Low confidence scores detected (${minConfidence.toFixed(1)}%). Review model calibration.`
      );
    }

    // Check approval rates
    const approvalRates = metricsData.map((m) => m?.approvalRate || 0);
    const maxApprovalRate = Math.max(...approvalRates);
    const minApprovalRate = Math.min(...approvalRates);
    if (maxApprovalRate - minApprovalRate > 20) {
      recommendations.push(
        `⚠ Approval rate variance is ${(maxApprovalRate - minApprovalRate).toFixed(1)}%. Models may have different risk thresholds.`
      );
    }

    if (recommendations.length === 0) {
      recommendations.push(
        "✓ Models are performing consistently. No immediate optimization needed."
      );
    }

    return recommendations.join("\n");
  }
}
