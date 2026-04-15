import { db, requireDb } from "../../../db";
import {
  modelConfigurations,
  modelScores,
  modelMetrics,
  modelComparisons,
  deals,
  users,
} from "../../../../drizzle/schema";
import { eq, and, gte, lte, inArray, desc, asc, sql } from "drizzle-orm";

/**
 * Register a new AI model configuration
 */
export async function registerModel(
  tenantId: number,
  data: {
    name: string;
    modelType: "credit_scoring" | "document_analysis" | "risk_assessment" | "fraud_detection";
    version: string;
    description?: string;
    status?: "active" | "inactive" | "archived" | "testing";
    isProduction?: boolean;
    llmModel?: string;
    parameters?: Record<string, unknown>;
    createdBy: number;
  }
) {
  const db = await requireDb();
  const result = await db.insert(modelConfigurations).values({
    tenantId,
    name: data.name,
    modelType: data.modelType,
    version: data.version,
    description: data.description,
    status: data.status || "testing",
    isProduction: data.isProduction || false,
    llmModel: data.llmModel || "claude-3-5-sonnet",
    parameters: data.parameters ? JSON.stringify(data.parameters) : null,
    createdBy: data.createdBy,
  });

  return result;
}

/**
 * Get all models for a tenant
 */
export async function listModels(
  tenantId: number,
  filters?: {
    modelType?: string;
    status?: string;
    isProduction?: boolean;
  }
) {
  const db = await requireDb();
  let query = db
    .select({
      id: modelConfigurations.id,
      name: modelConfigurations.name,
      modelType: modelConfigurations.modelType,
      version: modelConfigurations.version,
      description: modelConfigurations.description,
      status: modelConfigurations.status,
      isProduction: modelConfigurations.isProduction,
      llmModel: modelConfigurations.llmModel,
      parameters: modelConfigurations.parameters,
      createdBy: modelConfigurations.createdBy,
      createdAt: modelConfigurations.createdAt,
      updatedAt: modelConfigurations.updatedAt,
      createdByName: users.name,
    })
    .from(modelConfigurations)
    .leftJoin(users, eq(modelConfigurations.createdBy, users.id))
    .where(eq(modelConfigurations.tenantId, tenantId));

  if (filters?.modelType) {
    query = query.where(eq(modelConfigurations.modelType, filters.modelType));
  }

  if (filters?.status) {
    query = query.where(eq(modelConfigurations.status, filters.status));
  }

  if (filters?.isProduction !== undefined) {
    query = query.where(eq(modelConfigurations.isProduction, filters.isProduction));
  }

  return query.orderBy(desc(modelConfigurations.createdAt));
}

/**
 * Get a specific model configuration
 */
export async function getModel(modelId: number, tenantId: number) {
  const result = await db
    .select({
      id: modelConfigurations.id,
      name: modelConfigurations.name,
      modelType: modelConfigurations.modelType,
      version: modelConfigurations.version,
      description: modelConfigurations.description,
      status: modelConfigurations.status,
      isProduction: modelConfigurations.isProduction,
      llmModel: modelConfigurations.llmModel,
      parameters: modelConfigurations.parameters,
      createdBy: modelConfigurations.createdBy,
      createdAt: modelConfigurations.createdAt,
      updatedAt: modelConfigurations.updatedAt,
      createdByName: users.name,
    })
    .from(modelConfigurations)
    .leftJoin(users, eq(modelConfigurations.createdBy, users.id))
    .where(
      and(
        eq(modelConfigurations.id, modelId),
        eq(modelConfigurations.tenantId, tenantId)
      )
    );

  return result[0] || null;
}

/**
 * Update model configuration status
 */
export async function updateModelStatus(
  modelId: number,
  tenantId: number,
  status: "active" | "inactive" | "archived" | "testing",
  isProduction?: boolean
) {
  const updates: Record<string, unknown> = { status };
  if (isProduction !== undefined) {
    updates.isProduction = isProduction;
  }

  return db
    .update(modelConfigurations)
    .set(updates)
    .where(
      and(
        eq(modelConfigurations.id, modelId),
        eq(modelConfigurations.tenantId, tenantId)
      )
    );
}

/**
 * Record a model score
 */
export async function recordModelScore(
  tenantId: number,
  data: {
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
  }
) {
  const db = await requireDb();
  return db.insert(modelScores).values({
    tenantId,
    modelId: data.modelId,
    borrowerId: data.borrowerId,
    dealId: data.dealId,
    score: data.score,
    confidence: data.confidence,
    riskRating: data.riskRating,
    recommendedAction: data.recommendedAction,
    factors: data.factors ? JSON.stringify(data.factors) : null,
    metadata: data.metadata ? JSON.stringify(data.metadata) : null,
    executionTimeMs: data.executionTimeMs,
  });
}

