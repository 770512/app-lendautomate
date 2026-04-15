import { db, requireDb } from "./db";
import {
  apiUsageLogs,
  apiQuotas,
  apiQuotaUsage,
  apiQuotaUsageMonthly,
  rateLimitEvents,
  pricingPlans,
  upgradeRecommendations,
} from "../drizzle/schema";
import { eq, and, gte, lte, desc, sum, avg } from "drizzle-orm";
import { createAlert } from "./alerts";

/**
 * Log API usage for tracking and analytics
 */
export async function logApiUsage(
  tenantId: number,
  userId: number,
  endpoint: string,
  method: string,
  statusCode: number,
  responseTime: number,
  requestSize: number,
  responseSize: number,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  try {
    const db = await requireDb();
    await db.insert(apiUsageLogs).values({
      tenantId,
      userId,
      endpoint,
      method,
      statusCode,
      responseTime,
      requestSize,
      responseSize,
      ipAddress,
      userAgent,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error(`[RateLimiting] Error logging API usage: ${error}`);
  }
}

/**
 * Get tenant's current API quota
 */
export async function getTenantQuota(tenantId: number) {
  const db = await requireDb();
  const quota = await db
    .select()
    .from(apiQuotas)
    .where(eq(apiQuotas.tenantId, tenantId!))
    .limit(1);

  if (quota.length === 0) {
    // Create default free plan quota
    await db.insert(apiQuotas).values({
      tenantId,
      planType: "free",
      requestsPerDay: 1000,
      requestsPerMonth: 30000,
      concurrentRequests: 10,
      storageGBPerMonth: 5,
      customIntegrationsAllowed: 0,
      advancedReportingEnabled: false,
      prioritySupportEnabled: false,
    });

    return {
      tenantId,
      planType: "free",
      requestsPerDay: 1000,
      requestsPerMonth: 30000,
      concurrentRequests: 10,
      storageGBPerMonth: 5,
      customIntegrationsAllowed: 0,
      advancedReportingEnabled: false,
      prioritySupportEnabled: false,
    };
  }

  return quota[0];
}

/**
 * Get today's API usage for a tenant
 */
export async function getTodayUsage(tenantId: number) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const usage = await db
    .select()
    .from(apiQuotaUsage)
    .where(
      and(
        eq(apiQuotaUsage.tenantId, tenantId!),
        eq(apiQuotaUsage.date, today)
      )
    )
    .limit(1);

  if (usage.length === 0) {
    return {
      tenantId,
      date: today,
      requestsUsed: 0,
      storageUsedGB: 0,
      peakConcurrentRequests: 0,
      averageResponseTime: 0,
      errorCount: 0,
    };
  }

  return usage[0];
}

/**
 * Get current month's API usage
 */
export async function getCurrentMonthUsage(tenantId: number) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const usage = await db
    .select()
    .from(apiQuotaUsageMonthly)
    .where(
      and(
        eq(apiQuotaUsageMonthly.tenantId, tenantId!),
        eq(apiQuotaUsageMonthly.year, year),
        eq(apiQuotaUsageMonthly.month, month)
      )
    )
    .limit(1);

  if (usage.length === 0) {
    return {
      tenantId,
      year,
      month,
      totalRequests: 0,
      totalStorageUsedGB: 0,
      peakConcurrentRequests: 0,
      averageResponseTime: 0,
      totalErrors: 0,
      costEstimate: 0,
    };
  }

  return usage[0];
}

/**
 * Update today's usage statistics
 */
export async function updateTodayUsage(
  tenantId: number,
  requestsUsed: number,
  errorCount: number,
  responseTime: number
): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const existing = await db
    .select()
    .from(apiQuotaUsage)
    .where(
      and(
        eq(apiQuotaUsage.tenantId, tenantId!),
        eq(apiQuotaUsage.date, today)
      )
    )
    .limit(1);

  if (existing.length === 0) {
    const db = await requireDb();
    await db.insert(apiQuotaUsage).values({
      tenantId,
      date: today,
      requestsUsed,
      errorCount,
      averageResponseTime: responseTime,
    });
  } else {
    await db
      .update(apiQuotaUsage)
      .set({
        requestsUsed: existing[0].requestsUsed + requestsUsed,
        errorCount: existing[0].errorCount + errorCount,
        averageResponseTime: Math.round(
          (existing[0].averageResponseTime + responseTime) / 2
        ),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(apiQuotaUsage.tenantId, tenantId!),
          eq(apiQuotaUsage.date, today)
        )
      );
  }
}

