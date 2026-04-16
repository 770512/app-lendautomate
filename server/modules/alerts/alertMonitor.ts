import { requireDb } from "../../db";
import { alertThresholds, alertLogs, alertSuppressions } from "../../../drizzle/schema";
import { and, eq, gt, lt } from "drizzle-orm";
import { logger } from "../../_core/logger";
import { analyticsCollector } from "../analytics/analyticsCollector";

export interface AlertCheckResult {
  triggered: boolean;
  alertType: string;
  severity: "info" | "warning" | "critical";
  metricName: string;
  metricValue: number;
  thresholdValue: number;
  message: string;
}

/**
 * Alert monitoring service
 * Checks analytics metrics against configured thresholds and triggers alerts
 */
export class AlertMonitor {
  /**
   * Check cache hit rate against threshold
   */
  static async checkCacheHitRate(tenantId: number): Promise<AlertCheckResult | null> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      // Get alert threshold configuration
      const config = await db.query.alertThresholds.findFirst({
        where: eq(alertThresholds.tenantId, tenantId),
      });

      if (!config || !config.cacheHitRateEnabled) {
        return null;
      }

      // Check if alert is suppressed
      const isSuppressed = await this.isAlertSuppressed(
        tenantId,
        "cache_hit_rate_low"
      );
      if (isSuppressed) {
        return null;
      }

      // Get current cache analytics
      const cacheAnalytics = analyticsCollector.getCacheAnalytics(60); // Last 60 minutes

      const hitRate = cacheAnalytics.hitRate;
      const threshold = parseFloat((config.cacheHitRateMin ?? 0).toString());

      if (hitRate < threshold) {
        const severity = hitRate < threshold * 0.8 ? "critical" : "warning";

        return {
          triggered: true,
          alertType: "cache_hit_rate_low",
          severity,
          metricName: "Cache Hit Rate",
          metricValue: hitRate,
          thresholdValue: threshold,
          message: `Cache hit rate is ${hitRate.toFixed(2)}%, below threshold of ${threshold}%`,
        };
      }

