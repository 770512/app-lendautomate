import { createAlert } from "../alerts";
import { broadcastAlertViaWebSocket } from "../_core/alertWebSocketHandlers";
import { db, requireDb } from "../db";
import { apiUsageAnalytics } from "../../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";

/**
 * Alert trigger for high error rates
 * Checks if error rate exceeds threshold in the last 5 minutes
 */
export async function checkHighErrorRate(tenantId: number, userId: number): Promise<void> {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    const recentMetrics = await db
      .select()
      .from(apiUsageAnalytics)
      .where(
        and(
          eq(apiUsageAnalytics.tenantId, tenantId),
          gte(apiUsageAnalytics.timestamp, fiveMinutesAgo)
        )
      );

    if (recentMetrics.length === 0) return;

    const totalRequests = recentMetrics.reduce((sum: any, m: any) => sum + (m.totalRequests || 0), 0);
    const totalErrors = recentMetrics.reduce((sum: any, m: any) => sum + (m.errorCount || 0), 0);

    if (totalRequests === 0) return;

    const errorRate = (totalErrors / totalRequests) * 100;

    if (errorRate > 5) {
      // Error rate exceeds 5%
      const alert = await createAlert({
        tenantId,
        userId,
        type: "error_rate",
        severity: errorRate > 10 ? "critical" : "high",
        title: `High Error Rate Detected: ${errorRate.toFixed(2)}%`,
        message: `Error rate has exceeded ${errorRate > 10 ? "10" : "5"}% in the last 5 minutes. ${totalErrors} errors out of ${totalRequests} requests.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(`[AlertTrigger] High error rate alert created for tenant ${tenantId}`);
    }
  } catch (error) {
    console.error(`[AlertTrigger] Error checking error rate: ${error}`);
  }
}

/**
 * Alert trigger for slow response times
 * Checks if average response time exceeds threshold
 */
export async function checkSlowResponseTime(tenantId: number, userId: number): Promise<void> {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    const recentMetrics = await db
      .select()
      .from(apiUsageAnalytics)
      .where(
        and(
          eq(apiUsageAnalytics.tenantId, tenantId),
          gte(apiUsageAnalytics.timestamp, fiveMinutesAgo)
        )
      );

    if (recentMetrics.length === 0) return;

    const avgResponseTime =
      recentMetrics.reduce((sum: any, m: any) => sum + (m.avgResponseTime || 0), 0) /
      recentMetrics.length;

    if (avgResponseTime > 5000) {
      // Response time exceeds 5 seconds
      const alert = await createAlert({
        tenantId,
        userId,
        type: "response_time",
        severity: avgResponseTime > 10000 ? "high" : "medium",
        title: `Slow Response Time: ${avgResponseTime.toFixed(0)}ms`,
        message: `Average response time has exceeded ${avgResponseTime > 10000 ? "10" : "5"} seconds. Current: ${avgResponseTime.toFixed(0)}ms.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(`[AlertTrigger] Slow response time alert created for tenant ${tenantId}`);
    }
  } catch (error) {
    console.error(`[AlertTrigger] Error checking response time: ${error}`);
  }
}

/**
 * Alert trigger for rate limit approaching
 * Checks if API usage is approaching rate limit
 */
export async function checkRateLimitApproaching(
  tenantId: number,
  userId: number,
  rateLimitThreshold: number = 0.8
): Promise<void> {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayMetrics = await db
      .select()
      .from(apiUsageAnalytics)
      .where(
        and(
          eq(apiUsageAnalytics.tenantId, tenantId),
          gte(apiUsageAnalytics.timestamp, todayStart)
        )
      );

    if (todayMetrics.length === 0) return;

    const totalRequests = todayMetrics.reduce((sum: any, m: any) => sum + (m.totalRequests || 0), 0);
    const dailyLimit = 100000; // Example daily limit

    const usagePercentage = (totalRequests / dailyLimit) * 100;

    if (usagePercentage > rateLimitThreshold * 100) {
      const alert = await createAlert({
        tenantId,
        userId,
        type: "rate_limit",
        severity: usagePercentage > 95 ? "critical" : "high",
        title: `Rate Limit Approaching: ${usagePercentage.toFixed(1)}%`,
        message: `API usage is at ${usagePercentage.toFixed(1)}% of daily limit. ${totalRequests} of ${dailyLimit} requests used today.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(`[AlertTrigger] Rate limit alert created for tenant ${tenantId}`);
    }
  } catch (error) {
    console.error(`[AlertTrigger] Error checking rate limit: ${error}`);
  }
}

/**
 * Alert trigger for API degradation
 * Checks if API availability has dropped below threshold
 */
export async function checkApiDegradation(
  tenantId: number,
  userId: number,
  availabilityThreshold: number = 0.95
): Promise<void> {
  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const recentMetrics = await db
      .select()
      .from(apiUsageAnalytics)
      .where(
        and(
          eq(apiUsageAnalytics.tenantId, tenantId),
          gte(apiUsageAnalytics.timestamp, oneHourAgo)
        )
      );

    if (recentMetrics.length === 0) return;

    const totalRequests = recentMetrics.reduce((sum: any, m: any) => sum + (m.totalRequests || 0), 0);
    const successfulRequests = totalRequests - recentMetrics.reduce((sum: any, m: any) => sum + (m.errorCount || 0), 0);

    if (totalRequests === 0) return;

    const availability = (successfulRequests / totalRequests) * 100;

    if (availability < availabilityThreshold * 100) {
      const alert = await createAlert({
        tenantId,
        userId,
        type: "api_degradation",
        severity: availability < 90 ? "critical" : "high",
        title: `API Degradation: ${availability.toFixed(1)}% Availability`,
        message: `API availability has dropped to ${availability.toFixed(1)}%. ${successfulRequests} successful out of ${totalRequests} requests in the last hour.`,
      });

      await broadcastAlertViaWebSocket({
        id: alert.id,
        tenantId: alert.tenantId,
        userId: alert.userId,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        timestamp: alert.timestamp,
        resolved: alert.resolved,
      });

      console.log(`[AlertTrigger] API degradation alert created for tenant ${tenantId}`);
    }
  } catch (error) {
    console.error(`[AlertTrigger] Error checking API degradation: ${error}`);
  }
}

/**
 * Run all alert checks for a tenant
 */
export async function runAllAlertChecks(tenantId: number, userId: number): Promise<void> {
  console.log(`[AlertTrigger] Running all alert checks for tenant ${tenantId}`);

  await Promise.all([
    checkHighErrorRate(tenantId, userId),
    checkSlowResponseTime(tenantId, userId),
    checkRateLimitApproaching(tenantId, userId),
    checkApiDegradation(tenantId, userId),
  ]);
}
