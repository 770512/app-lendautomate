import { notifyOwner } from "./notification";

export interface LLMUsageMetrics {
  provider: "groq" | "forge";
  model: string;
  useCase: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  success: boolean;
  errorMessage?: string;
  timestamp: Date;
  userId?: string;
  requestId: string;
}

export interface UsageStats {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  totalTokens: number;
  averageLatencyMs: number;
  groqRequests: number;
  forgeRequests: number;
  groqFallbackCount: number;
  estimatedCost: number;
}

class LLMUsageTracker {
  private metrics: LLMUsageMetrics[] = [];
  private readonly MAX_METRICS_MEMORY = 10000;
  private fallbackAlertThreshold = 0.2; // Alert if >20% fallbacks
  private lastAlertTime = 0;
  private alertCooldown = 3600000; // 1 hour

  /**
   * Track an LLM request
   */
  trackRequest(metrics: LLMUsageMetrics): void {
    this.metrics.push(metrics);

    // Keep memory bounded
    if (this.metrics.length > this.MAX_METRICS_MEMORY) {
      this.metrics = this.metrics.slice(-this.MAX_METRICS_MEMORY);
    }

    // Check for fallback alerts
    this.checkFallbackAlert();
  }

  /**
   * Get usage statistics for a time period
   */
  getStats(minutesAgo: number = 60): UsageStats {
    const cutoffTime = new Date(Date.now() - minutesAgo * 60000);
    const recentMetrics = this.metrics.filter(
      (m) => m.timestamp > cutoffTime
    );

    const groqMetrics = recentMetrics.filter((m) => m.provider === "groq");
    const forgeMetrics = recentMetrics.filter((m) => m.provider === "forge");

    const totalTokens = recentMetrics.reduce(
      (sum, m) => sum + m.totalTokens,
      0
    );
    const totalLatency = recentMetrics.reduce(
      (sum, m) => sum + m.latencyMs,
      0
    );

    // Estimate costs
    // Groq free tier: $0 (free)
    // Forge (Gemini): ~$0.075 per 1M input tokens, $0.30 per 1M output tokens
    const forgeInputTokens = forgeMetrics.reduce(
      (sum, m) => sum + m.inputTokens,
      0
    );
    const forgeOutputTokens = forgeMetrics.reduce(
      (sum, m) => sum + m.outputTokens,
      0
    );
    const estimatedCost =
      (forgeInputTokens / 1000000) * 0.075 +
      (forgeOutputTokens / 1000000) * 0.3;

    return {
      totalRequests: recentMetrics.length,
      successfulRequests: recentMetrics.filter((m) => m.success).length,
      failedRequests: recentMetrics.filter((m) => !m.success).length,
      totalTokens,
      averageLatencyMs:
        recentMetrics.length > 0 ? totalLatency / recentMetrics.length : 0,
      groqRequests: groqMetrics.length,
      forgeRequests: forgeMetrics.length,
      groqFallbackCount: groqMetrics.filter((m) => m.useCase.includes("fallback"))
        .length,
      estimatedCost,
    };
  }

  /**
   * Get provider usage distribution
   */
  getProviderDistribution(minutesAgo: number = 60): {
    groqPercentage: number;
    forgePercentage: number;
  } {
    const stats = this.getStats(minutesAgo);
    const total = stats.groqRequests + stats.forgeRequests;

    if (total === 0) {
      return { groqPercentage: 0, forgePercentage: 0 };
    }

    return {
      groqPercentage: (stats.groqRequests / total) * 100,
      forgePercentage: (stats.forgeRequests / total) * 100,
    };
  }

