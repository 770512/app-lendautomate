import { recordWebSocketEvent, recordResponseTime } from "./analyticsCollector";
import { logger } from "../../_core/logger";

/**
 * WebSocket analytics integration
 * Tracks WebSocket events and response times for analytics
 */

/**
 * Track WebSocket connection event
 */
export function trackWebSocketConnect(clientId: string, tenantId: number): void {
  recordWebSocketEvent("connection:established");
  logger.debug(`[Analytics] WebSocket connected: ${clientId} (tenant: ${tenantId})`);
}

/**
 * Track WebSocket disconnection event
 */
export function trackWebSocketDisconnect(clientId: string, reason: string): void {
  recordWebSocketEvent("connection:closed");
  logger.debug(`[Analytics] WebSocket disconnected: ${clientId} (reason: ${reason})`);
}

/**
 * Track WebSocket subscription event
 */
export function trackWebSocketSubscribe(
  clientId: string,
  eventTypes: string[]
): void {
  eventTypes.forEach((type) => {
    recordWebSocketEvent(`subscription:${type}`);
  });
  logger.debug(
    `[Analytics] WebSocket subscribed: ${clientId} to ${eventTypes.length} event types`
  );
}

/**
 * Track WebSocket unsubscription event
 */
export function trackWebSocketUnsubscribe(
  clientId: string,
  eventTypes: string[]
): void {
  eventTypes.forEach((type) => {
    recordWebSocketEvent(`unsubscription:${type}`);
  });
  logger.debug(
    `[Analytics] WebSocket unsubscribed: ${clientId} from ${eventTypes.length} event types`
  );
}

/**
 * Track WebSocket message broadcast
 */
export function trackWebSocketBroadcast(
  eventType: string,
  recipientCount: number,
  messageSize: number
): void {
  recordWebSocketEvent(`broadcast:${eventType}`, messageSize);
  logger.debug(
    `[Analytics] WebSocket broadcast: ${eventType} to ${recipientCount} clients (${messageSize} bytes)`
  );
}

/**
 * Track cache invalidation event broadcast
 */
export function trackCacheInvalidationBroadcast(
  invalidationType: string,
  affectedCount: number
): void {
  recordWebSocketEvent(`invalidation:${invalidationType}`);
  logger.debug(
    `[Analytics] Cache invalidation broadcast: ${invalidationType} affecting ${affectedCount} items`
  );
}

/**
 * Track model config invalidation
 */
export function trackModelConfigInvalidation(modelId: number): void {
  recordWebSocketEvent("model:config:invalidated");
  logger.debug(`[Analytics] Model config invalidation: model ${modelId}`);
}

/**
 * Track model metrics invalidation
 */
export function trackModelMetricsInvalidation(modelId: number): void {
  recordWebSocketEvent("model:metrics:invalidated");
  logger.debug(`[Analytics] Model metrics invalidation: model ${modelId}`);
}

/**
 * Track model scores invalidation
 */
export function trackModelScoresInvalidation(modelId: number, count: number): void {
  recordWebSocketEvent("model:scores:invalidated");
  logger.debug(`[Analytics] Model scores invalidation: model ${modelId}, ${count} scores`);
}

/**
 * Track comparison invalidation
 */
export function trackComparisonInvalidation(comparisonId: number): void {
  recordWebSocketEvent("comparison:invalidated");
  logger.debug(`[Analytics] Comparison invalidation: comparison ${comparisonId}`);
}

/**
 * Track score stats invalidation
 */
export function trackScoreStatsInvalidation(modelId: number): void {
  recordWebSocketEvent("stats:invalidated");
  logger.debug(`[Analytics] Score stats invalidation: model ${modelId}`);
}

/**
 * Track tenant cache clearing
 */
export function trackTenantCacheCleared(tenantId: number): void {
  recordWebSocketEvent("tenant:cache:cleared");
  logger.debug(`[Analytics] Tenant cache cleared: tenant ${tenantId}`);
}

/**
 * Track API request with response time
 */
export function trackApiRequest(
  endpoint: string,
  method: string,
  responseTimeMs: number,
  statusCode: number
): void {
  recordResponseTime(responseTimeMs);
  logger.debug(
    `[Analytics] API request: ${method} ${endpoint} - ${statusCode} (${responseTimeMs}ms)`
  );
}

/**
 * Track database query with response time
 */
export function trackDatabaseQuery(
  query: string,
  responseTimeMs: number,
  rowsAffected: number
): void {
  recordResponseTime(responseTimeMs);
  logger.debug(
    `[Analytics] Database query: ${query.substring(0, 50)}... (${responseTimeMs}ms, ${rowsAffected} rows)`
  );
}

/**
 * Track cache operation with response time
 */
export function trackCacheOperation(
  operation: "get" | "set" | "delete" | "clear",
  key: string,
  responseTimeMs: number,
  hit: boolean
): void {
  recordResponseTime(responseTimeMs);
  logger.debug(
    `[Analytics] Cache ${operation}: ${key} (${responseTimeMs}ms, ${hit ? "hit" : "miss"})`
  );
}

/**
 * Track tRPC procedure execution
 */
export function trackTrpcProcedure(
  procedureName: string,
  responseTimeMs: number,
  success: boolean
): void {
  recordResponseTime(responseTimeMs);
  logger.debug(
    `[Analytics] tRPC procedure: ${procedureName} (${responseTimeMs}ms, ${success ? "success" : "error"})`
  );
}

/**
 * Track batch operation
 */
export function trackBatchOperation(
  operationType: string,
  itemCount: number,
  responseTimeMs: number
): void {
  recordResponseTime(responseTimeMs);
  logger.debug(
    `[Analytics] Batch operation: ${operationType} (${itemCount} items, ${responseTimeMs}ms)`
  );
}
