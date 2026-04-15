import { getTenantQuota, getTodayUsage, getCurrentMonthUsage } from "../rateLimiting";
import { createAlert } from "../alerts";
import { requireDb } from "../db";
import { rateLimitEvents } from "../../drizzle/schema";

/**
 * Rate Limiting Enforcement Service
 * Handles enforcement of quota limits and graceful error responses
 */

export interface RateLimitError extends Error {
  status: number;
  statusCode: number;
  retryAfter: number;
  quotaType: string;
  currentUsage: number;
  limit: number;
}

/**
 * Create a rate limit error with proper headers
 */
export function createRateLimitError(
  quotaType: string,
  currentUsage: number,
  limit: number,
  retryAfter: number = 3600
): RateLimitError {
  const error = new Error(
    `Rate limit exceeded: ${quotaType}. Current usage: ${currentUsage}/${limit}`
  ) as RateLimitError;

  error.status = 429;
  error.statusCode = 429;
  error.retryAfter = retryAfter;
  error.quotaType = quotaType;
  error.currentUsage = currentUsage;
  error.limit = limit;

  return error;
}

/**
 * Check daily request quota
 */
export async function checkDailyRequestQuota(
  tenantId: number,
  userId: number
): Promise<{ allowed: boolean; remaining: number; retryAfter?: number }> {
  const db = await requireDb();
  try {
    const db = await requireDb();
    const quota = await getTenantQuota(tenantId);
    const todayUsage = await getTodayUsage(tenantId);

    const remaining = Math.max(0, (quota.requestsPerDay || 0) - (todayUsage.requestsUsed || 0));

    if (remaining <= 0) {
      const db = await requireDb();
      // Calculate retry-after (seconds until next day)
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);

      const retryAfter = Math.ceil((tomorrow.getTime() - now.getTime()) / 1000);

      // Create alert
      await createAlert(
        tenantId,
        userId,
        "rate_limit",
        "critical",
        "Daily Request Quota Exceeded",
        `Your daily API request quota of ${quota.requestsPerDay} has been exceeded. Quota resets at ${tomorrow.toLocaleTimeString()}`
      );

      // Log rate limit event
      await db.insert(rateLimitEvents).values({
        tenantId,
        userId,
        eventType: "quota_exceeded",
        quotaType: "requests",
        currentUsage: todayUsage.requestsUsed || 0,
        quotaLimit: quota.requestsPerDay || 0,
        percentageUsed: 100,
        timestamp: new Date(),
      });

      return {
        allowed: false,
        remaining: 0,
        retryAfter,
      };
    }

    return {
      allowed: true,
      remaining,
    };
  } catch (error) {
    console.error(`[RateLimitingEnforcement] Error checking daily quota: ${error}`);
    // Fail open on error - allow request
    return { allowed: true, remaining: 0 };
  }
}

/**
 * Check monthly request quota
 */
export async function checkMonthlyRequestQuota(
  tenantId: number,
  userId: number
): Promise<{ allowed: boolean; remaining: number; retryAfter?: number }> {
  const db = await requireDb();
  try {
    const db = await requireDb();
    const quota = await getTenantQuota(tenantId);
    const monthlyUsage = await getCurrentMonthUsage(tenantId);

    const remaining = Math.max(
      0,
      (quota.requestsPerMonth || 0) - (monthlyUsage.totalRequests || 0)
    );

    if (remaining <= 0) {
      const db = await requireDb();
      // Calculate retry-after (seconds until next month)
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

      const retryAfter = Math.ceil((nextMonth.getTime() - now.getTime()) / 1000);

      // Create alert
      await createAlert(
        tenantId,
        userId,
        "rate_limit",
        "critical",
        "Monthly Request Quota Exceeded",
        `Your monthly API request quota of ${quota.requestsPerMonth} has been exceeded. Quota resets on ${nextMonth.toLocaleDateString()}`
      );

      // Log rate limit event
      await db.insert(rateLimitEvents).values({
        tenantId,
        userId,
        eventType: "quota_exceeded",
        quotaType: "requests_monthly",
        currentUsage: monthlyUsage.totalRequests || 0,
        quotaLimit: quota.requestsPerMonth || 0,
        percentageUsed: 100,
        timestamp: new Date(),
      });

      return {
        allowed: false,
        remaining: 0,
        retryAfter,
      };
    }

    return {
      allowed: true,
      remaining,
    };
  } catch (error) {
    console.error(`[RateLimitingEnforcement] Error checking monthly quota: ${error}`);
    return { allowed: true, remaining: 0 };
  }
}

/**
 * Check concurrent request limit
 */
