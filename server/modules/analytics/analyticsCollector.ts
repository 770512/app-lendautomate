import { logger } from "../../_core/logger";

/**
 * Analytics data point
 */
export interface AnalyticsDataPoint {
  timestamp: number;
  value: number;
  label?: string;
  metadata?: Record<string, any>;
}

/**
 * Cache analytics
 */
export interface CacheAnalytics {
  hitRate: number;
  missRate: number;
  totalRequests: number;
  hits: number;
  misses: number;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  memoryUsage: string;
  timestamp: number;
}

/**
 * WebSocket analytics
 */
export interface WebSocketAnalytics {
  totalConnections: number;
  activeConnections: number;
  totalEvents: number;
  eventsPerSecond: number;
  avgEventSize: number;
  eventsByType: Record<string, number>;
  timestamp: number;
}

/**
 * Response time analytics
 */
export interface ResponseTimeAnalytics {
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  p50ResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  slowRequests: number;
  totalRequests: number;
  timestamp: number;
}

/**
 * Analytics collector for tracking system performance
 */
class AnalyticsCollector {
  private cacheMetrics: AnalyticsDataPoint[] = [];
  private wsMetrics: AnalyticsDataPoint[] = [];
  private responseTimeMetrics: AnalyticsDataPoint[] = [];
  private wsEventCounts: Map<string, number> = new Map();
  private responseTimes: number[] = [];
  private maxDataPoints = 1440; // 24 hours at 1-minute intervals
  private slowRequestThreshold = 1000; // 1 second

  /**
   * Record cache metric
   */
  recordCacheMetric(
    hitRate: number,
    missRate: number,
    avgResponseTime: number,
    totalRequests: number
  ): void {
    const dataPoint: AnalyticsDataPoint = {
      timestamp: Date.now(),
      value: hitRate,
      metadata: {
        hitRate,
        missRate,
        avgResponseTime,
        totalRequests,
      },
    };

    this.cacheMetrics.push(dataPoint);
    this.trimMetrics(this.cacheMetrics);

    logger.debug(
      `[Analytics] Recorded cache metric: hitRate=${hitRate.toFixed(2)}%, avgTime=${avgResponseTime.toFixed(2)}ms`
    );
  }

  /**
   * Record WebSocket event
   */
  recordWebSocketEvent(eventType: string, eventSize: number = 0): void {
    const count = this.wsEventCounts.get(eventType) || 0;
    this.wsEventCounts.set(eventType, count + 1);

    logger.debug(`[Analytics] Recorded WebSocket event: ${eventType}`);
  }

  /**
   * Record response time
   */
  recordResponseTime(responseTimeMs: number): void {
    this.responseTimes.push(responseTimeMs);

    // Keep only last 10000 measurements for percentile calculation
    if (this.responseTimes.length > 10000) {
      this.responseTimes = this.responseTimes.slice(-10000);
    }
  }

  /**
   * Get cache analytics for time period
   */
  getCacheAnalytics(periodMinutes: number = 60): CacheAnalytics {
    const now = Date.now();
    const periodMs = periodMinutes * 60 * 1000;
    const recentMetrics = this.cacheMetrics.filter(
      (m) => now - m.timestamp <= periodMs
    );

    if (recentMetrics.length === 0) {
      return {
        hitRate: 0,
        missRate: 0,
        totalRequests: 0,
        hits: 0,
        misses: 0,
        avgResponseTime: 0,
        minResponseTime: 0,
        maxResponseTime: 0,
        memoryUsage: "0 MB",
        timestamp: now,
      };
    }

    const avgHitRate =
      recentMetrics.reduce((sum, m) => sum + (m.metadata?.hitRate || 0), 0) /
      recentMetrics.length;
    const avgMissRate =
      recentMetrics.reduce((sum, m) => sum + (m.metadata?.missRate || 0), 0) /
      recentMetrics.length;
    const avgResponseTime =
      recentMetrics.reduce(
        (sum, m) => sum + (m.metadata?.avgResponseTime || 0),
        0
      ) / recentMetrics.length;
    const totalRequests = recentMetrics.reduce(
      (sum, m) => sum + (m.metadata?.totalRequests || 0),
      0
    );
    const minResponseTime = Math.min(
      ...recentMetrics.map((m) => m.metadata?.avgResponseTime || 0)
    );
    const maxResponseTime = Math.max(
      ...recentMetrics.map((m) => m.metadata?.avgResponseTime || 0)
    );

    return {
      hitRate: avgHitRate,
      missRate: avgMissRate,
      totalRequests,
      hits: Math.round((totalRequests * avgHitRate) / 100),
      misses: Math.round((totalRequests * avgMissRate) / 100),
      avgResponseTime,
      minResponseTime,
      maxResponseTime,
      memoryUsage: "0 MB", // Would be populated from Redis stats
      timestamp: now,
    };
  }

