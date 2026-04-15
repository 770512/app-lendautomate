import { db, requireDb } from "../db";
import { apiUsageLogs } from "../../drizzle/schema";
import { gte, and, sql } from "drizzle-orm";
import { createAlert } from "../alerts";
import {
  getSLAThresholds,
  getMonitoringConfig,
  determineAlertSeverity,
  getAlertRouting,
  AlertSeverity,
  MONITORING_METRICS,
} from "../config/productionMonitoring";
import { notifyOwner } from "../_core/notification";

/**
 * Production Monitoring Service
 * Monitors SLA compliance and triggers alerts based on thresholds
 */

export interface MetricSnapshot {
  timestamp: Date;
  metric: string;
  value: number;
  unit: string;
  severity: AlertSeverity;
  threshold: number;
}

export interface SLAViolation {
  metric: string;
  currentValue: number;
  threshold: number;
  severity: AlertSeverity;
  message: string;
  timestamp: Date;
}

/**
 * Calculate error rate for a time window
 */
export async function calculateErrorRate(
  tenantId: number,
  windowMinutes: number = 5
): Promise<number> {
  try {
    const startTime = new Date(Date.now() - windowMinutes * 60 * 1000);

    const logs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          sql`${apiUsageLogs.tenantId} = ${tenantId}`,
          gte(apiUsageLogs.timestamp, startTime)
        )
      );

    if (logs.length === 0) {
      return 0;
    }

    const errorCount = logs.filter((l: any) => l.statusCode && l.statusCode >= 400).length;
    return (errorCount / logs.length) * 100;
  } catch (error) {
    console.error(`[ProductionMonitoring] Error calculating error rate: ${error}`);
    return 0;
  }
}

/**
 * Calculate response time percentile
 */
export async function calculateResponseTimePercentile(
  tenantId: number,
  percentile: number = 95,
  windowMinutes: number = 5
): Promise<number> {
  try {
    const startTime = new Date(Date.now() - windowMinutes * 60 * 1000);

    const logs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          sql`${apiUsageLogs.tenantId} = ${tenantId}`,
          gte(apiUsageLogs.timestamp, startTime)
        )
      );

    if (logs.length === 0) {
      return 0;
    }

    const responseTimes = logs
      .map((l: any) => l.responseTime || 0)
      .sort((a: any, b: any) => a - b);

    const index = Math.ceil((percentile / 100) * responseTimes.length) - 1;
    return responseTimes[Math.max(0, index)] || 0;
  } catch (error) {
    console.error(`[ProductionMonitoring] Error calculating response time percentile: ${error}`);
    return 0;
  }
}

/**
 * Calculate API availability
 */
export async function calculateApiAvailability(
  tenantId: number,
  windowMinutes: number = 5
): Promise<number> {
  try {
    const startTime = new Date(Date.now() - windowMinutes * 60 * 1000);

    const logs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          sql`${apiUsageLogs.tenantId} = ${tenantId}`,
          gte(apiUsageLogs.timestamp, startTime)
        )
      );

    if (logs.length === 0) {
      return 100;
    }

    const successCount = logs.filter((l: any) => l.statusCode && l.statusCode < 400).length;
    return (successCount / logs.length) * 100;
  } catch (error) {
    console.error(`[ProductionMonitoring] Error calculating availability: ${error}`);
    return 100;
  }
}

/**
 * Check SLA compliance for a metric
 */
export async function checkSLACompliance(
  tenantId: number,
  userId: number,
  metric: string,
  environment: string = "production"
): Promise<SLAViolation | null> {
  try {
    const thresholds = getSLAThresholds(environment);
    const threshold = thresholds.find((t) => t.metric === metric);

    if (!threshold) {
      console.warn(`[ProductionMonitoring] Unknown metric: ${metric}`);
      return null;
    }

    let currentValue = 0;

    // Calculate metric value
    switch (metric) {
      case MONITORING_METRICS.ERROR_RATE:
        currentValue = await calculateErrorRate(tenantId, 5);
        break;

      case MONITORING_METRICS.RESPONSE_TIME_P95:
        currentValue = await calculateResponseTimePercentile(tenantId, 95, 5);
        break;

      case MONITORING_METRICS.RESPONSE_TIME_P99:
        currentValue = await calculateResponseTimePercentile(tenantId, 99, 5);
        break;

      case MONITORING_METRICS.API_AVAILABILITY:
        currentValue = await calculateApiAvailability(tenantId, 5);
        break;

      default:
        return null;
    }

    // Determine if violation exists
    const isInverse = [
      MONITORING_METRICS.API_AVAILABILITY,
      MONITORING_METRICS.CACHE_HIT_RATE,
    ].includes(metric);

    let isViolation = false;

    if (isInverse) {
      // For metrics where lower is worse
      isViolation = currentValue <= threshold.critical;
    } else {
      // For metrics where higher is worse
      isViolation = currentValue >= threshold.critical;
    }

    if (!isViolation) {
      return null;
    }

    // Determine severity
    const severity = determineAlertSeverity(
      currentValue,
      threshold.warning,
      threshold.critical,
      isInverse
    );

    const violation: SLAViolation = {
      metric,
      currentValue: Math.round(currentValue * 100) / 100,
      threshold: threshold.critical,
      severity,
      message: `${threshold.name} SLA violation: ${currentValue.toFixed(2)}${threshold.unit} (threshold: ${threshold.critical}${threshold.unit})`,
      timestamp: new Date(),
    };

    // Create alert
    await createAlert(
      tenantId,
      userId,
      "sla_violation",
      severity === AlertSeverity.CRITICAL ? "critical" : "high",
      `SLA Violation: ${threshold.name}`,
      violation.message
    );

    // Notify owner for critical violations
    if (severity === AlertSeverity.CRITICAL) {
      await notifyOwner({
        title: `Critical SLA Violation: ${threshold.name}`,
        content: violation.message,
      });
    }

    return violation;
  } catch (error) {
    console.error(`[ProductionMonitoring] Error checking SLA compliance: ${error}`);
    return null;
  }
}