/**
 * Check if tenant has exceeded quota
 */
export async function checkQuotaExceeded(
  tenantId: number,
  userId: number
): Promise<{
  exceeded: boolean;
  quotaType?: string;
  currentUsage?: number;
  limit?: number;
}> {
  const quota = await getTenantQuota(tenantId);
  const todayUsage = await getTodayUsage(tenantId);

  if (todayUsage.requestsUsed >= quota.requestsPerDay) {
    // Create alert
    await createAlert(
      tenantId,
      userId,
      "rate_limit",
      "critical",
      "Daily API Quota Exceeded",
      `Your daily API request quota of ${quota.requestsPerDay} has been exceeded. Current usage: ${todayUsage.requestsUsed}`
    );

    return {
      exceeded: true,
      quotaType: "daily_requests",
      currentUsage: todayUsage.requestsUsed,
      limit: quota.requestsPerDay,
    };
  }

  return { exceeded: false };
}

/**
 * Check if quota is approaching limit
 */
export async function checkQuotaWarning(
  tenantId: number,
  userId: number,
  warningThreshold: number = 80
): Promise<{
  warning: boolean;
  quotaType?: string;
  percentageUsed?: number;
}> {
  const quota = await getTenantQuota(tenantId);
  const todayUsage = await getTodayUsage(tenantId);

  const percentageUsed = Math.round(
    (todayUsage.requestsUsed / quota.requestsPerDay) * 100
  );

  if (percentageUsed >= warningThreshold && percentageUsed < 100) {
    // Create rate limit event
    const db = await requireDb();
    await db.insert(rateLimitEvents).values({
      tenantId,
      userId,
      eventType: "quota_warning",
      quotaType: "requests",
      currentUsage: todayUsage.requestsUsed,
      quotaLimit: quota.requestsPerDay,
      percentageUsed,
      timestamp: new Date(),
    });

    // Create alert
    await createAlert(
      tenantId,
      userId,
      "rate_limit",
      "high",
      "API Quota Warning",
      `You have used ${percentageUsed}% of your daily API quota (${todayUsage.requestsUsed}/${quota.requestsPerDay} requests)`
    );

    return {
      warning: true,
      quotaType: "daily_requests",
      percentageUsed,
    };
  }

  return { warning: false };
}

/**
 * Get pricing plans
 */
export async function getPricingPlans() {
  return await db
    .select()
    .from(pricingPlans)
    .where(eq(pricingPlans.isActive, true))
    .orderBy(pricingPlans.displayOrder);
}

/**
 * Get plan by type
 */
export async function getPlanByType(planType: string) {
  return await db
    .select()
    .from(pricingPlans)
    .where(eq(pricingPlans.planType, planType))
    .limit(1);
}

/**
 * Upgrade tenant to new plan
 */
export async function upgradeTenantPlan(
  tenantId: number,
  newPlanType: string
): Promise<boolean> {
  try {
    const plan = await getPlanByType(newPlanType);

    if (!plan || plan.length === 0) {
      console.error(`[RateLimiting] Plan ${newPlanType} not found`);
      return false;
    }

    const p = plan[0];

    await db
      .update(apiQuotas)
      .set({
        planType: newPlanType,
        requestsPerDay: p.requestsPerDay || 1000,
        requestsPerMonth: p.requestsPerMonth || 30000,
        concurrentRequests: p.concurrentRequests || 10,
        storageGBPerMonth: p.storageGBPerMonth || 5,
        customIntegrationsAllowed: p.customIntegrationsAllowed || 0,
        advancedReportingEnabled: p.advancedReportingEnabled || false,
        prioritySupportEnabled: p.prioritySupportEnabled || false,
        updatedAt: new Date(),
      })
      .where(eq(apiQuotas.tenantId, tenantId!));

    console.log(`[RateLimiting] Tenant ${tenantId} upgraded to ${newPlanType}`);
    return true;
  } catch (error) {
    console.error(`[RateLimiting] Error upgrading plan: ${error}`);
    return false;
  }
}

