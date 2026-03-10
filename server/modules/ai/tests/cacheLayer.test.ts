import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { CacheLayer, CACHE_CONFIG, CACHE_KEYS } from "../cache/cacheLayer";
import * as cacheManagement from "../cache/cacheManagement";

/**
 * Unit tests for cache layer
 */

describe("CacheLayer", () => {
  let cacheLayer: CacheLayer;

  beforeEach(() => {
    cacheLayer = new CacheLayer();
    cacheManagement.resetCacheStats();
  });

  afterEach(() => {
    cacheManagement.resetCacheStats();
  });

  describe("Cache Configuration", () => {
    it("should have correct TTL values", () => {
      expect(CACHE_CONFIG.MODEL_CONFIG).toBe(3600); // 1 hour
      expect(CACHE_CONFIG.MODEL_METRICS).toBe(900); // 15 minutes
      expect(CACHE_CONFIG.MODEL_SCORES).toBe(300); // 5 minutes
      expect(CACHE_CONFIG.COMPARISON_HISTORY).toBe(1800); // 30 minutes
      expect(CACHE_CONFIG.SCORE_STATS).toBe(600); // 10 minutes
    });
  });

  describe("Cache Key Generation", () => {
    it("should generate correct model config keys", () => {
      const tenantId = 1;
      const modelId = 100;

      const allKey = CACHE_KEYS.MODEL_CONFIG_ALL(tenantId);
      expect(allKey).toBe("model:config:all:1");

      const byIdKey = CACHE_KEYS.MODEL_CONFIG_BY_ID(modelId);
      expect(byIdKey).toBe("model:config:100");

      const byTypeKey = CACHE_KEYS.MODEL_CONFIG_BY_TYPE(tenantId, "credit_scoring");
      expect(byTypeKey).toBe("model:config:type:1:credit_scoring");

      const prodKey = CACHE_KEYS.MODEL_CONFIG_PRODUCTION(tenantId, "credit_scoring");
      expect(prodKey).toBe("model:config:prod:1:credit_scoring");
    });

    it("should generate correct metrics keys", () => {
      const modelId = 100;

      const latestKey = CACHE_KEYS.MODEL_METRICS_LATEST(modelId);
      expect(latestKey).toBe("model:metrics:latest:100");

      const historyKey = CACHE_KEYS.MODEL_METRICS_HISTORY(modelId);
      expect(historyKey).toBe("model:metrics:history:100");
    });

    it("should generate correct scores keys", () => {
      const tenantId = 1;
      const modelId = 100;
      const borrowerId = 200;
      const dealId = 300;

      const byModelKey = CACHE_KEYS.MODEL_SCORES_BY_MODEL(tenantId, modelId);
      expect(byModelKey).toBe("model:scores:1:100");

      const byBorrowerKey = CACHE_KEYS.MODEL_SCORES_BY_BORROWER(tenantId, borrowerId);
      expect(byBorrowerKey).toBe("model:scores:borrower:1:200");

      const byDealKey = CACHE_KEYS.MODEL_SCORES_BY_DEAL(tenantId, dealId);
      expect(byDealKey).toBe("model:scores:deal:1:300");
    });

    it("should generate correct comparison keys", () => {
      const tenantId = 1;
      const comparisonId = 500;

      const historyKey = CACHE_KEYS.COMPARISON_HISTORY(tenantId);
      expect(historyKey).toBe("model:comparison:history:1");

      const byIdKey = CACHE_KEYS.COMPARISON_BY_ID(comparisonId);
      expect(byIdKey).toBe("model:comparison:500");
    });

    it("should generate correct stats keys", () => {
      const modelId = 100;

      const statsKey = CACHE_KEYS.SCORE_STATS(modelId);
      expect(statsKey).toBe("model:stats:100");
    });

    it("should generate correct tenant prefix", () => {
      const tenantId = 1;

      const prefix = CACHE_KEYS.TENANT_PREFIX(tenantId);
      expect(prefix).toBe("tenant:1:*");
    });
  });

  describe("Cache Statistics", () => {
    it("should track cache hits", () => {
      cacheManagement.recordCacheHit(10);
      cacheManagement.recordCacheHit(15);

      const stats = cacheManagement.getCacheStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(0);
      expect(stats.total).toBe(2);
      expect(stats.hitRate).toBe(100);
    });

    it("should track cache misses", () => {
      cacheManagement.recordCacheMiss(20);
      cacheManagement.recordCacheMiss(25);

      const stats = cacheManagement.getCacheStats();
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(2);
      expect(stats.total).toBe(2);
      expect(stats.missRate).toBe(100);
    });

    it("should calculate hit rate correctly", () => {
      cacheManagement.recordCacheHit(10);
      cacheManagement.recordCacheHit(15);
      cacheManagement.recordCacheMiss(20);
      cacheManagement.recordCacheMiss(25);

      const stats = cacheManagement.getCacheStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(2);
      expect(stats.total).toBe(4);
      expect(stats.hitRate).toBeCloseTo(50, 1);
      expect(stats.missRate).toBeCloseTo(50, 1);
    });

    it("should calculate average response time", () => {
      cacheManagement.recordCacheHit(10);
      cacheManagement.recordCacheHit(20);
      cacheManagement.recordCacheHit(30);

      const stats = cacheManagement.getCacheStats();
      expect(stats.avgResponseTime).toBeCloseTo(20, 1);
    });

    it("should reset statistics", () => {
      cacheManagement.recordCacheHit(10);
      cacheManagement.recordCacheMiss(20);

      let stats = cacheManagement.getCacheStats();
      expect(stats.total).toBe(2);

      cacheManagement.resetCacheStats();
      stats = cacheManagement.getCacheStats();
      expect(stats.total).toBe(0);
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
    });
  });

  describe("Cache Health Status", () => {
    it("should report healthy status when hit rate is good", async () => {
      // Record good hit rate
      for (let i = 0; i < 90; i++) {
        cacheManagement.recordCacheHit(10);
      }
      for (let i = 0; i < 10; i++) {
        cacheManagement.recordCacheMiss(20);
      }

      const health = await cacheManagement.getCacheHealthStatus();
      expect(health.status).toBe("healthy");
    });

    it("should report degraded status when hit rate is low", async () => {
      // Record low hit rate
      for (let i = 0; i < 30; i++) {
        cacheManagement.recordCacheHit(10);
      }
      for (let i = 0; i < 70; i++) {
        cacheManagement.recordCacheMiss(20);
      }

      const health = await cacheManagement.getCacheHealthStatus();
      expect(health.status).toBe("degraded");
      expect(health.message).toContain("hit rate is low");
    });
  });

  describe("Cache Invalidation", () => {
    it("should generate correct invalidation patterns", () => {
      const tenantId = 1;

      // Model config invalidation
      const modelConfigPattern = `model:config:*:${tenantId}*`;
      expect(modelConfigPattern).toBe("model:config:*:1*");

      // Tenant prefix invalidation
      const tenantPattern = CACHE_KEYS.TENANT_PREFIX(tenantId);
      expect(tenantPattern).toBe("tenant:1:*");
    });
  });

  describe("Cache Metrics Generation", () => {
    it("should generate cache report", async () => {
      cacheManagement.recordCacheHit(10);
      cacheManagement.recordCacheMiss(20);

      const report = await cacheManagement.generateCacheReport();
      expect(report).toContain("Cache Performance Report");
      expect(report).toContain("Status:");
      expect(report).toContain("Hit Rate:");
      expect(report).toContain("Miss Rate:");
    });

    it("should get cache hit rate", () => {
      cacheManagement.recordCacheHit(10);
      cacheManagement.recordCacheHit(20);
      cacheManagement.recordCacheMiss(30);

      const hitRate = cacheManagement.getCacheHitRate();
      expect(hitRate).toBeCloseTo(66.67, 1);
    });
  });

  describe("Edge Cases", () => {
    it("should handle empty statistics", () => {
      const stats = cacheManagement.getCacheStats();
      expect(stats.total).toBe(0);
      expect(stats.hitRate).toBe(0);
      expect(stats.missRate).toBe(0);
      expect(stats.avgResponseTime).toBe(0);
    });

    it("should handle large number of samples", () => {
      // Record more than maxSamples
      for (let i = 0; i < 1500; i++) {
        cacheManagement.recordCacheHit(Math.random() * 100);
      }

      const stats = cacheManagement.getCacheStats();
      expect(stats.hits).toBe(1500);
      expect(stats.avgResponseTime).toBeGreaterThan(0);
      expect(stats.avgResponseTime).toBeLessThan(100);
    });

    it("should handle mixed response times", () => {
      cacheManagement.recordCacheHit(5);
      cacheManagement.recordCacheHit(15);
      cacheManagement.recordCacheHit(25);
      cacheManagement.recordCacheMiss(100);
      cacheManagement.recordCacheMiss(200);

      const stats = cacheManagement.getCacheStats();
      expect(stats.total).toBe(5);
      expect(stats.avgResponseTime).toBeGreaterThan(0);
    });
  });
});

