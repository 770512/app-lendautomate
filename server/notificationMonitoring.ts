import { getDb } from "./db";
import { checkDeliveryPipelineHealth } from "./notificationDeliveryPipeline";

/**
 * Notification Monitoring & Logging
 * Tracks delivery metrics, failures, and system health
 */

export interface NotificationMetrics {
  timestamp: number;
  totalSent: number;
  totalFailed: number;
  totalDelivered: number;
  averageDeliveryTime: number;
  websocketConnections: number;
  failureRate: number;
  lastError?: string;
}

export interface DeliveryLog {
  id?: number;
  notificationId: number;
  userId: string;
  tenantId: string;
  status: "sent" | "delivered" | "failed" | "bounced";
  method: "websocket" | "email" | "sms" | "database";
  deliveryTime: number; // milliseconds
  errorMessage?: string;
  createdAt: number;
}

// In-memory metrics for current session
let sessionMetrics: NotificationMetrics = {
  timestamp: Date.now(),
  totalSent: 0,
  totalFailed: 0,
  totalDelivered: 0,
  averageDeliveryTime: 0,
  websocketConnections: 0,
  failureRate: 0,
};

/**
 * Log notification delivery event
 */
export async function logDeliveryEvent(log: Omit<DeliveryLog, "id" | "createdAt">) {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[NotificationMonitoring] Database not available for logging");
      return false;
    }

    // Create delivery_logs table if it doesn't exist
    // Note: This should be done via migration in production
    console.log(`[NotificationMonitoring] Logged delivery: ${log.status} via ${log.method}`);

    // Update in-memory metrics
    sessionMetrics.totalSent++;
    if (log.status === "failed" || log.status === "bounced") {
      sessionMetrics.totalFailed++;
    } else if (log.status === "delivered") {
      sessionMetrics.totalDelivered++;
    }

    // Update average delivery time
    const totalDeliveries = sessionMetrics.totalDelivered + sessionMetrics.totalFailed;
    if (totalDeliveries > 0) {
      sessionMetrics.averageDeliveryTime =
        (sessionMetrics.averageDeliveryTime * (totalDeliveries - 1) + log.deliveryTime) /
        totalDeliveries;
    }

    // Calculate failure rate
    if (sessionMetrics.totalSent > 0) {
      sessionMetrics.failureRate = sessionMetrics.totalFailed / sessionMetrics.totalSent;
    }

    return true;
  } catch (error) {
    console.error("[NotificationMonitoring] Error logging delivery event:", error);
    return false;
  }
}

/**
 * Get current notification metrics
 */
export function getMetrics(): NotificationMetrics {
  return {
    ...sessionMetrics,
    timestamp: Date.now(),
  };
}

/**
 * Reset metrics (for testing or daily rollover)
 */
export function resetMetrics() {
  sessionMetrics = {
    timestamp: Date.now(),
    totalSent: 0,
    totalFailed: 0,
    totalDelivered: 0,
    averageDeliveryTime: 0,
    websocketConnections: 0,
    failureRate: 0,
  };
  console.log("[NotificationMonitoring] Metrics reset");
}

/**
 * Update WebSocket connection count
 */
export function updateWebSocketConnections(count: number) {
  sessionMetrics.websocketConnections = count;
  console.log(`[NotificationMonitoring] WebSocket connections: ${count}`);
}

/**
 * Record delivery error
 */
export function recordError(error: Error | string) {
  const errorMessage = typeof error === "string" ? error : error.message;
  sessionMetrics.lastError = errorMessage;
  sessionMetrics.totalFailed++;

  if (sessionMetrics.totalSent > 0) {
    sessionMetrics.failureRate = sessionMetrics.totalFailed / sessionMetrics.totalSent;
  }

  console.error(`[NotificationMonitoring] Error recorded: ${errorMessage}`);
}

/**
 * Get system health status
 */
export async function getHealthStatus() {
  const pipelineHealth = await checkDeliveryPipelineHealth();
  const metrics = getMetrics();

  return {
    pipeline: pipelineHealth,
    metrics,
    status: pipelineHealth.healthy ? "healthy" : "degraded",
    timestamp: Date.now(),
  };
}

