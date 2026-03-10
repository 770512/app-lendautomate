/**
 * Rate limiter for LLM providers
 * Groq free tier: 30 requests per minute
 * Forge: No rate limit (paid tier)
 */

interface RateLimitBucket {
  requests: number[];
  lastReset: number;
}

interface RateLimitConfig {
  provider: "groq" | "forge";
  requestsPerMinute: number;
  windowMs: number; // milliseconds
}

class LLMRateLimiter {
  private buckets: Map<string, RateLimitBucket> = new Map();
  private config: Map<string, RateLimitConfig> = new Map();

  constructor() {
    // Configure rate limits for each provider
    this.config.set("groq", {
      provider: "groq",
      requestsPerMinute: 30,
      windowMs: 60000, // 1 minute
    });

    this.config.set("forge", {
      provider: "forge",
      requestsPerMinute: 1000, // Effectively unlimited for our use case
      windowMs: 60000,
    });
  }

  /**
   * Check if a request is allowed
   */
  isAllowed(provider: "groq" | "forge", userId?: string): boolean {
    const key = this.getBucketKey(provider, userId);
    const config = this.config.get(provider);

    if (!config) {
      return true; // Unknown provider, allow
    }

    const bucket = this.getBucket(key);
    const now = Date.now();

    // Clean old requests outside the window
    bucket.requests = bucket.requests.filter(
      (timestamp) => now - timestamp < config.windowMs
    );

    // Check if we're within the limit
    if (bucket.requests.length < config.requestsPerMinute) {
      bucket.requests.push(now);
      return true;
    }

    return false;
  }

  /**
   * Get rate limit status
   */
  getStatus(provider: "groq" | "forge", userId?: string): {
    allowed: boolean;
    remaining: number;
    resetIn: number; // milliseconds
    limit: number;
  } {
    const key = this.getBucketKey(provider, userId);
    const config = this.config.get(provider);

    if (!config) {
      return {
        allowed: true,
        remaining: config?.requestsPerMinute || 1000,
        resetIn: 0,
        limit: config?.requestsPerMinute || 1000,
      };
    }

    const bucket = this.getBucket(key);
    const now = Date.now();

    // Clean old requests
    bucket.requests = bucket.requests.filter(
      (timestamp) => now - timestamp < config.windowMs
    );

    const remaining = Math.max(0, config.requestsPerMinute - bucket.requests.length);
    const oldestRequest = bucket.requests[0];
    const resetIn = oldestRequest
      ? Math.max(0, config.windowMs - (now - oldestRequest))
      : 0;

    return {
      allowed: remaining > 0,
      remaining,
      resetIn,
      limit: config.requestsPerMinute,
    };
  }

  /**
   * Get rate limit headers for HTTP response
   */
  getHeaders(provider: "groq" | "forge", userId?: string): {
    "X-RateLimit-Limit": string;
    "X-RateLimit-Remaining": string;
    "X-RateLimit-Reset": string;
  } {
    const status = this.getStatus(provider, userId);
    const resetTime = Date.now() + status.resetIn;

    return {
      "X-RateLimit-Limit": status.limit.toString(),
      "X-RateLimit-Remaining": status.remaining.toString(),
      "X-RateLimit-Reset": Math.ceil(resetTime / 1000).toString(),
    };
  }

  /**
   * Reset rate limit for a specific provider/user
   */
  reset(provider: "groq" | "forge", userId?: string): void {
    const key = this.getBucketKey(provider, userId);
    this.buckets.delete(key);
  }

  /**
   * Reset all rate limits
   */
  resetAll(): void {
    this.buckets.clear();
  }

  /**
   * Get bucket key
   */
  private getBucketKey(provider: string, userId?: string): string {
    return userId ? `${provider}:${userId}` : `${provider}:global`;
  }

  /**
   * Get or create bucket
   */
  private getBucket(key: string): RateLimitBucket {
    if (!this.buckets.has(key)) {
      this.buckets.set(key, {
        requests: [],
        lastReset: Date.now(),
      });
    }
    return this.buckets.get(key)!;
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalBuckets: number;
    groqBuckets: number;
    forgeBuckets: number;
  } {
    let groqBuckets = 0;
    let forgeBuckets = 0;

    this.buckets.forEach((_, key) => {
      if (key.startsWith("groq:")) groqBuckets++;
      if (key.startsWith("forge:")) forgeBuckets++;
    });

    return {
      totalBuckets: this.buckets.size,
      groqBuckets,
      forgeBuckets,
    };
  }
}

// Singleton instance
let limiterInstance: LLMRateLimiter | null = null;

export function getLLMRateLimiter(): LLMRateLimiter {
  if (!limiterInstance) {
    limiterInstance = new LLMRateLimiter();
  }
  return limiterInstance;
}

/**
 * Middleware to enforce rate limits
 */
export function createRateLimitMiddleware(provider: "groq" | "forge") {
  return async (
    input: any,
    next: (opts: any) => Promise<any>,
    ctx?: { user?: { id: string } }
  ) => {
    const limiter = getLLMRateLimiter();
    const userId = ctx?.user?.id;

    if (!limiter.isAllowed(provider, userId)) {
      const status = limiter.getStatus(provider, userId);
      throw new Error(
        `Rate limit exceeded for ${provider}. Remaining: ${status.remaining}/${status.limit}. Reset in ${Math.ceil(status.resetIn / 1000)}s`
      );
    }

    return next(input);
  };
}