  /**
   * Get WebSocket analytics
   */
  getWebSocketAnalytics(): WebSocketAnalytics {
    const totalEvents = Array.from(this.wsEventCounts.values()).reduce(
      (sum, count) => sum + count,
      0
    );

    return {
      totalConnections: 0, // Would be populated from WebSocket manager
      activeConnections: 0, // Would be populated from WebSocket manager
      totalEvents,
      eventsPerSecond: totalEvents > 0 ? totalEvents / 60 : 0, // Approximate
      avgEventSize: 0, // Would be calculated from event sizes
      eventsByType: Object.fromEntries(this.wsEventCounts),
      timestamp: Date.now(),
    };
  }

  /**
   * Get response time analytics
   */
  getResponseTimeAnalytics(): ResponseTimeAnalytics {
    if (this.responseTimes.length === 0) {
      return {
        avgResponseTime: 0,
        minResponseTime: 0,
        maxResponseTime: 0,
        p50ResponseTime: 0,
        p95ResponseTime: 0,
        p99ResponseTime: 0,
        slowRequests: 0,
        totalRequests: 0,
        timestamp: Date.now(),
      };
    }

    const sorted = [...this.responseTimes].sort((a, b) => a - b);
    const total = sorted.length;
    const avg = sorted.reduce((sum, time) => sum + time, 0) / total;
    const min = sorted[0];
    const max = sorted[total - 1];
    const p50 = sorted[Math.floor(total * 0.5)];
    const p95 = sorted[Math.floor(total * 0.95)];
    const p99 = sorted[Math.floor(total * 0.99)];
    const slowRequests = sorted.filter(
      (time) => time > this.slowRequestThreshold
    ).length;

    return {
      avgResponseTime: avg,
      minResponseTime: min,
      maxResponseTime: max,
      p50ResponseTime: p50,
      p95ResponseTime: p95,
      p99ResponseTime: p99,
      slowRequests,
      totalRequests: total,
      timestamp: Date.now(),
    };
  }

  /**
   * Get cache metrics history
   */
  getCacheMetricsHistory(periodMinutes: number = 60): AnalyticsDataPoint[] {
    const now = Date.now();
    const periodMs = periodMinutes * 60 * 1000;

    return this.cacheMetrics.filter((m) => now - m.timestamp <= periodMs);
  }

  /**
   * Get response time history
   */
  getResponseTimeHistory(periodMinutes: number = 60): AnalyticsDataPoint[] {
    const now = Date.now();
    const periodMs = periodMinutes * 60 * 1000;

    return this.responseTimeMetrics.filter((m) => now - m.timestamp <= periodMs);
  }

  /**
   * Get WebSocket event frequency
   */
  getWebSocketEventFrequency(): Record<string, number> {
    return Object.fromEntries(this.wsEventCounts);
  }

  /**
   * Reset analytics (for testing)
   */
  reset(): void {
    this.cacheMetrics = [];
    this.wsMetrics = [];
    this.responseTimeMetrics = [];
    this.wsEventCounts.clear();
    this.responseTimes = [];

    logger.info("[Analytics] Analytics data reset");
  }

  /**
   * Trim metrics to keep memory usage bounded
   */
  private trimMetrics(metrics: AnalyticsDataPoint[]): void {
    if (metrics.length > this.maxDataPoints) {
      metrics.splice(0, metrics.length - this.maxDataPoints);
    }
  }

  /**
   * Get analytics summary
   */
  getSummary(): {
    cacheAnalytics: CacheAnalytics;
    wsAnalytics: WebSocketAnalytics;
    responseTimeAnalytics: ResponseTimeAnalytics;
  } {
    return {
      cacheAnalytics: this.getCacheAnalytics(),
      wsAnalytics: this.getWebSocketAnalytics(),
      responseTimeAnalytics: this.getResponseTimeAnalytics(),
    };
  }
}

/**
 * Global analytics collector instance
 */
export const analyticsCollector = new AnalyticsCollector();

/**
 * Record cache metric
 */
export function recordCacheMetric(
  hitRate: number,
  missRate: number,
  avgResponseTime: number,
  totalRequests: number
): void {
  analyticsCollector.recordCacheMetric(hitRate, missRate, avgResponseTime, totalRequests);
}

/**
 * Record WebSocket event
 */
export function recordWebSocketEvent(eventType: string, eventSize?: number): void {
  analyticsCollector.recordWebSocketEvent(eventType, eventSize);
}

/**
 * Record response time
 */
export function recordResponseTime(responseTimeMs: number): void {
  analyticsCollector.recordResponseTime(responseTimeMs);
}
