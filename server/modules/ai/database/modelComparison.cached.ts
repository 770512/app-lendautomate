import { cache, CACHE_CONFIG, CACHE_KEYS } from "../cache/cacheLayer";
import * as dbHelpers from "./modelComparison.db";
import { logger } from "../../../_core/logger";

/**
 * Cached version of model comparison database helpers
 * Wraps database calls with Redis caching layer
 */

/**
 * Get all models for a tenant (with caching)
 */
export async function listModels(
  tenantId: number,
  filters?: {
    modelType?: string;
    status?: string;
    isProduction?: boolean;
  }
) {
  // Generate cache key based on filters
  const filterKey = filters
    ? `${filters.modelType || ""}:${filters.status || ""}:${filters.isProduction || ""}`
    : "all";
  const cacheKey = `${CACHE_KEYS.MODEL_CONFIG_ALL(tenantId)}:${filterKey}`;

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for listModels: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for listModels: ${cacheKey}`);
  const result = await dbHelpers.listModels(tenantId, filters);

  // Store in cache
  await cache.set(cacheKey, result, CACHE_CONFIG.MODEL_CONFIG);

  return result;
}

/**
 * Get a specific model (with caching)
 */
export async function getModel(modelId: number, tenantId: number) {
  const cacheKey = CACHE_KEYS.MODEL_CONFIG_BY_ID(modelId);

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getModel: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getModel: ${cacheKey}`);
  const result = await dbHelpers.getModel(modelId, tenantId);

  // Store in cache
  if (result) {
    await cache.set(cacheKey, result, CACHE_CONFIG.MODEL_CONFIG);
  }

  return result;
}

/**
 * Get latest metrics for a model (with caching)
 */
export async function getLatestModelMetrics(modelId: number, tenantId: number) {
  const cacheKey = CACHE_KEYS.MODEL_METRICS_LATEST(modelId);

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getLatestModelMetrics: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getLatestModelMetrics: ${cacheKey}`);
  const result = await dbHelpers.getLatestModelMetrics(modelId, tenantId);

  // Store in cache
  if (result) {
    await cache.set(cacheKey, result, CACHE_CONFIG.MODEL_METRICS);
  }

  return result;
}

/**
 * Get metrics history for a model (with caching)
 */
export async function getModelMetricsHistory(
  modelId: number,
  tenantId: number,
  options?: {
    limit?: number;
    offset?: number;
  }
) {
  const offset = options?.offset || 0;
  const limit = options?.limit || 12;
  const cacheKey = `${CACHE_KEYS.MODEL_METRICS_HISTORY(modelId)}:${limit}:${offset}`;

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getModelMetricsHistory: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getModelMetricsHistory: ${cacheKey}`);
  const result = await dbHelpers.getModelMetricsHistory(modelId, tenantId, options);

  // Store in cache
  await cache.set(cacheKey, result, CACHE_CONFIG.MODEL_METRICS);

  return result;
}

/**
 * Get model scores (with caching)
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
  const offset = options?.offset || 0;
  const limit = options?.limit || 50;
  const filterKey = `${options?.borrowerId || ""}:${options?.dealId || ""}:${options?.riskRating || ""}`;
  const cacheKey = `${CACHE_KEYS.MODEL_SCORES_BY_MODEL(tenantId, modelId)}:${limit}:${offset}:${filterKey}`;

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getModelScores: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getModelScores: ${cacheKey}`);
  const result = await dbHelpers.getModelScores(tenantId, modelId, options);

  // Store in cache
  await cache.set(cacheKey, result, CACHE_CONFIG.MODEL_SCORES);

  return result;
}

/**
 * Get comparison history (with caching)
 */
export async function getComparisonHistory(
  tenantId: number,
  options?: {
    limit?: number;
    offset?: number;
  }
) {
  const offset = options?.offset || 0;
  const limit = options?.limit || 20;
  const cacheKey = `${CACHE_KEYS.COMPARISON_HISTORY(tenantId)}:${limit}:${offset}`;

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getComparisonHistory: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getComparisonHistory: ${cacheKey}`);
  const result = await dbHelpers.getComparisonHistory(tenantId, options);

  // Store in cache
  await cache.set(cacheKey, result, CACHE_CONFIG.COMPARISON_HISTORY);

  return result;
}

/**
 * Get score statistics (with caching)
 */
export async function getModelScoreStats(
  modelId: number,
  tenantId: number,
  options?: {
    periodStart?: Date;
    periodEnd?: Date;
  }
) {
  const periodKey = options
    ? `${options.periodStart?.getTime() || ""}:${options.periodEnd?.getTime() || ""}`
    : "all";
  const cacheKey = `${CACHE_KEYS.SCORE_STATS(modelId)}:${periodKey}`;

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getModelScoreStats: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getModelScoreStats: ${cacheKey}`);
  const result = await dbHelpers.getModelScoreStats(modelId, tenantId, options);

  // Store in cache
  if (result) {
    await cache.set(cacheKey, result, CACHE_CONFIG.SCORE_STATS);
  }

  return result;
}

/**
 * Get a specific comparison (with caching)
 */
export async function getComparison(comparisonId: number, tenantId: number) {
  const cacheKey = CACHE_KEYS.COMPARISON_BY_ID(comparisonId);

  // Try to get from cache
  const cached = await cache.get(cacheKey);
  if (cached) {
    logger.debug(`[ModelCache] Cache hit for getComparison: ${cacheKey}`);
    return cached;
  }

  // Fetch from database
  logger.debug(`[ModelCache] Cache miss for getComparison: ${cacheKey}`);
  const result = await dbHelpers.getComparison(comparisonId, tenantId);

  // Store in cache
  if (result) {
    await cache.set(cacheKey, result, CACHE_CONFIG.COMPARISON_HISTORY);
  }

  return result;
}

/**
 * Clear all cache for a tenant
 */
export async function clearTenantCache(tenantId: number): Promise<number> {
  logger.info(`[ModelCache] Clearing cache for tenant ${tenantId}`);
  return cache.invalidateTenant(tenantId);
}

/**
 * Get cache statistics
 */
export async function getCacheStats() {
  return cache.getStats();
}

/**
 * Warm up cache with model metrics
 */
export async function warmUpModelMetricsCache(
  tenantId: number,
  modelIds: number[]
): Promise<void> {
  logger.info(`[ModelCache] Warming up metrics cache for ${modelIds.length} models`);

  await cache.warmUp(tenantId, modelIds, async (modelId) => {
    return dbHelpers.getLatestModelMetrics(modelId, tenantId);
  });
}

// Re-export mutation functions (no caching needed, but include for consistency)
export const registerModel = dbHelpers.registerModel;
export const updateModelStatus = dbHelpers.updateModelStatus;
export const recordModelScore = dbHelpers.recordModelScore;
export const recordModelMetrics = dbHelpers.recordModelMetrics;
export const createComparison = dbHelpers.createComparison;