/**
 * Get model scores with pagination
 */
export async function getModelScores(
  tenantId: number,
  modelId: number,
  options?: {
    limit?: number;
    offset?: number;
    borrowerId?: number;
    dealId?: number;
    riskRating?: string;
  }
) {
  const limit = options?.limit || 50;
  const offset = options?.offset || 0;

  let query = db
    .select({
      id: modelScores.id,
      modelId: modelScores.modelId,
      borrowerId: modelScores.borrowerId,
      dealId: modelScores.dealId,
      score: modelScores.score,
      confidence: modelScores.confidence,
      riskRating: modelScores.riskRating,
      recommendedAction: modelScores.recommendedAction,
      factors: modelScores.factors,
      metadata: modelScores.metadata,
      executionTimeMs: modelScores.executionTimeMs,
      scoredAt: modelScores.scoredAt,
      createdAt: modelScores.createdAt,
      borrowerName: users.name,
      dealNumber: deals.loanNumber,
    })
    .from(modelScores)
    .leftJoin(users, eq(modelScores.borrowerId, users.id))
    .leftJoin(deals, eq(modelScores.dealId, deals.id))
    .where(
      and(
        eq(modelScores.tenantId, tenantId),
        eq(modelScores.modelId, modelId)
      )
    );

  if (options?.borrowerId) {
    query = query.where(eq(modelScores.borrowerId, options.borrowerId));
  }

  if (options?.dealId) {
    query = query.where(eq(modelScores.dealId, options.dealId));
  }

  if (options?.riskRating) {
    query = query.where(eq(modelScores.riskRating, options.riskRating));
  }

  return query
    .orderBy(desc(modelScores.scoredAt))
    .limit(limit)
    .offset(offset);
}

/**
 * Calculate and store model metrics for a period
 */
export async function recordModelMetrics(
  tenantId: number,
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
  const db = await requireDb();
  return db.insert(modelMetrics).values({
    tenantId,
    modelId,
    periodStart: data.periodStart,
    periodEnd: data.periodEnd,
    totalScores: data.totalScores,
    accuracy: data.accuracy,
    precision: data.precision,
    recall: data.recall,
    f1Score: data.f1Score,
    avgExecutionTimeMs: data.avgExecutionTimeMs,
    minExecutionTimeMs: data.minExecutionTimeMs,
    maxExecutionTimeMs: data.maxExecutionTimeMs,
    approvalRate: data.approvalRate,
    declineRate: data.declineRate,
    avgConfidence: data.avgConfidence,
    truePositives: data.truePositives || 0,
    trueNegatives: data.trueNegatives || 0,
    falsePositives: data.falsePositives || 0,
    falseNegatives: data.falseNegatives || 0,
    confusionMatrix: data.confusionMatrix ? JSON.stringify(data.confusionMatrix) : null,
    notes: data.notes,
  });
}

/**
 * Get latest metrics for a model
 */
export async function getLatestModelMetrics(modelId: number, tenantId: number) {
  const result = await db
    .select()
    .from(modelMetrics)
    .where(
      and(
        eq(modelMetrics.modelId, modelId),
        eq(modelMetrics.tenantId, tenantId)
      )
    )
    .orderBy(desc(modelMetrics.periodEnd))
    .limit(1);

  return result[0] || null;
}

/**
 * Get metrics history for a model
 */
export async function getModelMetricsHistory(
  modelId: number,
  tenantId: number,
  options?: {
    limit?: number;
    offset?: number;
  }
) {
  const limit = options?.limit || 12;
  const offset = options?.offset || 0;

  return db
    .select()
    .from(modelMetrics)
    .where(
      and(
        eq(modelMetrics.modelId, modelId),
        eq(modelMetrics.tenantId, tenantId)
      )
    )
    .orderBy(desc(modelMetrics.periodEnd))
    .limit(limit)
    .offset(offset);
}

/**
 * Create a model comparison record
 */
export async function createComparison(
  tenantId: number,
  data: {
    comparisonName: string;
    modelIds: number[];
    comparisonType: "metrics" | "head_to_head" | "historical" | "custom";
    periodStart: Date;
    periodEnd: Date;
    sampleSize?: number;
    winnerModelId?: number;
    results?: Record<string, unknown>;
    recommendations?: string;
    createdBy: number;
  }
) {
  const db = await requireDb();
  return db.insert(modelComparisons).values({
    tenantId,
    comparisonName: data.comparisonName,
    modelIds: JSON.stringify(data.modelIds),
    comparisonType: data.comparisonType,
    periodStart: data.periodStart,
    periodEnd: data.periodEnd,
    sampleSize: data.sampleSize || 0,
    winnerModelId: data.winnerModelId,
    results: data.results ? JSON.stringify(data.results) : null,
    recommendations: data.recommendations,
    createdBy: data.createdBy,
  });
}

