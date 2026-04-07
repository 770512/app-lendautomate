import Redis from "ioredis";

/**
 * Query caching layer for performance optimization
 * Reduces database load by caching frequently accessed data
 */

const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

// Cache key patterns
export const CACHE_KEYS = {
  TENANT_QUOTA: (tenantId: number) => `quota:tenant:${tenantId}`,
  TENANT_SETTINGS: (tenantId: number) => `settings:tenant:${tenantId}`,
  USER_PREFERENCES: (userId: number) => `prefs:user:${userId}`,
  ALERT_PREFERENCES: (userId: number) => `alert_prefs:user:${userId}`,
  PRICING_PLANS: "pricing:plans:all",
  INTEGRATION_STATUS: (tenantId: number) => `integration:status:${tenantId}`,
  API_USAGE_TODAY: (tenantId: number) => `api_usage:today:${tenantId}`,
  API_USAGE_MONTHLY: (tenantId: number) => `api_usage:monthly:${tenantId}`,
  LOAN_LIST: (tenantId: number, page: number) => `loans:list:${tenantId}:${page}`,
  DEAL_LIST: (tenantId: number, page: number) => `deals:list:${tenantId}:${page}`,
};

// Cache TTLs (in seconds)
export const CACHE_TTL = {
  SHORT: 300, // 5 minutes
  MEDIUM: 1800, // 30 minutes
  LONG: 3600, // 1 hour
  VERY_LONG: 86400, // 24 hours
};

/**
 * Get cached data or fetch from database
 */
export async function getCachedData<T>(
  key: string,
  ttl: number,
  fetchFn: () => Promise<T>
): Promise<T> {
  try {
    // Try to get from cache
    const cached = await redis.get(key);
    if (cached) {
      console.log(`[Cache] HIT: ${key}`);
      return JSON.parse(cached);
    }

    console.log(`[Cache] MISS: ${key}`);

    // Fetch from database
    const data = await fetchFn();

    // Store in cache
    await redis.setex(key, ttl, JSON.stringify(data));

    return data;
  } catch (error) {
    console.error(`[Cache] Error in getCachedData for key ${key}: ${error}`);
    // Fallback to direct fetch if cache fails
    return await fetchFn();
  }
}

/**
 * Set cache value directly
 */
export async function setCacheData<T>(
  key: string,
  data: T,
  ttl: number = CACHE_TTL.MEDIUM
): Promise<void> {
  try {
    await redis.setex(key, ttl, JSON.stringify(data));
    console.log(`[Cache] SET: ${key}`);
  } catch (error) {
    console.error(`[Cache] Error setting cache for key ${key}: ${error}`);
  }
}

/**
 * Invalidate single cache key
 */
export async function invalidateCache(key: string): Promise<void> {
  try {
    await redis.del(key);
    console.log(`[Cache] INVALIDATED: ${key}`);
  } catch (error) {
    console.error(`[Cache] Error invalidating cache for key ${key}: ${error}`);
  }
}

/**
 * Invalidate multiple cache keys by pattern
 */
export async function invalidateCachePattern(pattern: string): Promise<void> {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
      console.log(`[Cache] INVALIDATED ${keys.length} keys matching pattern: ${pattern}`);
    }
  } catch (error) {
    console.error(
      `[Cache] Error invalidating cache pattern ${pattern}: ${error}`
    );
  }
}

/**
 * Invalidate all tenant-related caches
 */
export async function invalidateTenantCaches(tenantId: number): Promise<void> {
  try {
    const patterns = [
      `*:tenant:${tenantId}`,
      `*:${tenantId}:*`,
    ];

    for (const pattern of patterns) {
      await invalidateCachePattern(pattern);
    }

    console.log(`[Cache] INVALIDATED all caches for tenant ${tenantId}`);
  } catch (error) {
    console.error(
      `[Cache] Error invalidating tenant caches for ${tenantId}: ${error}`
    );
  }
}

/**
 * Invalidate all user-related caches
 */
export async function invalidateUserCaches(userId: number): Promise<void> {
  try {
    const patterns = [`*:user:${userId}`];

    for (const pattern of patterns) {
      await invalidateCachePattern(pattern);
    }

    console.log(`[Cache] INVALIDATED all caches for user ${userId}`);
  } catch (error) {
    console.error(
      `[Cache] Error invalidating user caches for ${userId}: ${error}`
    );
  }
}

/**
 * Get cache statistics
 */
export async function getCacheStats() {
  try {
    const info = await redis.info("stats");
    const keys = await redis.keys("*");

    return {
      totalKeys: keys.length,
      info: info,
      timestamp: new Date(),
    };
  } catch (error) {
    console.error(`[Cache] Error getting cache stats: ${error}`);
    return null;
  }
}

/**
 * Clear all cache
 */
export async function clearAllCache(): Promise<void> {
  try {
    await redis.flushdb();
    console.log("[Cache] CLEARED all cache");
  } catch (error) {
    console.error(`[Cache] Error clearing all cache: ${error}`);
  }
}

/**
 * Warm cache with frequently accessed data
 */
export async function warmCache(
  fetchPricingPlans: () => Promise<any>
): Promise<void> {
  try {
    console.log("[Cache] Starting cache warming...");

    // Cache pricing plans
    const plans = await fetchPricingPlans();
    await setCacheData(CACHE_KEYS.PRICING_PLANS, plans, CACHE_TTL.VERY_LONG);

    console.log("[Cache] Cache warming complete");
  } catch (error) {
    console.error(`[Cache] Error warming cache: ${error}`);
  }
}

/**
 * Health check for Redis connection
 */
export async function checkCacheHealth(): Promise<boolean> {
  try {
    await redis.ping();
    console.log("[Cache] Redis connection healthy");
    return true;
  } catch (error) {
    console.error(`[Cache] Redis connection error: ${error}`);
    return false;
  }
}

/**
 * Close Redis connection
 */
export async function closeCache(): Promise<void> {
  try {
    await redis.quit();
    console.log("[Cache] Redis connection closed");
  } catch (error) {
    console.error(`[Cache] Error closing Redis connection: ${error}`);
  }
}

export default redis;