/**
 * Check all SLA metrics
 */
export async function checkAllSLACompliance(
  tenantId: number,
  userId: number,
  environment: string = "production"
): Promise<SLAViolation[]> {
  const violations: SLAViolation[] = [];

  try {
    const thresholds = getSLAThresholds(environment);

    for (const threshold of thresholds) {
      const violation = await checkSLACompliance(tenantId, userId, threshold.metric, environment);

      if (violation) {
        violations.push(violation);
      }
    }

    return violations;
  } catch (error) {
    console.error(`[ProductionMonitoring] Error checking all SLA compliance: ${error}`);
    return violations;
  }
}

/**
 * Get metric snapshot
 */
export async function getMetricSnapshot(
  tenantId: number,
  metric: string,
  environment: string = "production"
): Promise<MetricSnapshot | null> {
  try {
    const thresholds = getSLAThresholds(environment);
    const threshold = thresholds.find((t) => t.metric === metric);

    if (!threshold) {
      return null;
    }

    let value = 0;

    switch (metric) {
      case MONITORING_METRICS.ERROR_RATE:
        value = await calculateErrorRate(tenantId, 5);
        break;

      case MONITORING_METRICS.RESPONSE_TIME_P95:
        value = await calculateResponseTimePercentile(tenantId, 95, 5);
        break;

      case MONITORING_METRICS.RESPONSE_TIME_P99:
        value = await calculateResponseTimePercentile(tenantId, 99, 5);
        break;

      case MONITORING_METRICS.API_AVAILABILITY:
        value = await calculateApiAvailability(tenantId, 5);
        break;

      default:
        return null;
    }

    const isInverse = [
      MONITORING_METRICS.API_AVAILABILITY,
      MONITORING_METRICS.CACHE_HIT_RATE,
    ].includes(metric);

    const severity = determineAlertSeverity(
      value,
      threshold.warning,
      threshold.critical,
      isInverse
    );

    return {
      timestamp: new Date(),
      metric,
      value: Math.round(value * 100) / 100,
      unit: threshold.unit,
      severity,
      threshold: threshold.critical,
    };
  } catch (error) {
    console.error(`[ProductionMonitoring] Error getting metric snapshot: ${error}`);
    return null;
  }
}

/**
 * Get all metric snapshots
 */
export async function getAllMetricSnapshots(
  tenantId: number,
  environment: string = "production"
): Promise<MetricSnapshot[]> {
  const snapshots: MetricSnapshot[] = [];

  try {
    const thresholds = getSLAThresholds(environment);

    for (const threshold of thresholds) {
      const snapshot = await getMetricSnapshot(tenantId, threshold.metric, environment);

      if (snapshot) {
        snapshots.push(snapshot);
      }
    }

    return snapshots;
  } catch (error) {
    console.error(`[ProductionMonitoring] Error getting all metric snapshots: ${error}`);
    return snapshots;
  }
}

/**
 * Generate SLA compliance report
 */
export async function generateSLAComplianceReport(
  tenantId: number,
  environment: string = "production"
): Promise<{
  timestamp: Date;
  environment: string;
  metrics: MetricSnapshot[];
  violations: SLAViolation[];
  overallCompliance: number;
}> {
  try {
    const metrics = await getAllMetricSnapshots(tenantId, environment);
    const violations = await checkAllSLACompliance(tenantId, 1, environment);

    const compliantMetrics = metrics.filter((m) => m.severity === AlertSeverity.INFO).length;
    const overallCompliance = (compliantMetrics / metrics.length) * 100;

    return {
      timestamp: new Date(),
      environment,
      metrics,
      violations,
      overallCompliance: Math.round(overallCompliance * 100) / 100,
    };
  } catch (error) {
    console.error(`[ProductionMonitoring] Error generating SLA report: ${error}`);
    return {
      timestamp: new Date(),
      environment,
      metrics: [],
      violations: [],
      overallCompliance: 0,
    };
  }
}