/**
 * Get API usage analytics for dashboard
 */
export async function getUsageAnalytics(tenantId: number, days: number = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const logs = await db
    .select()
    .from(apiUsageLogs)
    .where(
      and(
        eq(apiUsageLogs.tenantId, tenantId!),
        gte(apiUsageLogs.timestamp, startDate)
      )
    );

  // Group by date and calculate statistics
  const dailyStats = new Map<string, any>();

  for (const log of logs) {
    const dateStr = log.timestamp.toISOString().split("T")[0];

    if (!dailyStats.has(dateStr)) {
      dailyStats.set(dateStr, {
        date: dateStr,
        requests: 0,
        errors: 0,
        avgResponseTime: 0,
        totalResponseTime: 0,
        responseCount: 0,
      });
    }

    const stats = dailyStats.get(dateStr);
    stats.requests++;
    if (log.statusCode && log.statusCode >= 400) {
      stats.errors++;
    }
    stats.totalResponseTime += log.responseTime || 0;
    stats.responseCount++;
  }

  // Calculate averages
  const result = Array.from(dailyStats.values()).map((stat) => ({
    ...stat,
    avgResponseTime:
      stat.responseCount > 0
        ? Math.round(stat.totalResponseTime / stat.responseCount)
        : 0,
    errorRate: stat.requests > 0 ? Math.round((stat.errors / stat.requests) * 100) : 0,
  }));

  return result.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
}

/**
 * Get top endpoints by usage
 */
export async function getTopEndpoints(tenantId: number, limit: number = 10) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 7);

  const logs = await db
    .select()
    .from(apiUsageLogs)
    .where(
      and(
        eq(apiUsageLogs.tenantId, tenantId!),
        gte(apiUsageLogs.timestamp, startDate)
      )
    );

  const endpointStats = new Map<string, any>();

  for (const log of logs) {
    if (!endpointStats.has(log.endpoint)) {
      endpointStats.set(log.endpoint, {
        endpoint: log.endpoint,
        method: log.method,
        count: 0,
        avgResponseTime: 0,
        totalResponseTime: 0,
        errors: 0,
      });
    }

    const stats = endpointStats.get(log.endpoint);
    stats.count++;
    stats.totalResponseTime += log.responseTime || 0;
    if (log.statusCode && log.statusCode >= 400) {
      stats.errors++;
    }
  }

  const result = Array.from(endpointStats.values())
    .map((stat) => ({
      ...stat,
      avgResponseTime: Math.round(stat.totalResponseTime / stat.count),
      errorRate: Math.round((stat.errors / stat.count) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  return result;
}

/**
 * Generate upgrade recommendation
 */
export async function generateUpgradeRecommendation(
  tenantId: number
): Promise<void> {
  try {
    const quota = await getTenantQuota(tenantId);
    const monthlyUsage = await getCurrentMonthUsage(tenantId);

    // Check if should recommend upgrade
    const usagePercentage = Math.round(
      (monthlyUsage.totalRequests / quota.requestsPerMonth) * 100
    );

    if (usagePercentage > 80 && quota.planType !== "enterprise") {
      let recommendedPlan = "professional";

      if (quota.planType === "professional") {
        recommendedPlan = "enterprise";
      }

      const db = await requireDb();
      await db.insert(upgradeRecommendations).values({
        tenantId,
        currentPlanType: quota.planType,
        recommendedPlanType: recommendedPlan,
        reason: `You have used ${usagePercentage}% of your monthly quota. Consider upgrading to ${recommendedPlan} plan.`,
        estimatedCostIncrease: 50, // Example cost
        createdAt: new Date(),
      });
    }
  } catch (error) {
    console.error(`[RateLimiting] Error generating recommendation: ${error}`);
  }
}
