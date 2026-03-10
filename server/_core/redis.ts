import Redis from "ioredis";
import { logger } from "./logger";

/**
 * Redis client for caching and session management
 * Uses ioredis for better performance and reliability
 */
let redisClient: Redis | null = null;

/**
 * Initialize Redis connection
 */
export function initializeRedis(): Redis {
  if (redisClient) {
    return redisClient;
  }

  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

  try {
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      enableOfflineQueue: true,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      reconnectOnError: (err) => {
        const targetError = "READONLY";
        if (err.message.includes(targetError)) {
          return true;
        }
        return false;
      },
    });

    redisClient.on("connect", () => {
      logger.info("[Redis] Connected to Redis server");
    });

    redisClient.on("error", (err) => {
      logger.error("[Redis] Connection error:", err);
    });

    redisClient.on("close", () => {
      logger.warn("[Redis] Connection closed");
    });

    return redisClient;
  } catch (error) {
    logger.error("[Redis] Failed to initialize Redis:", error);
    throw error;
  }
}

/**
 * Get Redis client instance
 */
export function getRedisClient(): Redis {
  if (!redisClient) {
    return initializeRedis();
  }
  return redisClient;
}

/**
 * Close Redis connection
 */
export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info("[Redis] Connection closed");
  }
}

/**
 * Check if Redis is available
 */
export async function isRedisAvailable(): Promise<boolean> {
  try {
    const client = getRedisClient();
    await client.ping();
    return true;
  } catch {
    return false;
  }
}

/**
 * Clear all cache
 */
export async function clearAllCache(): Promise<void> {
  try {
    const client = getRedisClient();
    await client.flushdb();
    logger.info("[Redis] Cleared all cache");
  } catch (error) {
    logger.error("[Redis] Failed to clear cache:", error);
  }
}