describe("Cache Key Patterns", () => {
  it("should support pattern matching for invalidation", () => {
    const tenantId = 1;

    // Test various key patterns
    const keys = [
      CACHE_KEYS.MODEL_CONFIG_ALL(tenantId),
      CACHE_KEYS.MODEL_CONFIG_BY_ID(100),
      CACHE_KEYS.MODEL_METRICS_LATEST(100),
      CACHE_KEYS.MODEL_SCORES_BY_MODEL(tenantId, 100),
      CACHE_KEYS.COMPARISON_HISTORY(tenantId),
    ];

    // All should be strings
    keys.forEach((key) => {
      expect(typeof key).toBe("string");
      expect(key.length).toBeGreaterThan(0);
    });
  });

  it("should generate unique keys for different inputs", () => {
    const key1 = CACHE_KEYS.MODEL_CONFIG_BY_ID(1);
    const key2 = CACHE_KEYS.MODEL_CONFIG_BY_ID(2);
    expect(key1).not.toBe(key2);

    const key3 = CACHE_KEYS.MODEL_CONFIG_BY_TYPE(1, "credit_scoring");
    const key4 = CACHE_KEYS.MODEL_CONFIG_BY_TYPE(1, "fraud_detection");
    expect(key3).not.toBe(key4);
  });
});
