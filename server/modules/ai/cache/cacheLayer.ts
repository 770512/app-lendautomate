import { getRedisClient, isRedisAvailable } from "../../../_core/redis";
import { logger } from "../../../_core/logger";

/**
 * Cache configuration with TTL (time-to-live) in seconds
 */
export const CACHE_CONFIG = {
  // Model configurations - cache for 1 hour (rarely change)
  MODEL_CONFIG: 3600,
  // Model metrics - cache for 15 minutes (updated periodically)
  MODEL_METRICS: 900,
  // Model scores - cache for 5 minutes (frequently updated)
  MODEL_SCORES: 300,
  // Comparison history - cache for 30 minutes
  COMPARISON_HISTORY: 1800,
  // Score statistics - cache for 10 minutes
  SCORE_STATS: 600,
} as const;

/**
 * Cache key patterns for invalidation
 */
export const CACHE_KEYS = {
  // Model configurations
  MODEL_CONFIG_ALL: (tenantId: number) => `model:config:all:${tenantId}`,
  MODEL_CONFIG_BY_ID: (modelId: number) => `model:config:${modelId}`,
  MODEL_CONFIG_BY_TYPE: (tenantId: number, modelType: string) =>
    `model:config:type:${tenantId}:${modelType}`,
  MODEL_CONFIG_PRODUCTION: (tenantId: number, modelType: string) =>
    `model:config:prod:${tenantId}:${modelType}`,

  // Model metrics
  MODEL_METRICS_LATEST: (modelId: number) => `model:metrics:latest:${modelId}`,
  MODEL_METRICS_HISTORY: (modelId: number) => `model:metrics:history:${modelId}`,

  // Model scores
  MODEL_SCORES_BY_MODEL: (tenantId: number, modelId: number) =>
    `model:scores:${tenantId}:${modelId}`,
  MODEL_SCORES_BY_BORROWER: (tenantId: number, borrowerId: number) =>
    `model:scores:borrower:${tenantId}:${borrowerId}`,
  MODEL_SCORES_BY_DEAL: (tenantId: number, dealId: number) =>
    `model:scores:deal:${tenantId}:${dealId}`,

  // Comparison
  COMPARISON_HISTORY: (tenantId: number) => `model:comparison:history:${tenantId}`,
  COMPARISON_BY_ID: (comparisonId: number) => `model:comparison:${comparisonId}`,

  // Statistics
  SCORE_STATS: (modelId: number) => `model:stats:${modelId}`,

  // Tenant-wide cache invalidation
  TENANT_PREFIX: (tenantId: number) => `tenant:${tenantId}:*`,
} as const;

/**
 * CacheLayer - Manages Redis caching with automatic invalidation
 */
export class CacheLayer {
  private redisAvailable = false;

  constructor() {
    this.checkRedisAvailability();
  }

  /**
   * Check if Redis is available on initialization
   */
  private async checkRedisAvailability(): Promise<void> {
    try {
      this.redisAvailable = await isRedisAvailable();
      if (this.redisAvailable) {
        logger.info("[Cache] Redis is available for caching");
      } else {
        logger.warn("[Cache] Redis is not available, caching disabled");
      }
    } catch (error) {
      logger.warn("[Cache] Redis availability check failed:", error);
      this.redisAvailable = false;
    }
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.redisAvailable) return null;