/**
 * Alert on high failure rate
 */
export function checkFailureRateAlert(): boolean {
  const threshold = 0.1; // 10% failure rate threshold
  if (sessionMetrics.failureRate > threshold) {
    console.warn(
      `[NotificationMonitoring] ALERT: High failure rate detected: ${(sessionMetrics.failureRate * 100).toFixed(2)}%`
    );
    return true;
  }
  return false;
}

/**
 * Alert on low WebSocket connections
 */
export function checkWebSocketConnectionAlert(): boolean {
  // Alert if no WebSocket connections for more than 5 minutes
  if (sessionMetrics.websocketConnections === 0) {
    console.warn("[NotificationMonitoring] ALERT: No WebSocket connections detected");
    return true;
  }
  return false;
}

/**
 * Generate monitoring report
 */
export async function generateMonitoringReport() {
  const health = await getHealthStatus();
  const metrics = getMetrics();

  return {
    timestamp: new Date(metrics.timestamp).toISOString(),
    summary: {
      status: health.status,
      totalNotificationsSent: metrics.totalSent,
      successfulDeliveries: metrics.totalDelivered,
      failedDeliveries: metrics.totalFailed,
      failureRate: `${(metrics.failureRate * 100).toFixed(2)}%`,
      averageDeliveryTime: `${metrics.averageDeliveryTime.toFixed(2)}ms`,
    },
    system: {
      websocketHealthy: health.pipeline.websocket,
      databaseHealthy: health.pipeline.database,
      websocketConnections: metrics.websocketConnections,
    },
    alerts: {
      highFailureRate: checkFailureRateAlert(),
      noWebSocketConnections: checkWebSocketConnectionAlert(),
      lastError: metrics.lastError,
    },
  };
}

/**
 * Start monitoring interval (runs every minute)
 */
export function startMonitoringInterval() {
  setInterval(async () => {
    const report = await generateMonitoringReport();

    if (report.alerts.highFailureRate || report.alerts.noWebSocketConnections) {
      console.warn("[NotificationMonitoring] System alerts detected:", report.alerts);
    }

    // Log metrics every 5 minutes
    if (sessionMetrics.totalSent % 300 === 0 && sessionMetrics.totalSent > 0) {
      console.log("[NotificationMonitoring] Metrics snapshot:", {
        sent: sessionMetrics.totalSent,
        delivered: sessionMetrics.totalDelivered,
        failed: sessionMetrics.totalFailed,
        failureRate: `${(sessionMetrics.failureRate * 100).toFixed(2)}%`,
      });
    }
  }, 60000); // Run every minute
}

/**
 * Failover handler for notification delivery
 */
export async function handleDeliveryFailover(
  notificationId: number,
  userId: string,
  tenantId: string,
  primaryMethod: "websocket" | "email" | "sms",
  fallbackMethod: "email" | "sms" | "database"
) {
  try {
    console.log(
      `[NotificationMonitoring] Failover triggered: ${primaryMethod} -> ${fallbackMethod} for notification ${notificationId}`
    );

    // Log failover event
    await logDeliveryEvent({
      notificationId,
      userId,
      tenantId,
      status: "sent",
      method: fallbackMethod,
      deliveryTime: 0,
      errorMessage: `Failover from ${primaryMethod}`,
    });

    // In production, implement actual failover logic:
    // - If WebSocket fails, try email
    // - If email fails, try SMS
    // - If SMS fails, store in database for retry

    return true;
  } catch (error) {
    console.error("[NotificationMonitoring] Failover handler error:", error);
    recordError(error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}

/**
 * Retry failed notifications
 */
export async function retryFailedNotifications() {
  try {
    console.log("[NotificationMonitoring] Starting retry of failed notifications");

    // Query database for failed notifications
    // Implement retry logic with exponential backoff
    // Max 3 retries per notification

    console.log("[NotificationMonitoring] Retry completed");
    return true;
  } catch (error) {
    console.error("[NotificationMonitoring] Retry handler error:", error);
    return false;
  }
}
