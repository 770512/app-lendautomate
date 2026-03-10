import { cache } from "./cacheLayer";
import {
  broadcastModelConfigInvalidated,
  broadcastModelMetricsInvalidated,
  broadcastModelScoresInvalidated,
  broadcastComparisonInvalidated,
  broadcastScoreStatsInvalidated,
  broadcastTenantCacheCleared,
  broadcastMultipleModelsInvalidated,
} from "./cacheEventBroadcaster";
import { logger } from "../../../_core/logger";

/**
 * Cache invalidation service with WebSocket broadcasting
 * Extends the base cache invalidation with real-time event broadcasting
 */

/**
 * Invalidate cache when a model is registered or updated
 */
export async function invalidateOnModelChange(
  tenantId: number,
  modelId?: number,
  modelType?: string
): Promise<void> {
  logger.info(
    `[CacheInvalidation] Invalidating model cache for tenant ${tenantId}, model ${modelId}`
  );

  // Invalidate all model configs for this tenant
  await cache.invalidateModelConfig(modelId, tenantId);

  // If model type is provided, invalidate production model cache
  if (modelType) {
    await cache.delete(`model:config:prod:${tenantId}:${modelType}`);
  }

  // Broadcast event
  broadcastModelConfigInvalidated(tenantId, modelId, modelType);
}

/**
 * Invalidate cache when a model score is recorded
 */
export async function invalidateOnScoreRecorded(
  tenantId: number,
  modelId: number,
  borrowerId?: number,
  dealId?: number
): Promise<void> {
  logger.info(
    `[CacheInvalidation] Invalidating score cache for model ${modelId}, borrower ${borrowerId}, deal ${dealId}`
  );

  // Invalidate model scores cache
  await cache.invalidateModelScores(tenantId, modelId, borrowerId, dealId);

  // Invalidate score statistics for this model
  await cache.invalidateScoreStats(modelId);

  // Broadcast events
  broadcastModelScoresInvalidated(tenantId, modelId, borrowerId, dealId);
  broadcastScoreStatsInvalidated(tenantId, modelId);
}

/**
 * Invalidate cache when model metrics are recorded
 */
export async function invalidateOnMetricsRecorded(
  tenantId: number,
  modelId: number
): Promise<void> {
  logger.info(`[CacheInvalidation] Invalidating metrics cache for model ${modelId}`);

  // Invalidate latest metrics
  await cache.invalidateModelMetrics(modelId);

  // Broadcast event
  broadcastModelMetricsInvalidated(tenantId, modelId);
}

/**
 * Invalidate cache when a comparison is created
 */
export async function invalidateOnComparisonCreated(
  tenantId: number,
  comparisonName?: string
): Promise<void> {
  logger.info(
    `[CacheInvalidation] Invalidating comparison cache for tenant ${tenantId}`
  );

  // Invalidate comparison history
  await cache.invalidateComparison(tenantId);

  // Broadcast event
  broadcastComparisonInvalidated(tenantId, comparisonName);
}

/**
 * Invalidate cache when model status changes
 */
export async function invalidateOnModelStatusChange(
  tenantId: number,
  modelId: number,
  modelType?: string
): Promise<void> {
  logger.info(
    `[CacheInvalidation] Invalidating model status cache for model ${modelId}`
  );

  // Invalidate model config
  await cache.invalidateModelConfig(modelId, tenantId);

  // If model type is provided, invalidate production model cache
  if (modelType) {
    await cache.delete(`model:config:prod:${tenantId}:${modelType}`);
  }

  // Broadcast event
  broadcastModelConfigInvalidated(tenantId, modelId, modelType);
}

/**
 * Clear all cache for a tenant (used for major updates)
 */
export async function invalidateAllForTenant(tenantId: number): Promise<void> {
  logger.warn(
    `[CacheInvalidation] Clearing all cache for tenant ${tenantId}`
  );

  const deletedCount = await cache.invalidateTenant(tenantId);
  logger.info(
    `[CacheInvalidation] Cleared ${deletedCount} cache entries for tenant ${tenantId}`
  );

  // Broadcast event
  broadcastTenantCacheCleared(tenantId);
}

/**
 * Batch invalidation for multiple models
 */
export async function invalidateMultipleModels(
  tenantId: number,
  modelIds: number[]
): Promise<void> {
  logger.info(
    `[CacheInvalidation] Invalidating cache for ${modelIds.length} models`
  );

  for (const modelId of modelIds) {
    await cache.invalidateModelConfig(modelId, tenantId);
    await cache.invalidateModelMetrics(modelId);
    await cache.invalidateScoreStats(modelId);
  }

  // Broadcast event
  broadcastMultipleModelsInvalidated(tenantId, modelIds);
}

/**
 * Invalidate cache on tenant deletion
 */
export async function invalidateOnTenantDeletion(tenantId: number): Promise<void> {
  logger.warn(`[CacheInvalidation] Clearing all cache for deleted tenant ${tenantId}`);

  await invalidateAllForTenant(tenantId);
}
