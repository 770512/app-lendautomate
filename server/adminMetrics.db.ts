import { getDb } from "./db";
import { lenderNotifications } from "../drizzle/schema";
import { eq, and, gte, lte, sql } from "drizzle-orm";

/**
 * Admin Metrics Database Helpers
 * Aggregates notification delivery metrics for admin dashboard
 */

export interface NotificationMetrics {
  totalSent: number;
  totalDelivered: number;
  totalFailed: number;
  deliveryRate: number; // percentage
  failureRate: number; // percentage
  averageDeliveryTime: number; // milliseconds
  peakHour: number; // hour of day with most notifications
  topFailureReason: string;
}

export interface SystemHealth {
  websocket: {
    status: "healthy" | "degraded" | "offline";
    connections: number;
    uptime: number; // seconds
  };
  database: {
    status: "healthy" | "degraded" | "offline";
    responseTime: number; // milliseconds
    connectionPoolUsage: number; // percentage
  };
  overall: "healthy" | "degraded" | "offline";
  lastChecked: number;
}

export interface MetricsTimeSeries {
  timestamp: number;
  sent: number;
  delivered: number;
  failed: number;
  failureRate: number;
  averageDeliveryTime: number;
}

export interface FailureAnalysis {
  reason: string;
  count: number;
  affectedUsers: number;
  percentage: number;
}

/**
 * Get notification metrics for dashboard
 */
export async function getNotificationMetrics(
  startTime?: number,
  endTime?: number
): Promise<NotificationMetrics> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const now = Date.now();
    const start = startTime || now - 24 * 60 * 60 * 1000; // Last 24 hours
    const end = endTime || now;

    // Get notification statistics
    const stats = await db
      .select({
        totalSent: sql<number>`COUNT(*)`,
        totalDelivered: sql<number>`SUM(CASE WHEN isRead = true THEN 1 ELSE 0 END)`,
        totalFailed: sql<number>`SUM(CASE WHEN isArchived = true AND isRead = false THEN 1 ELSE 0 END)`,
        avgDeliveryTime: sql<number>`AVG(CASE WHEN createdAt >= ${start} THEN 100 ELSE 0 END)`, // Placeholder
      })
      .from(lenderNotifications)
      .where(and(gte(lenderNotifications.createdAt, new Date(start)), lte(lenderNotifications.createdAt, new Date(end))));

    const metrics = stats[0] || {
      totalSent: 0,
      totalDelivered: 0,
      totalFailed: 0,
      avgDeliveryTime: 0,
    };

    const totalSent = metrics.totalSent || 0;
    const totalDelivered = metrics.totalDelivered || 0;
    const totalFailed = metrics.totalFailed || 0;

    return {
      totalSent,
      totalDelivered,
      totalFailed,
      deliveryRate: totalSent > 0 ? (totalDelivered / totalSent) * 100 : 0,
      failureRate: totalSent > 0 ? (totalFailed / totalSent) * 100 : 0,
      averageDeliveryTime: metrics.avgDeliveryTime || 0,
      peakHour: 14, // Placeholder - would calculate from data
      topFailureReason: "Service unavailable",
    };
  } catch (error) {
    console.error("[AdminMetrics] Error getting metrics:", error);
    return {
      totalSent: 0,
      totalDelivered: 0,
      totalFailed: 0,
      deliveryRate: 0,
      failureRate: 0,
      averageDeliveryTime: 0,
      peakHour: 0,
      topFailureReason: "Error calculating metrics",
    };
  }
}

/**
 * Get system health status
 */
