import { cache } from "./cacheLayer";
import { logger } from "../../../_core/logger";

/**
 * Cache management and monitoring utilities
 */

export interface CacheMetrics {
  totalKeys: number;
  memoryUsage: string;
  hitRate: number;
  missRate: number;
  avgResponseTime: number;
  lastUpdated: Date;
}

/**
 * Cache statistics tracker
 */
class CacheStatsTracker {
  private hits = 0;
  private misses = 0;
  private responseTimes: number[] = [];
  private maxSamples = 1000;

  recordHit(responseTime: number): void {
    this.hits++;
    this.recordResponseTime(responseTime);
  }

  recordMiss(responseTime: number): void {
    this.misses++;
    this.recordResponseTime(responseTime);
  }

  private recordResponseTime(time: number): void {
    this.responseTimes.push(time);
    if (this.responseTimes.length > this.maxSamples) {
      this.responseTimes.shift();
    }
  }

  getMetrics(): {
    hits: number;
    misses: number;
    total: number;
    hitRate: number;
    missRate: number;
    avgResponseTime: number;
  } {
    const total = this.hits + this.misses;
    const hitRate = total > 0 ? (this.hits / total) * 100 : 0;
    const missRate = total > 0 ? (this.misses / total) * 100 : 0;
    const avgResponseTime =
      this.responseTimes.length > 0
        ? this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length
        : 0;

    return {
      hits,
      misses,
      total,
      hitRate,
      missRate,
      avgResponseTime,
    };
  }

  reset(): void {
    this.hits = 0;
    this.misses = 0;
    this.responseTimes = [];
  }
}

const statsTracker = new CacheStatsTracker();

/**
 * Get current cache metrics
 */
export async function getCacheMetrics(): Promise<CacheMetrics | null> {
  try {
    const redisStats = await cache.getStats();
    const stats = statsTracker.getMetrics();

    if (!redisStats) {
      return null;
    }

    return {
      totalKeys: redisStats.dbSize,
      memoryUsage: redisStats.memoryUsage,
      hitRate: stats.hitRate,
      missRate: stats.missRate,
      avgResponseTime: stats.avgResponseTime,
      lastUpdated: new Date(),
    };
  } catch (error) {
    logger.error("[CacheManagement] Error getting cache metrics:", error);
    return null;
  }
}

/**
 * Get cache hit rate
 */
export function getCacheHitRate(): number {
  const metrics = statsTracker.getMetrics();
  return metrics.hitRate;
}

/**
 * Get cache statistics
 */
export function getCacheStats() {
  return statsTracker.getMetrics();
}

/**
 * Reset cache statistics
 */
export function resetCacheStats(): void {
  statsTracker.reset();
  logger.info("[CacheManagement] Cache statistics reset");
}

/**
 * Record cache hit
 */
export function recordCacheHit(responseTime: number = 0): void {
  statsTracker.recordHit(responseTime);
}

/**
 * Record cache miss
 */
export function recordCacheMiss(responseTime: number = 0): void {
  statsTracker.recordMiss(responseTime);
}

/**
 * Get cache health status
 */
export async function getCacheHealthStatus(): Promise<{
  status: "healthy" | "degraded" | "unavailable";
  message: string;
  metrics: CacheMetrics | null;
}> {
  try {
    const metrics = await getCacheMetrics();

    if (!metrics) {
      return {
        status: "unavailable",
        message: "Redis cache is not available",
        metrics: null,
      };
    }

    // Check health thresholds
    if (metrics.hitRate < 50) {
      return {
        status: "degraded",
        message: `Cache hit rate is low (${metrics.hitRate.toFixed(1)}%). Consider warming up cache.`,
        metrics,
      };
    }

    if (metrics.avgResponseTime > 100) {
      return {
        status: "degraded",
        message: `Average response time is high (${metrics.avgResponseTime.toFixed(0)}ms). Redis may be under load.`,
        metrics,
      };
    }

    return {
      status: "healthy",
      message: "Cache is operating normally",
      metrics,
    };
  } catch (error) {
    logger.error("[CacheManagement] Error checking cache health:", error);
    return {
      status: "unavailable",
      message: `Error checking cache health: ${error instanceof Error ? error.message : "Unknown error"}`,
      metrics: null,
    };
  }
}

/**
 * Clear cache and reset statistics
 */
export async function clearCacheAndStats(): Promise<void> {
  try {
    await cache.deletePattern("*");
    resetCacheStats();
    logger.info("[CacheManagement] Cache cleared and statistics reset");
  } catch (error) {
    logger.error("[CacheManagement] Error clearing cache:", error);
  }
}

/**
 * Generate cache report
 */
export async function generateCacheReport(): Promise<string> {
  const metrics = await getCacheMetrics();
  const health = await getCacheHealthStatus();

  if (!metrics) {
    return "Cache is not available";
  }

  return `
Cache Performance Report
========================
Status: ${health.status}
Message: ${health.message}

Metrics:
--------
Total Keys: ${metrics.totalKeys}
Memory Usage: ${metrics.memoryUsage}
Hit Rate: ${metrics.hitRate.toFixed(2)}%
Miss Rate: ${metrics.missRate.toFixed(2)}%
Avg Response Time: ${metrics.avgResponseTime.toFixed(2)}ms
Last Updated: ${metrics.lastUpdated.toISOString()}
`;
}

/**
 * Monitor cache performance and log warnings
 */
export async function monitorCachePerformance(): Promise<void> {
  const health = await getCacheHealthStatus();

  if (health.status === "unavailable") {
    logger.warn("[CacheMonitor] Cache is unavailable");
    return;
  }

  if (health.status === "degraded") {
    logger.warn(`[CacheMonitor] Cache performance degraded: ${health.message}`);
    return;
  }

  logger.debug("[CacheMonitor] Cache performance is healthy");
}

/**
 * Schedule periodic cache monitoring
 */
export function startCacheMonitoring(intervalMs: number = 60000): NodeJS.Timer {
  logger.info(`[CacheMonitor] Starting cache monitoring with ${intervalMs}ms interval`);

  return setInterval(async () => {
    await monitorCachePerformance();
  }, intervalMs);
}

/**
 * Stop cache monitoring
 */
export function stopCacheMonitoring(timer: NodeJS.Timer): void {
  clearInterval(timer);
  logger.info("[CacheMonitor] Cache monitoring stopped");
}
