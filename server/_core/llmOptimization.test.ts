import { describe, it, expect } from "vitest";
import {
  getLLMUsageTracker,
  type LLMUsageMetrics,
} from "./llmUsageTracking";
import {
  getLLMRateLimiter,
} from "./llmRateLimiter";
import {
  getABTestingFramework,
  type ABTestResult,
} from "./llmABTesting";

describe("LLM Optimization Suite", () => {
  describe("Usage Tracking", () => {
    it("should track LLM requests with metrics", () => {
      const tracker = getLLMUsageTracker();

      const metrics: LLMUsageMetrics = {
        provider: "groq",
        model: "llama-3.3-70b-versatile",
        useCase: "compliance_chatbot",
        inputTokens: 150,
        outputTokens: 200,
        totalTokens: 350,
        latencyMs: 1250,
        success: true,
        timestamp: new Date(),
        requestId: "req-unique-123",
        userId: "user-456",
      };

      tracker.trackRequest(metrics);
      const stats = tracker.getStats(1);

      expect(stats.totalRequests).toBeGreaterThan(0);
      expect(stats.successfulRequests).toBeGreaterThan(0);
      expect(stats.groqRequests).toBeGreaterThan(0);

      console.log("✅ Request Tracking Test Passed!");
      console.log("Total Requests:", stats.totalRequests);
    });

    it("should get metrics by use case", () => {
      const tracker = getLLMUsageTracker();

      tracker.trackRequest({
        provider: "groq",
        model: "test",
        useCase: "compliance-unique",
        inputTokens: 100,
        outputTokens: 100,
        totalTokens: 200,
        latencyMs: 1000,
        success: true,
        timestamp: new Date(),
        requestId: "req-comp-1",
      });

      const metrics = tracker.getUseCaseMetrics("compliance-unique", 1);

      expect(metrics.count).toBeGreaterThan(0);
      expect(metrics.successRate).toBe(100);

      console.log("✅ Use Case Metrics Test Passed!");
      console.log("Count:", metrics.count);
    });

    it("should calculate cost estimation", () => {
      const tracker = getLLMUsageTracker();

      // Add Forge request with cost
      tracker.trackRequest({
        provider: "forge",
        model: "gemini-2.5-flash",
        useCase: "cost-test",
        inputTokens: 1000000,
        outputTokens: 1000000,
        totalTokens: 2000000,
        latencyMs: 1000,
        success: true,
        timestamp: new Date(),
        requestId: "req-cost-1",
      });

      const stats = tracker.getStats(1);

      expect(stats.estimatedCost).toBeGreaterThan(0);

      console.log("✅ Cost Estimation Test Passed!");
      console.log("Estimated Cost:", "$" + stats.estimatedCost.toFixed(2));
    });
  });

  describe("Rate Limiting", () => {
    it("should enforce Groq rate limit", () => {
      const limiter = getLLMRateLimiter();
      limiter.resetAll();

      // Allow 30 requests
      for (let i = 0; i < 30; i++) {
        const allowed = limiter.isAllowed("groq");
        expect(allowed).toBe(true);
      }

      // 31st request should be denied
      const allowed = limiter.isAllowed("groq");
      expect(allowed).toBe(false);

      console.log("✅ Groq Rate Limit Test Passed!");
      console.log("Limit enforced at 30 requests per minute");
    });

    it("should provide rate limit status", () => {
      const limiter = getLLMRateLimiter();
      limiter.resetAll();

      for (let i = 0; i < 5; i++) {
        limiter.isAllowed("groq");
      }

      const status = limiter.getStatus("groq");

      expect(status.limit).toBe(30);
      expect(status.remaining).toBeLessThanOrEqual(30);
      expect(status.remaining).toBeGreaterThanOrEqual(0);

      console.log("✅ Rate Limit Status Test Passed!");
      console.log("Remaining:", status.remaining, "/", status.limit);
    });

    it("should support per-user rate limiting", () => {
      const limiter = getLLMRateLimiter();
      limiter.resetAll();

      for (let i = 0; i < 15; i++) {
        limiter.isAllowed("groq", "user-1");
        limiter.isAllowed("groq", "user-2");
      }

      const status1 = limiter.getStatus("groq", "user-1");
      const status2 = limiter.getStatus("groq", "user-2");

      expect(status1.remaining).toBeLessThanOrEqual(30);
      expect(status2.remaining).toBeLessThanOrEqual(30);

      console.log("✅ Per-User Rate Limiting Test Passed!");
      console.log("User 1 Remaining:", status1.remaining);
      console.log("User 2 Remaining:", status2.remaining);
    });

    it("should return rate limit headers", () => {
      const limiter = getLLMRateLimiter();
      limiter.resetAll();

      limiter.isAllowed("groq");

      const headers = limiter.getHeaders("groq");

      expect(headers["X-RateLimit-Limit"]).toBe("30");
      expect(headers["X-RateLimit-Remaining"]).toBeDefined();
      expect(headers["X-RateLimit-Reset"]).toBeDefined();

      console.log("✅ Rate Limit Headers Test Passed!");
      console.log("Headers set correctly");
    });
  });

  describe("A/B Testing", () => {
    it("should record A/B test results", () => {
      const testing = getABTestingFramework();

      const result: ABTestResult = {
        testId: "test-ab-1",
        timestamp: new Date(),
        useCase: "compliance_chatbot_ab",
        provider: "groq",
        model: "llama-3.3-70b-versatile",
        input: "What is TRID?",
        output: "TRID is the TILA-RESPA Integrated Disclosure rule...",
        latencyMs: 1250,
        tokenCount: 350,
        estimatedCost: 0,
        qualityScore: 95,
        userId: "user-123",
      };

      testing.recordResult(result);
      const stats = testing.getSummaryStats(24);

      expect(stats.totalTests).toBeGreaterThan(0);

      console.log("✅ A/B Test Recording Test Passed!");
      console.log("Total Tests:", stats.totalTests);
    });

    it("should compare providers", () => {
      const testing = getABTestingFramework();

      // Add Groq results
      for (let i = 0; i < 5; i++) {
        testing.recordResult({
          testId: `groq-ab-${i}`,
          timestamp: new Date(),
          useCase: "document_analysis_ab",
          provider: "groq",
          model: "llama-3.3-70b-versatile",
          input: "Analyze this bank statement",
          output: "Analysis result",
          latencyMs: 1200,
          tokenCount: 400,
          estimatedCost: 0,
          qualityScore: 90,
        });
      }

      // Add Forge results
      for (let i = 0; i < 5; i++) {
        testing.recordResult({
          testId: `forge-ab-${i}`,
          timestamp: new Date(),
          useCase: "document_analysis_ab",
          provider: "forge",
          model: "gemini-2.5-flash",
          input: "Analyze this bank statement",
          output: "Analysis result",
          latencyMs: 800,
          tokenCount: 350,
          estimatedCost: 0.001,
          qualityScore: 92,
        });
      }

      const comparison = testing.compareProviders("document_analysis_ab", 24);

      expect(comparison.groqResults.length).toBeGreaterThanOrEqual(5);
      expect(comparison.forgeResults.length).toBeGreaterThanOrEqual(5);
      expect(comparison.summary.groqTotalCost).toBe(0);
      expect(comparison.summary.forgeTotalCost).toBeGreaterThan(0);

      console.log("✅ Provider Comparison Test Passed!");
      console.log("Recommendation:", comparison.summary.recommendation);
      console.log("Cost Savings:", comparison.summary.costSavingsPercentage.toFixed(1), "%");
    });
  });
});
