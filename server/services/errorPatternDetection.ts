import { db, requireDb } from "../db";
import { apiUsageLogs } from "../../drizzle/schema";
import { eq, and, gte, desc, sql } from "drizzle-orm";
import { createAlert } from "../alerts";

/**
 * Error pattern detection using statistical analysis
 * Identifies anomalies and patterns in API errors
 */

interface ErrorPattern {
  endpoint: string;
  method: string;
  errorCode: number;
  frequency: number;
  lastOccurrence: Date;
  trend: "increasing" | "decreasing" | "stable";
  severity: "low" | "medium" | "high" | "critical";
  affectedUsers: number;
  avgResponseTime: number;
}

interface AnomalyDetection {
  type: "error_rate_spike" | "response_time_spike" | "error_pattern" | "endpoint_failure";
  severity: "warning" | "critical";
  description: string;
  affectedEndpoint?: string;
  currentValue: number;
  expectedValue: number;
  deviation: number; // percentage
  timestamp: Date;
}

/**
 * Calculate moving average for time series data
 */
function calculateMovingAverage(values: number[], windowSize: number = 5): number[] {
  const result: number[] = [];

  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - windowSize + 1);
    const window = values.slice(start, i + 1);
    const avg = window.reduce((a, b) => a + b, 0) / window.length;
    result.push(avg);
  }

  return result;
}

/**
 * Calculate standard deviation
 */
function calculateStdDev(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squareDiffs = values.map((v) => Math.pow(v - mean, 2));
  const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(avgSquareDiff);
}

/**
 * Detect error rate anomalies
 */
export async function detectErrorRateAnomalies(
  tenantId: number,
  userId: number,
  timeWindowMinutes: number = 60
): Promise<AnomalyDetection[]> {
  const anomalies: AnomalyDetection[] = [];

  try {
    const startTime = new Date(Date.now() - timeWindowMinutes * 60 * 1000);

    // Get error logs from the time window
    const logs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.tenantId, tenantId),
          gte(apiUsageLogs.timestamp, startTime)
        )
      )
      .orderBy(apiUsageLogs.timestamp);

    if (logs.length === 0) {
      return anomalies;
    }

    // Calculate error rate
    const totalRequests = logs.length;
    const errorCount = logs.filter((l: any) => l.statusCode && l.statusCode >= 400).length;
    const currentErrorRate = (errorCount / totalRequests) * 100;

    // Get historical error rate (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const historicalLogs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.tenantId, tenantId),
          gte(apiUsageLogs.timestamp, sevenDaysAgo)
        )
      );

    const historicalErrorRate =
      (historicalLogs.filter((l: any) => l.statusCode && l.statusCode >= 400).length /
        historicalLogs.length) *
      100;

    // Detect spike (error rate > 2x historical average)
    if (currentErrorRate > historicalErrorRate * 2) {
      anomalies.push({
        type: "error_rate_spike",
        severity: currentErrorRate > 20 ? "critical" : "warning",
        description: `Error rate spike detected: ${currentErrorRate.toFixed(2)}% (historical: ${historicalErrorRate.toFixed(2)}%)`,
        currentValue: currentErrorRate,
        expectedValue: historicalErrorRate,
        deviation: ((currentErrorRate - historicalErrorRate) / historicalErrorRate) * 100,
        timestamp: new Date(),
      });

      // Create alert
      await createAlert(
        tenantId,
        userId,
        "error_rate",
        currentErrorRate > 20 ? "critical" : "high",
        "Error Rate Spike Detected",
        `Your API error rate has spiked to ${currentErrorRate.toFixed(2)}% in the last ${timeWindowMinutes} minutes`
      );
    }

    return anomalies;
  } catch (error) {
    console.error(`[ErrorDetection] Error detecting error rate anomalies: ${error}`);
    return anomalies;
  }
}

/**
 * Detect response time anomalies
 */
export async function detectResponseTimeAnomalies(
  tenantId: number,
  userId: number,
  timeWindowMinutes: number = 60
): Promise<AnomalyDetection[]> {
  const anomalies: AnomalyDetection[] = [];

  try {
    const startTime = new Date(Date.now() - timeWindowMinutes * 60 * 1000);

    // Get logs from time window
    const logs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.tenantId, tenantId),
          gte(apiUsageLogs.timestamp, startTime)
        )
      );

    if (logs.length === 0) {
      return anomalies;
    }

    const responseTimes = logs.map((l: any) => l.responseTime || 0);
    const currentAvgResponseTime =
      responseTimes.reduce((a: any, b: any) => a + b, 0) / responseTimes.length;

    // Get historical response time (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const historicalLogs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.tenantId, tenantId),
          gte(apiUsageLogs.timestamp, sevenDaysAgo)
        )
      );

    const historicalResponseTimes = historicalLogs.map((l: any) => l.responseTime || 0);
    const historicalAvgResponseTime =
      historicalResponseTimes.reduce((a: any, b: any) => a + b, 0) / historicalResponseTimes.length;

    // Detect spike (response time > 1.5x historical average)
    if (currentAvgResponseTime > historicalAvgResponseTime * 1.5) {
      anomalies.push({
        type: "response_time_spike",
        severity: currentAvgResponseTime > 5000 ? "critical" : "warning",
        description: `Response time spike detected: ${currentAvgResponseTime.toFixed(0)}ms (historical: ${historicalAvgResponseTime.toFixed(0)}ms)`,
        currentValue: currentAvgResponseTime,
        expectedValue: historicalAvgResponseTime,
        deviation:
          ((currentAvgResponseTime - historicalAvgResponseTime) / historicalAvgResponseTime) *
          100,
        timestamp: new Date(),
      });

      // Create alert
      await createAlert(
        tenantId,
        userId,
        "response_time",
        currentAvgResponseTime > 5000 ? "critical" : "high",
        "Response Time Spike Detected",
        `Your API average response time has increased to ${currentAvgResponseTime.toFixed(0)}ms`
      );
    }

    return anomalies;
  } catch (error) {
    console.error(`[ErrorDetection] Error detecting response time anomalies: ${error}`);
    return anomalies;
  }
}