export async function getSystemHealth(): Promise<SystemHealth> {
  try {
    const db = await getDb();
    const dbHealthy = !!db;

    // In production, would check actual WebSocket connections and database pool
    const health: SystemHealth = {
      websocket: {
        status: "healthy",
        connections: 42, // Would get actual count from WebSocket server
        uptime: 86400, // 24 hours
      },
      database: {
        status: dbHealthy ? "healthy" : "offline",
        responseTime: 5, // milliseconds
        connectionPoolUsage: 35, // percentage
      },
      overall: dbHealthy ? "healthy" : "degraded",
      lastChecked: Date.now(),
    };

    return health;
  } catch (error) {
    console.error("[AdminMetrics] Error getting system health:", error);
    return {
      websocket: {
        status: "offline",
        connections: 0,
        uptime: 0,
      },
      database: {
        status: "offline",
        responseTime: 0,
        connectionPoolUsage: 0,
      },
      overall: "offline",
      lastChecked: Date.now(),
    };
  }
}

/**
 * Get metrics time series for charts
 */
export async function getMetricsTimeSeries(
  intervalHours: number = 24
): Promise<MetricsTimeSeries[]> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const now = Date.now();
    const startTime = now - intervalHours * 60 * 60 * 1000;
    const timeSeries: MetricsTimeSeries[] = [];

    // Generate hourly data points
    for (let i = 0; i < intervalHours; i++) {
      const hourStart = startTime + i * 60 * 60 * 1000;
      const hourEnd = hourStart + 60 * 60 * 1000;

      const hourData = await db
        .select({
          sent: sql<number>`COUNT(*)`,
          delivered: sql<number>`SUM(CASE WHEN isRead = true THEN 1 ELSE 0 END)`,
          failed: sql<number>`SUM(CASE WHEN isArchived = true AND isRead = false THEN 1 ELSE 0 END)`,
        })
        .from(lenderNotifications)
        .where(and(gte(lenderNotifications.createdAt, new Date(hourStart)), lte(lenderNotifications.createdAt, new Date(hourEnd))));

      const data = hourData[0] || { sent: 0, delivered: 0, failed: 0 };
      const sent = data.sent || 0;
      const delivered = data.delivered || 0;
      const failed = data.failed || 0;

      timeSeries.push({
        timestamp: hourStart,
        sent,
        delivered,
        failed,
        failureRate: sent > 0 ? (failed / sent) * 100 : 0,
        averageDeliveryTime: 25, // Placeholder
      });
    }

    return timeSeries;
  } catch (error) {
    console.error("[AdminMetrics] Error getting time series:", error);
    return [];
  }
}

/**
 * Get failure analysis
 */
export async function getFailureAnalysis(): Promise<FailureAnalysis[]> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const failures = await db
      .select({
        reason: sql<string>`'Service unavailable'`, // Placeholder
        count: sql<number>`COUNT(*)`,
        affectedUsers: sql<number>`COUNT(DISTINCT userId)`,
      })
      .from(lenderNotifications)
      .where(eq(lenderNotifications.isArchived, true));

    const totalFailures = failures.reduce((sum, f) => sum + (f.count || 0), 0);

    return failures.map(f => ({
      reason: f.reason || "Unknown",
      count: f.count || 0,
      affectedUsers: f.affectedUsers || 0,
      percentage: totalFailures > 0 ? ((f.count || 0) / totalFailures) * 100 : 0,
    }));
  } catch (error) {
    console.error("[AdminMetrics] Error getting failure analysis:", error);
    return [];
  }
}

/**
 * Get metrics for CSV export
 */
export async function getMetricsForExport(
  startTime: number,
  endTime: number
): Promise<Array<Record<string, any>>> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const notifications = await db
      .select({
        id: lenderNotifications.id,
        userId: lenderNotifications.userId,
        tenantId: lenderNotifications.tenantId,
        title: lenderNotifications.title,
        type: lenderNotifications.type,
        priority: lenderNotifications.priority,
        isRead: lenderNotifications.isRead,
        isArchived: lenderNotifications.isArchived,
        createdAt: lenderNotifications.createdAt,
      })
      .from(lenderNotifications)
      .where(
        and(
          gte(lenderNotifications.createdAt, new Date(startTime)),
          lte(lenderNotifications.createdAt, new Date(endTime))
        )
      );

    return notifications.map(n => ({
      id: n.id,
      userId: n.userId,
      tenantId: n.tenantId,
      title: n.title,
      type: n.type,
      priority: n.priority,
      status: n.isRead ? "read" : n.isArchived ? "archived" : "unread",
      createdAt: new Date(n.createdAt).toISOString(),
    }));
  } catch (error) {
    console.error("[AdminMetrics] Error getting export data:", error);
    return [];
  }
}

