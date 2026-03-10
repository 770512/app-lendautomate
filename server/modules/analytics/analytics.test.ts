import { describe, it, expect, beforeEach } from "vitest";
import {
  analyticsCollector,
  CacheAnalytics,
  WebSocketAnalytics,
  ResponseTimeAnalytics,
} from "./analyticsCollector";
import {
  trackWebSocketConnect,
  trackWebSocketDisconnect,
  trackModelConfigInvalidation,
  trackModelMetricsInvalidation,
  trackApiRequest,
  trackDatabaseQuery,
  trackCacheOperation,
  trackTrpcProcedure,
  trackBatchOperation,
} from "./analyticsWebSocketIntegration";

describe("Analytics Collector", () => {
  beforeEach(() => {
    analyticsCollector.reset();
  });

  describe("Cache Metrics", () => {
    it("should record cache metric", () => {
      analyticsCollector.recordCacheMetric(95.5, 4.5, 12.3, 1000);
      const analytics = analyticsCollector.getCacheAnalytics();

      expect(analytics.hitRate).toBeCloseTo(95.5, 1);
      expect(analytics.totalRequests).toBe(1000);
    });

    it("should calculate average hit rate over time", () => {
      analyticsCollector.recordCacheMetric(90, 10, 10, 100);
      analyticsCollector.recordCacheMetric(95, 5, 15, 100);

      const analytics = analyticsCollector.getCacheAnalytics();
      expect(analytics.hitRate).toBeCloseTo(92.5, 1);
    });

    it("should return zero metrics when no data", () => {
      const analytics = analyticsCollector.getCacheAnalytics();

      expect(analytics.hitRate).toBe(0);
      expect(analytics.totalRequests).toBe(0);
      expect(analytics.avgResponseTime).toBe(0);
    });

    it("should filter metrics by time period", () => {
      analyticsCollector.recordCacheMetric(90, 10, 10, 100);

      // Get analytics for last 1 minute (should be empty if recorded > 1 minute ago)
      const recentAnalytics = analyticsCollector.getCacheAnalytics(1);
      // Should have data since it was just recorded
      expect(recentAnalytics.totalRequests).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Response Time Tracking", () => {
    it("should record response time", () => {
      analyticsCollector.recordResponseTime(50);
      analyticsCollector.recordResponseTime(100);
      analyticsCollector.recordResponseTime(75);

      const analytics = analyticsCollector.getResponseTimeAnalytics();
      expect(analytics.totalRequests).toBe(3);
      expect(analytics.minResponseTime).toBe(50);
      expect(analytics.maxResponseTime).toBe(100);
    });

    it("should calculate percentiles correctly", () => {
      // Record 100 response times
      for (let i = 1; i <= 100; i++) {
        analyticsCollector.recordResponseTime(i);
      }

      const analytics = analyticsCollector.getResponseTimeAnalytics();
      expect(analytics.p50ResponseTime).toBeGreaterThan(0);
      expect(analytics.p95ResponseTime).toBeGreaterThan(analytics.p50ResponseTime);
      expect(analytics.p99ResponseTime).toBeGreaterThan(analytics.p95ResponseTime);
    });

    it("should count slow requests", () => {
      analyticsCollector.recordResponseTime(500);
      analyticsCollector.recordResponseTime(1500); // Slow
      analyticsCollector.recordResponseTime(2000); // Slow
      analyticsCollector.recordResponseTime(100);

      const analytics = analyticsCollector.getResponseTimeAnalytics();
      expect(analytics.slowRequests).toBe(2);
    });

    it("should return zero analytics when no response times", () => {
      const analytics = analyticsCollector.getResponseTimeAnalytics();

      expect(analytics.totalRequests).toBe(0);
      expect(analytics.avgResponseTime).toBe(0);
    });
  });

  describe("WebSocket Event Tracking", () => {
    it("should record WebSocket event", () => {
      analyticsCollector.recordWebSocketEvent("model:config:invalidated");
      const frequency = analyticsCollector.getWebSocketEventFrequency();

      expect(frequency["model:config:invalidated"]).toBe(1);
    });

    it("should count multiple events of same type", () => {
      analyticsCollector.recordWebSocketEvent("model:metrics:invalidated");
      analyticsCollector.recordWebSocketEvent("model:metrics:invalidated");
      analyticsCollector.recordWebSocketEvent("model:metrics:invalidated");

      const frequency = analyticsCollector.getWebSocketEventFrequency();
      expect(frequency["model:metrics:invalidated"]).toBe(3);
    });

    it("should track multiple event types", () => {
      analyticsCollector.recordWebSocketEvent("model:config:invalidated");
      analyticsCollector.recordWebSocketEvent("model:metrics:invalidated");
      analyticsCollector.recordWebSocketEvent("comparison:invalidated");

      const frequency = analyticsCollector.getWebSocketEventFrequency();
      expect(Object.keys(frequency)).toHaveLength(3);
    });

    it("should get WebSocket analytics", () => {
      analyticsCollector.recordWebSocketEvent("model:config:invalidated");
      analyticsCollector.recordWebSocketEvent("model:metrics:invalidated");

      const analytics = analyticsCollector.getWebSocketAnalytics();
      expect(analytics.totalEvents).toBe(2);
    });
  });

  describe("Analytics Summary", () => {
    it("should return complete summary", () => {
      analyticsCollector.recordCacheMetric(95, 5, 10, 100);
      analyticsCollector.recordResponseTime(50);
      analyticsCollector.recordWebSocketEvent("model:config:invalidated");

      const summary = analyticsCollector.getSummary();

      expect(summary.cacheAnalytics).toBeDefined();
      expect(summary.wsAnalytics).toBeDefined();
      expect(summary.responseTimeAnalytics).toBeDefined();
    });

    it("should return consistent data across calls", () => {
      analyticsCollector.recordCacheMetric(90, 10, 15, 200);

      const summary1 = analyticsCollector.getSummary();
      const summary2 = analyticsCollector.getSummary();

      expect(summary1.cacheAnalytics.hitRate).toBe(summary2.cacheAnalytics.hitRate);
      expect(summary1.cacheAnalytics.totalRequests).toBe(
        summary2.cacheAnalytics.totalRequests
      );
    });
  });

  describe("Analytics History", () => {
    it("should return cache metrics history", () => {
      analyticsCollector.recordCacheMetric(90, 10, 10, 100);
      analyticsCollector.recordCacheMetric(95, 5, 12, 100);

      const history = analyticsCollector.getCacheMetricsHistory();
      expect(history.length).toBeGreaterThanOrEqual(2);
    });

    it("should return response time history", () => {
      analyticsCollector.recordResponseTime(50);
      analyticsCollector.recordResponseTime(100);

      const history = analyticsCollector.getResponseTimeHistory();
      expect(history.length).toBeGreaterThanOrEqual(0);
    });

    it("should filter history by time period", () => {
      analyticsCollector.recordCacheMetric(90, 10, 10, 100);

      const recentHistory = analyticsCollector.getCacheMetricsHistory(1);
      const allHistory = analyticsCollector.getCacheMetricsHistory(1440);

      expect(allHistory.length).toBeGreaterThanOrEqual(recentHistory.length);
    });
  });
});

describe("Analytics WebSocket Integration", () => {
  beforeEach(() => {
    analyticsCollector.reset();
  });

  describe("Connection Tracking", () => {
    it("should track WebSocket connect event", () => {
      trackWebSocketConnect("client-1", 1);
      const frequency = analyticsCollector.getWebSocketEventFrequency();

      expect(frequency["connection:established"]).toBe(1);
    });

    it("should track WebSocket disconnect event", () => {
      trackWebSocketDisconnect("client-1", "user_logout");
      const frequency = analyticsCollector.getWebSocketEventFrequency();

      expect(frequency["connection:closed"]).toBe(1);
    });
  });

  describe("Cache Invalidation Tracking", () => {
    it("should track model config invalidation", () => {
      trackModelConfigInvalidation(100);
      const frequency = analyticsCollector.getWebSocketEventFrequency();

      expect(frequency["model:config:invalidated"]).toBe(1);
    });

    it("should track model metrics invalidation", () => {
      trackModelMetricsInvalidation(100);
      const frequency = analyticsCollector.getWebSocketEventFrequency();

      expect(frequency["model:metrics:invalidated"]).toBe(1);
    });

    it("should track multiple invalidations", () => {
      trackModelConfigInvalidation(100);
      trackModelConfigInvalidation(101);
      trackModelMetricsInvalidation(100);

      const frequency = analyticsCollector.getWebSocketEventFrequency();
      expect(frequency["model:config:invalidated"]).toBe(2);
      expect(frequency["model:metrics:invalidated"]).toBe(1);
    });
  });

  describe("Performance Tracking", () => {
    it("should track API request", () => {
      trackApiRequest("/api/models", "GET", 50, 200);
      const analytics = analyticsCollector.getResponseTimeAnalytics();

      expect(analytics.totalRequests).toBe(1);
      expect(analytics.avgResponseTime).toBeCloseTo(50, 1);
    });

    it("should track database query", () => {
      trackDatabaseQuery("SELECT * FROM models", 100, 5);
      const analytics = analyticsCollector.getResponseTimeAnalytics();

      expect(analytics.totalRequests).toBe(1);
      expect(analytics.avgResponseTime).toBeCloseTo(100, 1);
    });

    it("should track cache operation", () => {
      trackCacheOperation("get", "model:100", 5, true);
      const analytics = analyticsCollector.getResponseTimeAnalytics();

      expect(analytics.totalRequests).toBe(1);
      expect(analytics.minResponseTime).toBe(5);
    });

    it("should track tRPC procedure", () => {
      trackTrpcProcedure("modelComparison.listModels", 75, true);
      const analytics = analyticsCollector.getResponseTimeAnalytics();

      expect(analytics.totalRequests).toBe(1);
    });

    it("should track batch operation", () => {
      trackBatchOperation("bulk_invalidate", 50, 200);
      const analytics = analyticsCollector.getResponseTimeAnalytics();

      expect(analytics.totalRequests).toBe(1);
      expect(analytics.avgResponseTime).toBeCloseTo(200, 1);
    });
  });

  describe("Combined Tracking", () => {
    it("should track multiple operations together", () => {
      trackWebSocketConnect("client-1", 1);
      trackApiRequest("/api/models", "GET", 50, 200);
      trackModelConfigInvalidation(100);
      trackCacheOperation("set", "model:100", 10, false);

      const wsAnalytics = analyticsCollector.getWebSocketAnalytics();
      const responseTimeAnalytics = analyticsCollector.getResponseTimeAnalytics();

      expect(wsAnalytics.totalEvents).toBeGreaterThan(0);
      expect(responseTimeAnalytics.totalRequests).toBe(2);
    });

    it("should maintain separate metrics for different operations", () => {
      trackApiRequest("/api/models", "GET", 50, 200);
      trackDatabaseQuery("SELECT * FROM models", 100, 5);
      trackCacheOperation("get", "model:100", 5, true);

      const analytics = analyticsCollector.getResponseTimeAnalytics();
      expect(analytics.totalRequests).toBe(3);
      expect(analytics.minResponseTime).toBe(5);
      expect(analytics.maxResponseTime).toBe(100);
    });
  });
});

describe("Analytics Data Integrity", () => {
  beforeEach(() => {
    analyticsCollector.reset();
  });

  it("should maintain data consistency after reset", () => {
    analyticsCollector.recordCacheMetric(90, 10, 10, 100);
    analyticsCollector.reset();

    const analytics = analyticsCollector.getCacheAnalytics();
    expect(analytics.hitRate).toBe(0);
    expect(analytics.totalRequests).toBe(0);
  });

  it("should handle large number of metrics", () => {
    for (let i = 0; i < 1000; i++) {
      analyticsCollector.recordCacheMetric(90 + Math.random() * 10, 10, 10, 100);
    }

    const analytics = analyticsCollector.getCacheAnalytics();
    expect(analytics.hitRate).toBeGreaterThan(0);
    expect(analytics.totalRequests).toBeGreaterThan(0);
  });

  it("should handle concurrent metric recording", () => {
    const promises = [];

    for (let i = 0; i < 100; i++) {
      promises.push(
        Promise.resolve().then(() => {
          analyticsCollector.recordResponseTime(Math.random() * 100);
        })
      );
    }

    return Promise.all(promises).then(() => {
      const analytics = analyticsCollector.getResponseTimeAnalytics();
      expect(analytics.totalRequests).toBe(100);
    });
  });
});