      return null;
    } catch (error) {
      logger.error("[AlertMonitor] Error checking cache hit rate:", error);
      return null;
    }
  }

  /**
   * Check response time P95 against threshold
   */
  static async checkResponseTimeP95(tenantId: number): Promise<AlertCheckResult | null> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      // Get alert threshold configuration
      const config = await db.query.alertThresholds.findFirst({
        where: eq(alertThresholds.tenantId, tenantId),
      });

      if (!config || !config.responseTimeEnabled) {
        return null;
      }

      // Check if alert is suppressed
      const isSuppressed = await this.isAlertSuppressed(
        tenantId,
        "response_time_high"
      );
      if (isSuppressed) {
        return null;
      }

      // Get current response time analytics
      const responseTimeAnalytics = analyticsCollector.getResponseTimeAnalytics();

      const p95 = responseTimeAnalytics.p95ResponseTime;
      const threshold = config.responseTimeP95Max;

      if (p95 > threshold!) {
        const severity = p95 > threshold! * 1.5 ? "critical" : "warning";

        return {
          triggered: true,
          alertType: "response_time_high",
          severity,
          metricName: "P95 Response Time",
          metricValue: p95,
          thresholdValue: threshold,
          message: `P95 response time is ${p95.toFixed(2)}ms, above threshold of ${threshold}ms`,
        };
      }

      return null;
    } catch (error) {
      logger.error("[AlertMonitor] Error checking response time P95:", error);
      return null;
    }
  }

  /**
   * Check slow requests against threshold
   */
  static async checkSlowRequests(tenantId: number): Promise<AlertCheckResult | null> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      // Get alert threshold configuration
      const config = await db.query.alertThresholds.findFirst({
        where: eq(alertThresholds.tenantId, tenantId),
      });

      if (!config || !config.slowRequestsEnabled) {
        return null;
      }

      // Check if alert is suppressed
      const isSuppressed = await this.isAlertSuppressed(
        tenantId,
        "slow_requests_high"
      );
      if (isSuppressed) {
        return null;
      }

      // Get current response time analytics
      const responseTimeAnalytics = analyticsCollector.getResponseTimeAnalytics();

      const slowRequests = responseTimeAnalytics.slowRequests;
      const threshold = config.slowRequestsMax;

      if (slowRequests > threshold!) {
        const severity = slowRequests > threshold! * 2 ? "critical" : "warning";

        return {
          triggered: true,
          alertType: "slow_requests_high",
          severity,
          metricName: "Slow Requests",
          metricValue: slowRequests,
          thresholdValue: threshold,
          message: `${slowRequests} slow requests detected, above threshold of ${threshold}`,
        };
      }

      return null;
    } catch (error) {
      logger.error("[AlertMonitor] Error checking slow requests:", error);
      return null;
    }
  }

  /**
   * Check if alert should be triggered (respects cooldown)
   */
  static async shouldTriggerAlert(
    tenantId: number,
    alertType: string
  ): Promise<boolean> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      // Get alert threshold configuration
      const config = await db.query.alertThresholds.findFirst({
        where: eq(alertThresholds.tenantId, tenantId),
      });

      if (!config) {
        return false;
      }

      const cooldownMinutes = config.alertCooldownMinutes;
      const cooldownTime = new Date(Date.now() - (cooldownMinutes ?? 0) * 60 * 1000);

      // Check if recent alert of same type exists
      const recentAlert = await db.query.alertLogs.findFirst({
        where: and(
          eq(alertLogs.tenantId, tenantId),
          eq(alertLogs.alertType, alertType as any),
          gt(alertLogs.createdAt, cooldownTime)
        ),
      });

      return !recentAlert;
    } catch (error) {
      logger.error("[AlertMonitor] Error checking alert cooldown:", error);
      return true; // Allow alert if check fails
    }
  }

  /**
   * Check if alert is suppressed
   */
  static async isAlertSuppressed(
    tenantId: number,
    alertType: string
  ): Promise<boolean> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      const now = new Date();

      const suppression = await db.query.alertSuppressions.findFirst({
        where: and(
          eq(alertSuppressions.tenantId, tenantId),
          eq(alertSuppressions.alertType, alertType as any),
          lt(alertSuppressions.startTime, now),
          gt(alertSuppressions.endTime, now)
        ),
      });

      return !!suppression;
    } catch (error) {
      logger.error("[AlertMonitor] Error checking alert suppression:", error);
      return false;
    }
  }

  /**
   * Log triggered alert
   */
  static async logAlert(
    tenantId: number,
    result: AlertCheckResult
  ): Promise<number> {
    try {
      const db = await requireDb();
      const [inserted] = await db.insert(alertLogs).values({
        tenantId,
        alertType: result.alertType as any,
        severity: result.severity,
        metricName: result.metricName,
        metricValue: result.metricValue.toString() as any,
        thresholdValue: result.thresholdValue.toString() as any,
        message: result.message,
        emailSent: false,
        createdAt: new Date(),
      });

      logger.info(
        `[AlertMonitor] Alert logged: ${result.alertType} for tenant ${tenantId}`
      );

      return inserted.insertId;
    } catch (error) {
      logger.error("[AlertMonitor] Error logging alert:", error);
      throw error;
    }
  }

  /**
   * Run all alert checks for a tenant
   */
  static async runAllChecks(tenantId: number): Promise<AlertCheckResult[]> {
    const results: AlertCheckResult[] = [];

    // Check cache hit rate
    const cacheHitRateAlert = await this.checkCacheHitRate(tenantId);
    if (cacheHitRateAlert) {
      const shouldTrigger = await this.shouldTriggerAlert(
        tenantId,
        "cache_hit_rate_low"
      );
      if (shouldTrigger) {
        results.push(cacheHitRateAlert);
      }
    }

    // Check response time P95
    const responseTimeAlert = await this.checkResponseTimeP95(tenantId);
    if (responseTimeAlert) {
      const shouldTrigger = await this.shouldTriggerAlert(
        tenantId,
        "response_time_high"
      );
      if (shouldTrigger) {
        results.push(responseTimeAlert);
      }
    }

    // Check slow requests
    const slowRequestsAlert = await this.checkSlowRequests(tenantId);
    if (slowRequestsAlert) {
      const shouldTrigger = await this.shouldTriggerAlert(
        tenantId,
        "slow_requests_high"
      );
      if (shouldTrigger) {
        results.push(slowRequestsAlert);
      }
    }

    return results;
  }

  /**
   * Get recent alerts for a tenant
   */
  static async getRecentAlerts(
    tenantId: number,
    limitMinutes: number = 1440
  ): Promise<any[]> {
    const db = await requireDb();
    try {
      const db = await requireDb();
      const cutoffTime = new Date(Date.now() - limitMinutes * 60 * 1000);

      const alerts = await db.query.alertLogs.findMany({
        where: and(
          eq(alertLogs.tenantId, tenantId),
          gt(alertLogs.createdAt, cutoffTime)
        ),
        orderBy: (logs: any) => [logs.createdAt],
        limit: 100,
      });

      return alerts;
    } catch (error) {
      logger.error("[AlertMonitor] Error retrieving recent alerts:", error);
      return [];
    }
  }

  /**
   * Get alert statistics
   */
  static async getAlertStats(tenantId: number): Promise<{
    totalAlerts: number;
    criticalAlerts: number;
    warningAlerts: number;
    infoAlerts: number;
    cacheHitRateAlerts: number;
    responseTimeAlerts: number;
    slowRequestsAlerts: number;
  }> {
    try {
      const db = await requireDb();
      const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // Last 24 hours

      const alerts = await db.query.alertLogs.findMany({
        where: and(
          eq(alertLogs.tenantId, tenantId),
          gt(alertLogs.createdAt, cutoffTime)
        ),
      });

      return {
        totalAlerts: alerts.length,
        criticalAlerts: alerts.filter((a: any) => a.severity === "critical").length,
        warningAlerts: alerts.filter((a: any) => a.severity === "warning").length,
        infoAlerts: alerts.filter((a: any) => a.severity === "info").length,
        cacheHitRateAlerts: alerts.filter(
          (a: any) => a.alertType === "cache_hit_rate_low"
        ).length,
        responseTimeAlerts: alerts.filter(
          (a: any) => a.alertType === "response_time_high"
        ).length,
        slowRequestsAlerts: alerts.filter(
          (a: any) => a.alertType === "slow_requests_high"
        ).length,
      };
    } catch (error) {
      logger.error("[AlertMonitor] Error getting alert statistics:", error);
      return {
        totalAlerts: 0,
        criticalAlerts: 0,
        warningAlerts: 0,
        infoAlerts: 0,
        cacheHitRateAlerts: 0,
        responseTimeAlerts: 0,
        slowRequestsAlerts: 0,
      };
    }
  }
}
