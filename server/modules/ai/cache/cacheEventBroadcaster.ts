import {
  broadcastWebSocketMessage,
  WebSocketEventType,
  WebSocketMessage,
} from "../../../_core/websocket";
import { logger } from "../../../_core/logger";

/**
 * Cache event broadcaster - sends cache invalidation events via WebSocket
 */

/**
 * Broadcast model configuration invalidation
 */
export function broadcastModelConfigInvalidated(
  tenantId: number,
  modelId?: number,
  modelType?: string
): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
    tenantId,
    data: {
      modelId,
      modelType,
      invalidatedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.debug(
    `[CacheEventBroadcaster] Broadcast MODEL_CONFIG_INVALIDATED for tenant ${tenantId}, model ${modelId}`
  );
}

/**
 * Broadcast model metrics invalidation
 */
export function broadcastModelMetricsInvalidated(
  tenantId: number,
  modelId: number
): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.MODEL_METRICS_INVALIDATED,
    tenantId,
    data: {
      modelId,
      invalidatedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.debug(
    `[CacheEventBroadcaster] Broadcast MODEL_METRICS_INVALIDATED for tenant ${tenantId}, model ${modelId}`
  );
}

/**
 * Broadcast model scores invalidation
 */
export function broadcastModelScoresInvalidated(
  tenantId: number,
  modelId: number,
  borrowerId?: number,
  dealId?: number
): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.MODEL_SCORES_INVALIDATED,
    tenantId,
    data: {
      modelId,
      borrowerId,
      dealId,
      invalidatedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.debug(
    `[CacheEventBroadcaster] Broadcast MODEL_SCORES_INVALIDATED for tenant ${tenantId}, model ${modelId}`
  );
}

/**
 * Broadcast comparison invalidation
 */
export function broadcastComparisonInvalidated(
  tenantId: number,
  comparisonName?: string
): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.COMPARISON_INVALIDATED,
    tenantId,
    data: {
      comparisonName,
      invalidatedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.debug(
    `[CacheEventBroadcaster] Broadcast COMPARISON_INVALIDATED for tenant ${tenantId}`
  );
}

/**
 * Broadcast score statistics invalidation
 */
export function broadcastScoreStatsInvalidated(
  tenantId: number,
  modelId: number
): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.SCORE_STATS_INVALIDATED,
    tenantId,
    data: {
      modelId,
      invalidatedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.debug(
    `[CacheEventBroadcaster] Broadcast SCORE_STATS_INVALIDATED for tenant ${tenantId}, model ${modelId}`
  );
}

/**
 * Broadcast tenant cache cleared
 */
export function broadcastTenantCacheCleared(tenantId: number): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.TENANT_CACHE_CLEARED,
    tenantId,
    data: {
      clearedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.info(`[CacheEventBroadcaster] Broadcast TENANT_CACHE_CLEARED for tenant ${tenantId}`);
}

/**
 * Broadcast multiple model invalidations
 */
export function broadcastMultipleModelsInvalidated(
  tenantId: number,
  modelIds: number[]
): void {
  const message: WebSocketMessage = {
    type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
    tenantId,
    data: {
      modelIds,
      count: modelIds.length,
      invalidatedAt: new Date().toISOString(),
    },
    timestamp: Date.now(),
  };

  broadcastWebSocketMessage(message);
  logger.debug(
    `[CacheEventBroadcaster] Broadcast multiple models invalidated for tenant ${tenantId} (${modelIds.length} models)`
  );
}