  /**
   * Check if fallback rate exceeds threshold and send alert
   */
  private checkFallbackAlert(): void {
    const now = Date.now();

    // Rate limit alerts
    if (now - this.lastAlertTime < this.alertCooldown) {
      return;
    }

    const stats = this.getStats(60); // Last hour
    const fallbackRate =
      stats.totalRequests > 0
        ? stats.groqFallbackCount / stats.totalRequests
        : 0;

    if (fallbackRate > this.fallbackAlertThreshold) {
      this.lastAlertTime = now;

      notifyOwner({
        title: "⚠️ High Groq Fallback Rate Detected",
        content: `Groq fallback rate is ${(fallbackRate * 100).toFixed(1)}% (threshold: ${(this.fallbackAlertThreshold * 100).toFixed(1)}%). 
Total requests: ${stats.totalRequests}
Groq requests: ${stats.groqRequests}
Fallback count: ${stats.groqFallbackCount}
Average latency: ${stats.averageLatencyMs.toFixed(0)}ms
Estimated cost: $${stats.estimatedCost.toFixed(2)}`,
      }).catch((err) => {
        console.error("[LLM Tracking] Failed to send alert:", err);
      });
    }
  }

  /**
   * Get metrics for a specific use case
   */
  getUseCaseMetrics(useCase: string, minutesAgo: number = 60): {
    count: number;
    averageLatency: number;
    successRate: number;
    providers: { [key: string]: number };
  } {
    const cutoffTime = new Date(Date.now() - minutesAgo * 60000);
    const useCaseMetrics = this.metrics.filter(
      (m) => m.useCase === useCase && m.timestamp > cutoffTime
    );

    const providers: { [key: string]: number } = {};
    useCaseMetrics.forEach((m) => {
      providers[m.provider] = (providers[m.provider] || 0) + 1;
    });

    const totalLatency = useCaseMetrics.reduce(
      (sum, m) => sum + m.latencyMs,
      0
    );
    const successCount = useCaseMetrics.filter((m) => m.success).length;

    return {
      count: useCaseMetrics.length,
      averageLatency:
        useCaseMetrics.length > 0
          ? totalLatency / useCaseMetrics.length
          : 0,
      successRate:
        useCaseMetrics.length > 0
          ? (successCount / useCaseMetrics.length) * 100
          : 0,
      providers,
    };
  }

  /**
   * Clear old metrics (for memory management)
   */
  clearOldMetrics(minutesAgo: number = 1440): void {
    const cutoffTime = new Date(Date.now() - minutesAgo * 60000);
    this.metrics = this.metrics.filter((m) => m.timestamp > cutoffTime);
  }

  /**
   * Export metrics for analysis
   */
  exportMetrics(minutesAgo: number = 60): LLMUsageMetrics[] {
    const cutoffTime = new Date(Date.now() - minutesAgo * 60000);
    return this.metrics.filter((m) => m.timestamp > cutoffTime);
  }
}

// Singleton instance
let trackerInstance: LLMUsageTracker | null = null;

export function getLLMUsageTracker(): LLMUsageTracker {
  if (!trackerInstance) {
    trackerInstance = new LLMUsageTracker();
  }
  return trackerInstance;
}

/**
 * Helper to track LLM request with timing
 */
export async function trackLLMRequest<T>(
  provider: "groq" | "forge",
  model: string,
  useCase: string,
  fn: () => Promise<T>,
  userId?: string
): Promise<T> {
  const startTime = Date.now();
  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  try {
    const result = await fn();
    const latencyMs = Date.now() - startTime;

    const tracker = getLLMUsageTracker();
    tracker.trackRequest({
      provider,
      model,
      useCase,
      inputTokens: 0, // Will be updated if available
      outputTokens: 0, // Will be updated if available
      totalTokens: 0, // Will be updated if available
      latencyMs,
      success: true,
      timestamp: new Date(),
      userId,
      requestId,
    });

    return result;
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const tracker = getLLMUsageTracker();

    tracker.trackRequest({
      provider,
      model,
      useCase,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      latencyMs,
      success: false,
      errorMessage: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date(),
      userId,
      requestId,
    });

    throw error;
  }
}