export async function checkConcurrentRequestLimit(
  tenantId: number,
  userId: number,
  currentConcurrentRequests: number
): Promise<{ allowed: boolean; limit: number }> {
  try {
    const quota = await getTenantQuota(tenantId);

    if (currentConcurrentRequests >= (quota.concurrentRequests || 10)) {
      // Create alert
      await createAlert(
        tenantId,
        userId,
        "rate_limit",
        "high",
        "Concurrent Request Limit Reached",
        `You have reached the concurrent request limit of ${quota.concurrentRequests}`
      );

      return {
        allowed: false,
        limit: quota.concurrentRequests || 10,
      };
    }

    return {
      allowed: true,
      limit: quota.concurrentRequests || 10,
    };
  } catch (error) {
    console.error(`[RateLimitingEnforcement] Error checking concurrent limit: ${error}`);
    return { allowed: true, limit: 10 };
  }
}

/**
 * Check storage quota
 */
export async function checkStorageQuota(
  tenantId: number,
  userId: number,
  additionalStorageGB: number
): Promise<{ allowed: boolean; remaining: number }> {
  try {
    const quota = await getTenantQuota(tenantId);
    const todayUsage = await getTodayUsage(tenantId);

    const currentStorageGB = todayUsage.storageUsedGB || 0;
    const remaining = (quota.storageGBPerMonth || 5) - currentStorageGB;

    if (additionalStorageGB > remaining) {
      // Create alert
      await createAlert(
        tenantId,
        userId,
        "rate_limit",
        "high",
        "Storage Quota Exceeded",
        `Insufficient storage. Required: ${additionalStorageGB}GB, Available: ${remaining.toFixed(2)}GB`
      );

      return {
        allowed: false,
        remaining,
      };
    }

    return {
      allowed: true,
      remaining: remaining - additionalStorageGB,
    };
  } catch (error) {
    console.error(`[RateLimitingEnforcement] Error checking storage quota: ${error}`);
    return { allowed: true, remaining: 0 };
  }
}

/**
 * Build 429 response headers
 */
export function build429ResponseHeaders(
  retryAfter: number,
  limit: number,
  remaining: number,
  reset: Date
): Record<string, string> {
  return {
    "Retry-After": retryAfter.toString(),
    "X-RateLimit-Limit": limit.toString(),
    "X-RateLimit-Remaining": remaining.toString(),
    "X-RateLimit-Reset": reset.getTime().toString(),
    "Content-Type": "application/json",
  };
}

/**
 * Build 429 response body
 */
export function build429ResponseBody(
  quotaType: string,
  currentUsage: number,
  limit: number,
  retryAfter: number
): Record<string, any> {
  return {
    error: "Rate limit exceeded",
    code: "RATE_LIMIT_EXCEEDED",
    message: `${quotaType} quota exceeded. Current: ${currentUsage}/${limit}`,
    quotaType,
    currentUsage,
    limit,
    retryAfter,
    retryAfterDate: new Date(Date.now() + retryAfter * 1000).toISOString(),
    documentation: "https://docs.lendautomate.com/api/rate-limiting",
  };
}

/**
 * Check all quotas and return enforcement result
 */
export async function enforceAllQuotas(
  tenantId: number,
  userId: number,
  currentConcurrentRequests: number = 1,
  additionalStorageGB: number = 0
): Promise<{
  allowed: boolean;
  violations: Array<{
    type: string;
    message: string;
    retryAfter?: number;
  }>;
}> {
  const violations: Array<{
    type: string;
    message: string;
    retryAfter?: number;
  }> = [];

  try {
    // Check daily quota
    const dailyCheck = await checkDailyRequestQuota(tenantId, userId);
    if (!dailyCheck.allowed) {
      violations.push({
        type: "daily_requests",
        message: "Daily request quota exceeded",
        retryAfter: dailyCheck.retryAfter,
      });
    }

    // Check monthly quota
    const monthlyCheck = await checkMonthlyRequestQuota(tenantId, userId);
    if (!monthlyCheck.allowed) {
      violations.push({
        type: "monthly_requests",
        message: "Monthly request quota exceeded",
        retryAfter: monthlyCheck.retryAfter,
      });
    }

    // Check concurrent limit
    const concurrentCheck = await checkConcurrentRequestLimit(
      tenantId,
      userId,
      currentConcurrentRequests
    );
    if (!concurrentCheck.allowed) {
      violations.push({
        type: "concurrent_requests",
        message: `Concurrent request limit of ${concurrentCheck.limit} exceeded`,
      });
    }

    // Check storage quota
    if (additionalStorageGB > 0) {
      const storageCheck = await checkStorageQuota(tenantId, userId, additionalStorageGB);
      if (!storageCheck.allowed) {
        violations.push({
          type: "storage",
          message: `Insufficient storage. Required: ${additionalStorageGB}GB, Available: ${storageCheck.remaining.toFixed(2)}GB`,
        });
      }
    }

    return {
      allowed: violations.length === 0,
      violations,
    };
  } catch (error) {
    console.error(`[RateLimitingEnforcement] Error enforcing quotas: ${error}`);
    // Fail open on error
    return { allowed: true, violations: [] };
  }
}