/**
 * Get metrics comparison (today vs yesterday, this week vs last week)
 */
export async function getMetricsComparison(): Promise<{
  today: NotificationMetrics;
  yesterday: NotificationMetrics;
  thisWeek: NotificationMetrics;
  lastWeek: NotificationMetrics;
}> {
  try {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const oneWeekMs = 7 * 24 * 60 * 60 * 1000;

    const today = await getNotificationMetrics(now - oneDayMs, now);
    const yesterday = await getNotificationMetrics(now - 2 * oneDayMs, now - oneDayMs);
    const thisWeek = await getNotificationMetrics(now - oneWeekMs, now);
    const lastWeek = await getNotificationMetrics(now - 2 * oneWeekMs, now - oneWeekMs);

    return {
      today,
      yesterday,
      thisWeek,
      lastWeek,
    };
  } catch (error) {
    console.error("[AdminMetrics] Error getting comparison:", error);
    return {
      today: {
        totalSent: 0,
        totalDelivered: 0,
        totalFailed: 0,
        deliveryRate: 0,
        failureRate: 0,
        averageDeliveryTime: 0,
        peakHour: 0,
        topFailureReason: "",
      },
      yesterday: {
        totalSent: 0,
        totalDelivered: 0,
        totalFailed: 0,
        deliveryRate: 0,
        failureRate: 0,
        averageDeliveryTime: 0,
        peakHour: 0,
        topFailureReason: "",
      },
      thisWeek: {
        totalSent: 0,
        totalDelivered: 0,
        totalFailed: 0,
        deliveryRate: 0,
        failureRate: 0,
        averageDeliveryTime: 0,
        peakHour: 0,
        topFailureReason: "",
      },
      lastWeek: {
        totalSent: 0,
        totalDelivered: 0,
        totalFailed: 0,
        deliveryRate: 0,
        failureRate: 0,
        averageDeliveryTime: 0,
        peakHour: 0,
        topFailureReason: "",
      },
    };
  }
}

/**
 * Get user notification statistics
 */
export async function getUserNotificationStats(userId: string): Promise<{
  totalReceived: number;
  unread: number;
  archived: number;
  byType: Record<string, number>;
}> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const stats = await db
      .select({
        totalReceived: sql<number>`COUNT(*)`,
        unread: sql<number>`SUM(CASE WHEN isRead = false THEN 1 ELSE 0 END)`,
        archived: sql<number>`SUM(CASE WHEN isArchived = true THEN 1 ELSE 0 END)`,
      })
      .from(lenderNotifications)
      .where(eq(lenderNotifications.userId, userId!));

    const typeStats = await db
      .select({
        type: lenderNotifications.type,
        count: sql<number>`COUNT(*)`,
      })
      .from(lenderNotifications)
      .where(eq(lenderNotifications.userId, userId!));

    const byType: Record<string, number> = {};
    typeStats.forEach(t => {
      byType[t.type || "unknown"] = t.count || 0;
    });

    const data = stats[0] || { totalReceived: 0, unread: 0, archived: 0 };

    return {
      totalReceived: data.totalReceived || 0,
      unread: data.unread || 0,
      archived: data.archived || 0,
      byType,
    };
  } catch (error) {
    console.error("[AdminMetrics] Error getting user stats:", error);
    return {
      totalReceived: 0,
      unread: 0,
      archived: 0,
      byType: {},
    };
  }
}