/**
 * Get comparison history
 */
export async function getComparisonHistory(
  tenantId: number,
  options?: {
    limit?: number;
    offset?: number;
  }
) {
  const limit = options?.limit || 20;
  const offset = options?.offset || 0;

  return db
    .select({
      id: modelComparisons.id,
      comparisonName: modelComparisons.comparisonName,
      modelIds: modelComparisons.modelIds,
      comparisonType: modelComparisons.comparisonType,
      periodStart: modelComparisons.periodStart,
      periodEnd: modelComparisons.periodEnd,
      sampleSize: modelComparisons.sampleSize,
      winnerModelId: modelComparisons.winnerModelId,
      results: modelComparisons.results,
      recommendations: modelComparisons.recommendations,
      createdBy: modelComparisons.createdBy,
      createdAt: modelComparisons.createdAt,
      createdByName: users.name,
      winnerModelName: modelConfigurations.name,
    })
    .from(modelComparisons)
    .leftJoin(users, eq(modelComparisons.createdBy, users.id))
    .leftJoin(
      modelConfigurations,
      eq(modelComparisons.winnerModelId, modelConfigurations.id)
    )
    .where(eq(modelComparisons.tenantId, tenantId))
    .orderBy(desc(modelComparisons.createdAt))
    .limit(limit)
    .offset(offset);
}

/**
 * Get a specific comparison
 */
export async function getComparison(comparisonId: number, tenantId: number) {
  const result = await db
    .select({
      id: modelComparisons.id,
      comparisonName: modelComparisons.comparisonName,
      modelIds: modelComparisons.modelIds,
      comparisonType: modelComparisons.comparisonType,
      periodStart: modelComparisons.periodStart,
      periodEnd: modelComparisons.periodEnd,
      sampleSize: modelComparisons.sampleSize,
      winnerModelId: modelComparisons.winnerModelId,
      results: modelComparisons.results,
      recommendations: modelComparisons.recommendations,
      createdBy: modelComparisons.createdBy,
      createdAt: modelComparisons.createdAt,
      createdByName: users.name,
      winnerModelName: modelConfigurations.name,
    })
    .from(modelComparisons)
    .leftJoin(users, eq(modelComparisons.createdBy, users.id))
    .leftJoin(
      modelConfigurations,
      eq(modelComparisons.winnerModelId, modelConfigurations.id)
    )
    .where(
      and(
        eq(modelComparisons.id, comparisonId),
        eq(modelComparisons.tenantId, tenantId)
      )
    );

  return result[0] || null;
}

/**
 * Get score statistics for a model
 */
export async function getModelScoreStats(
  modelId: number,
  tenantId: number,
  options?: {
    periodStart?: Date;
    periodEnd?: Date;
  }
) {
  const db = await requireDb();
  let query = db
    .select({
      totalScores: sql<number>`COUNT(*)`.as("totalScores"),
      avgScore: sql<number>`AVG(${modelScores.score})`.as("avgScore"),
      minScore: sql<number>`MIN(${modelScores.score})`.as("minScore"),
      maxScore: sql<number>`MAX(${modelScores.score})`.as("maxScore"),
      avgConfidence: sql<number>`AVG(${modelScores.confidence})`.as("avgConfidence"),
      lowRiskCount: sql<number>`SUM(CASE WHEN ${modelScores.riskRating} = 'low' THEN 1 ELSE 0 END)`.as("lowRiskCount"),
      mediumRiskCount: sql<number>`SUM(CASE WHEN ${modelScores.riskRating} = 'medium' THEN 1 ELSE 0 END)`.as("mediumRiskCount"),
      highRiskCount: sql<number>`SUM(CASE WHEN ${modelScores.riskRating} = 'high' THEN 1 ELSE 0 END)`.as("highRiskCount"),
      criticalRiskCount: sql<number>`SUM(CASE WHEN ${modelScores.riskRating} = 'critical' THEN 1 ELSE 0 END)`.as("criticalRiskCount"),
      approveCount: sql<number>`SUM(CASE WHEN ${modelScores.recommendedAction} = 'approve' THEN 1 ELSE 0 END)`.as("approveCount"),
      declineCount: sql<number>`SUM(CASE WHEN ${modelScores.recommendedAction} = 'decline' THEN 1 ELSE 0 END)`.as("declineCount"),
    })
    .from(modelScores)
    .where(
      and(
        eq(modelScores.modelId, modelId),
        eq(modelScores.tenantId, tenantId)
      )
    );

  if (options?.periodStart && options?.periodEnd) {
    query = query.where(
      and(
        gte(modelScores.scoredAt, options.periodStart),
        lte(modelScores.scoredAt, options.periodEnd)
      )
    );
  }

  const result = await query;
  return result[0] || null;
}