    try {
      const client = getRedisClient();
      const value = await client.get(key);

      if (value) {
        logger.debug(`[Cache] HIT: ${key}`);
        return JSON.parse(value) as T;
      }

      logger.debug(`[Cache] MISS: ${key}`);
      return null;
    } catch (error) {
      logger.warn(`[Cache] Error getting key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set value in cache with TTL
   */
  async set<T>(key: string, value: T, ttl: number): Promise<boolean> {
    if (!this.redisAvailable) return false;

    try {
      const client = getRedisClient();
      const serialized = JSON.stringify(value);
      await client.setex(key, ttl, serialized);
      logger.debug(`[Cache] SET: ${key} (TTL: ${ttl}s)`);
      return true;
    } catch (error) {
      logger.warn(`[Cache] Error setting key ${key}:`, error);
      return false;
    }
  }

  /**
   * Delete key from cache
   */
  async delete(key: string): Promise<boolean> {
    if (!this.redisAvailable) return false;

    try {
      const client = getRedisClient();
      const result = await client.del(key);
      logger.debug(`[Cache] DELETE: ${key}`);
      return result > 0;
    } catch (error) {
      logger.warn(`[Cache] Error deleting key ${key}:`, error);
      return false;
    }
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async deletePattern(pattern: string): Promise<number> {
    if (!this.redisAvailable) return 0;

    try {
      const client = getRedisClient();
      const keys = await client.keys(pattern);

      if (keys.length === 0) {
        return 0;
      }

      const result = await client.del(...keys);
      logger.debug(`[Cache] DELETE PATTERN: ${pattern} (${result} keys deleted)`);
      return result;
    } catch (error) {
      logger.warn(`[Cache] Error deleting pattern ${pattern}:`, error);
      return 0;
    }
  }

  /**
   * Invalidate all cache for a tenant
   */
  async invalidateTenant(tenantId: number): Promise<number> {
    const pattern = CACHE_KEYS.TENANT_PREFIX(tenantId);
    return this.deletePattern(pattern);
  }

  /**
   * Invalidate model configuration cache
   */
  async invalidateModelConfig(modelId?: number, tenantId?: number): Promise<void> {
    if (modelId) {
      await this.delete(CACHE_KEYS.MODEL_CONFIG_BY_ID(modelId));
    }

    if (tenantId) {
      await this.deletePattern(`model:config:*:${tenantId}*`);
    }
  }

  /**
   * Invalidate model metrics cache
   */
  async invalidateModelMetrics(modelId: number): Promise<void> {
    await this.delete(CACHE_KEYS.MODEL_METRICS_LATEST(modelId));
    await this.delete(CACHE_KEYS.MODEL_METRICS_HISTORY(modelId));
  }

  /**
   * Invalidate model scores cache
   */
  async invalidateModelScores(
    tenantId: number,
    modelId?: number,
    borrowerId?: number,
    dealId?: number
  ): Promise<void> {
    if (modelId) {
      await this.delete(CACHE_KEYS.MODEL_SCORES_BY_MODEL(tenantId, modelId));
    }

    if (borrowerId) {
      await this.delete(CACHE_KEYS.MODEL_SCORES_BY_BORROWER(tenantId, borrowerId));
    }

    if (dealId) {
      await this.delete(CACHE_KEYS.MODEL_SCORES_BY_DEAL(tenantId, dealId));
    }
  }

  /**
   * Invalidate comparison cache
   */
  async invalidateComparison(tenantId: number): Promise<void> {
    await this.delete(CACHE_KEYS.COMPARISON_HISTORY(tenantId));
  }

  /**
   * Invalidate score statistics cache
   */
  async invalidateScoreStats(modelId: number): Promise<void> {
    await this.delete(CACHE_KEYS.SCORE_STATS(modelId));
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    connected: boolean;
    dbSize: number;
    memoryUsage: string;
  } | null> {
    if (!this.redisAvailable) return null;

    try {
      const client = getRedisClient();
      const dbSize = await client.dbsize();
      const info = await client.info("memory");

      // Parse memory usage from info
      const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/);
      const memoryUsage = memoryMatch ? memoryMatch[1] : "unknown";

      return {
        connected: true,
        dbSize,
        memoryUsage,
      };
    } catch (error) {
      logger.warn("[Cache] Error getting stats:", error);
      return null;
    }
  }

  /**
   * Warm up cache with frequently accessed data
   */
  async warmUp(
    tenantId: number,
    modelIds: number[],
    loader: (modelId: number) => Promise<any>
  ): Promise<void> {
    if (!this.redisAvailable) return;

    logger.info(`[Cache] Warming up cache for tenant ${tenantId}`);

    for (const modelId of modelIds) {
      try {
        const data = await loader(modelId);
        if (data) {
          await this.set(
            CACHE_KEYS.MODEL_METRICS_LATEST(modelId),
            data,
            CACHE_CONFIG.MODEL_METRICS
          );
        }
      } catch (error) {
        logger.warn(`[Cache] Error warming up model ${modelId}:`, error);
      }
    }

    logger.info("[Cache] Cache warm-up complete");
  }
}

/**
 * Global cache instance
 */
export const cache = new CacheLayer();