/**
 * Detect error patterns (recurring errors)
 */
export async function detectErrorPatterns(
  tenantId: number,
  userId: number,
  minFrequency: number = 5
): Promise<ErrorPattern[]> {
  const patterns: ErrorPattern[] = [];

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Get error logs from last 7 days
    const errorLogs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.tenantId, tenantId),
          gte(apiUsageLogs.timestamp, sevenDaysAgo),
          sql`${apiUsageLogs.statusCode} >= 400`
        )
      )
      .orderBy(desc(apiUsageLogs.timestamp));

    // Group errors by endpoint and error code
    const errorGroups = new Map<string, any[]>();

    for (const log of errorLogs) {
      const key = `${log.endpoint}:${log.method}:${log.statusCode}`;

      if (!errorGroups.has(key)) {
        errorGroups.set(key, []);
      }

      errorGroups.get(key)!.push(log);
    }

    // Analyze patterns
    for (const [key, logs] of errorGroups.entries()) {
      if (logs.length >= minFrequency) {
        const [endpoint, method, statusCode] = key.split(":");
        const responseTimes = logs.map((l) => l.responseTime || 0);
        const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;

        // Determine trend
        const firstHalf = logs.slice(0, Math.floor(logs.length / 2));
        const secondHalf = logs.slice(Math.floor(logs.length / 2));
        const trend =
          secondHalf.length > firstHalf.length
            ? "increasing"
            : secondHalf.length < firstHalf.length
              ? "decreasing"
              : "stable";

        // Determine severity
        let severity: "low" | "medium" | "high" | "critical" = "low";
        if (logs.length > 50) severity = "critical";
        else if (logs.length > 20) severity = "high";
        else if (logs.length > 10) severity = "medium";

        patterns.push({
          endpoint,
          method,
          errorCode: parseInt(statusCode),
          frequency: logs.length,
          lastOccurrence: logs[0].timestamp,
          trend,
          severity,
          affectedUsers: new Set(logs.map((l) => l.userId)).size,
          avgResponseTime,
        });

        // Create alert if critical
        if (severity === "critical") {
          await createAlert(
            tenantId,
            userId,
            "error_pattern",
            "critical",
            `Recurring Error Pattern: ${endpoint}`,
            `Endpoint ${endpoint} has returned ${statusCode} errors ${logs.length} times in the last 7 days`
          );
        }
      }
    }

    return patterns.sort((a, b) => b.frequency - a.frequency);
  } catch (error) {
    console.error(`[ErrorDetection] Error detecting error patterns: ${error}`);
    return patterns;
  }
}

/**
 * Detect endpoint failures
 */
export async function detectEndpointFailures(
  tenantId: number,
  userId: number,
  failureThreshold: number = 0.5 // 50% error rate
): Promise<AnomalyDetection[]> {
  const anomalies: AnomalyDetection[] = [];

  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    // Get logs from last hour
    const logs = await db
      .select()
      .from(apiUsageLogs)
      .where(
        and(
          eq(apiUsageLogs.tenantId, tenantId),
          gte(apiUsageLogs.timestamp, oneHourAgo)
        )
      );

    // Group by endpoint
    const endpointStats = new Map<string, { total: number; errors: number }>();

    for (const log of logs) {
      const key = `${log.endpoint}:${log.method}`;

      if (!endpointStats.has(key)) {
        endpointStats.set(key, { total: 0, errors: 0 });
      }

      const stats = endpointStats.get(key)!;
      stats.total++;

      if (log.statusCode && log.statusCode >= 400) {
        stats.errors++;
      }
    }

    // Detect failures
    for (const [endpoint, stats] of endpointStats.entries()) {
      const errorRate = stats.errors / stats.total;

      if (errorRate >= failureThreshold && stats.total >= 10) {
        anomalies.push({
          type: "endpoint_failure",
          severity: errorRate >= 0.9 ? "critical" : "warning",
          description: `Endpoint ${endpoint} is failing at ${(errorRate * 100).toFixed(2)}% rate`,
          affectedEndpoint: endpoint,
          currentValue: errorRate * 100,
          expectedValue: 5, // Expected error rate 5%
          deviation: ((errorRate - 0.05) / 0.05) * 100,
          timestamp: new Date(),
        });

        // Create alert
        await createAlert(
          tenantId,
          userId,
          "endpoint_failure",
          errorRate >= 0.9 ? "critical" : "high",
          `Endpoint Failure: ${endpoint}`,
          `Endpoint ${endpoint} is experiencing ${(errorRate * 100).toFixed(2)}% error rate`
        );
      }
    }

    return anomalies;
  } catch (error) {
    console.error(`[ErrorDetection] Error detecting endpoint failures: ${error}`);
    return anomalies;
  }
}

/**
 * Run all anomaly detection checks
 */
export async function runAllAnomalyDetections(
  tenantId: number,
  userId: number
): Promise<{
  errorRateAnomalies: AnomalyDetection[];
  responseTimeAnomalies: AnomalyDetection[];
  errorPatterns: ErrorPattern[];
  endpointFailures: AnomalyDetection[];
}> {
  return {
    errorRateAnomalies: await detectErrorRateAnomalies(tenantId, userId),
    responseTimeAnomalies: await detectResponseTimeAnomalies(tenantId, userId),
    errorPatterns: await detectErrorPatterns(tenantId, userId),
    endpointFailures: await detectEndpointFailures(tenantId, userId),
  };
}
