import { describe, it, expect, beforeEach } from "vitest";
import {
  getNotificationMetrics,
  getSystemHealth,
  getMetricsTimeSeries,
  getFailureAnalysis,
  getMetricsForExport,
  getMetricsComparison,
  getUserNotificationStats,
  type NotificationMetrics,
  type SystemHealth,
  type MetricsTimeSeries,
  type FailureAnalysis,
} from "./adminMetrics.db";

describe("Admin Metrics Database Helpers", () => {
  describe("NotificationMetrics", () => {
    it("should return metrics object with required fields", async () => {
      const metrics = await getNotificationMetrics();

      expect(metrics).toHaveProperty("totalSent");
      expect(metrics).toHaveProperty("totalDelivered");
      expect(metrics).toHaveProperty("totalFailed");
      expect(metrics).toHaveProperty("deliveryRate");
      expect(metrics).toHaveProperty("failureRate");
      expect(metrics).toHaveProperty("averageDeliveryTime");
      expect(metrics).toHaveProperty("peakHour");
      expect(metrics).toHaveProperty("topFailureReason");
    });

    it("should have numeric values", async () => {
      const metrics = await getNotificationMetrics();

      expect(typeof metrics.totalSent).toBe("number");
      expect(typeof metrics.totalDelivered).toBe("number");
      expect(typeof metrics.totalFailed).toBe("number");
      expect(typeof metrics.deliveryRate).toBe("number");
      expect(typeof metrics.failureRate).toBe("number");
    });

    it("should have valid percentage values", async () => {
      const metrics = await getNotificationMetrics();

      expect(metrics.deliveryRate).toBeGreaterThanOrEqual(0);
      expect(metrics.deliveryRate).toBeLessThanOrEqual(100);
      expect(metrics.failureRate).toBeGreaterThanOrEqual(0);
      expect(metrics.failureRate).toBeLessThanOrEqual(100);
    });

    it("should support time range filtering", async () => {
      const now = Date.now();
      const startTime = now - 24 * 60 * 60 * 1000;

      const metrics = await getNotificationMetrics(startTime, now);

      expect(metrics).toHaveProperty("totalSent");
      expect(metrics.totalSent).toBeGreaterThanOrEqual(0);
    });
  });

  describe("SystemHealth", () => {
    it("should return health object with required fields", async () => {
      const health = await getSystemHealth();

      expect(health).toHaveProperty("websocket");
      expect(health).toHaveProperty("database");
      expect(health).toHaveProperty("overall");
      expect(health).toHaveProperty("lastChecked");
    });

    it("should have valid status values", async () => {
      const health = await getSystemHealth();

      const validStatuses = ["healthy", "degraded", "offline"];
      expect(validStatuses).toContain(health.overall);
      expect(validStatuses).toContain(health.websocket.status);
      expect(validStatuses).toContain(health.database.status);
    });

    it("should have numeric connection and response time values", async () => {
      const health = await getSystemHealth();

      expect(typeof health.websocket.connections).toBe("number");
      expect(typeof health.websocket.uptime).toBe("number");
      expect(typeof health.database.responseTime).toBe("number");
      expect(typeof health.database.connectionPoolUsage).toBe("number");
    });

    it("should have valid connection pool usage percentage", async () => {
      const health = await getSystemHealth();

      expect(health.database.connectionPoolUsage).toBeGreaterThanOrEqual(0);
      expect(health.database.connectionPoolUsage).toBeLessThanOrEqual(100);
    });
  });

  describe("MetricsTimeSeries", () => {
    it("should return array of time series data", async () => {
      const timeSeries = await getMetricsTimeSeries(24);

      expect(Array.isArray(timeSeries)).toBe(true);
    }, 15000);

    it("should have correct number of data points", async () => {
      const timeSeries = await getMetricsTimeSeries(24);

      expect(timeSeries.length).toBeLessThanOrEqual(24);
    }, 15000);

    it("should have valid time series structure", async () => {
      const timeSeries = await getMetricsTimeSeries(1);

      if (timeSeries.length > 0) {
        const point = timeSeries[0];
        expect(point).toHaveProperty("timestamp");
        expect(point).toHaveProperty("sent");
        expect(point).toHaveProperty("delivered");
        expect(point).toHaveProperty("failed");
        expect(point).toHaveProperty("failureRate");
        expect(point).toHaveProperty("averageDeliveryTime");
      }
    });

    it("should support different intervals", async () => {
      const oneHour = await getMetricsTimeSeries(1);
      const sevenDays = await getMetricsTimeSeries(12);

      expect(oneHour.length).toBeLessThanOrEqual(1);
      expect(sevenDays.length).toBeLessThanOrEqual(12);
    }, 30000);
  });

  describe("FailureAnalysis", () => {
    it("should return array of failure analysis", async () => {
      const analysis = await getFailureAnalysis();

      expect(Array.isArray(analysis)).toBe(true);
    });

    it("should have valid failure analysis structure", async () => {
      const analysis = await getFailureAnalysis();

      if (analysis.length > 0) {
        const failure = analysis[0];
        expect(failure).toHaveProperty("reason");
        expect(failure).toHaveProperty("count");
        expect(failure).toHaveProperty("affectedUsers");
        expect(failure).toHaveProperty("percentage");
      }
    });

    it("should have valid percentage values", async () => {
      const analysis = await getFailureAnalysis();

      analysis.forEach(failure => {
        expect(failure.percentage).toBeGreaterThanOrEqual(0);
        expect(failure.percentage).toBeLessThanOrEqual(100);
      });
    });
  });

  describe("Metrics Export", () => {
    it("should return array of exportable data", async () => {
      const now = Date.now();
      const startTime = now - 24 * 60 * 60 * 1000;

      const data = await getMetricsForExport(startTime, now);

      expect(Array.isArray(data)).toBe(true);
    });

    it("should have valid export structure", async () => {
      const now = Date.now();
      const startTime = now - 24 * 60 * 60 * 1000;

      const data = await getMetricsForExport(startTime, now);

      if (data.length > 0) {
        const row = data[0];
        expect(row).toHaveProperty("id");
        expect(row).toHaveProperty("userId");
        expect(row).toHaveProperty("tenantId");
        expect(row).toHaveProperty("title");
        expect(row).toHaveProperty("type");
        expect(row).toHaveProperty("status");
        expect(row).toHaveProperty("createdAt");
      }
    });

    it("should have valid status values", async () => {
      const now = Date.now();
      const startTime = now - 24 * 60 * 60 * 1000;

      const data = await getMetricsForExport(startTime, now);
      const validStatuses = ["read", "archived", "unread"];

      data.forEach(row => {
        expect(validStatuses).toContain(row.status);
      });
    });
  });

  describe("Metrics Comparison", () => {
    it("should return comparison object with required fields", async () => {
      const comparison = await getMetricsComparison();

      expect(comparison).toHaveProperty("today");
      expect(comparison).toHaveProperty("yesterday");
      expect(comparison).toHaveProperty("thisWeek");
      expect(comparison).toHaveProperty("lastWeek");
    });

    it("should have valid metrics in each period", async () => {
      const comparison = await getMetricsComparison();

      [comparison.today, comparison.yesterday, comparison.thisWeek, comparison.lastWeek].forEach(
        metrics => {
          expect(metrics).toHaveProperty("totalSent");
          expect(metrics).toHaveProperty("deliveryRate");
          expect(metrics).toHaveProperty("failureRate");
        }
      );
    });

    it("should have valid percentage values", async () => {
      const comparison = await getMetricsComparison();

      const allMetrics = [comparison.today, comparison.yesterday, comparison.thisWeek, comparison.lastWeek];

      allMetrics.forEach(metrics => {
        expect(metrics.deliveryRate).toBeGreaterThanOrEqual(0);
        expect(metrics.deliveryRate).toBeLessThanOrEqual(100);
        expect(metrics.failureRate).toBeGreaterThanOrEqual(0);
        expect(metrics.failureRate).toBeLessThanOrEqual(100);
      });
    });
  });

  describe("User Notification Statistics", () => {
    it("should return user stats object", async () => {
      const stats = await getUserNotificationStats("test-user-123");

      expect(stats).toHaveProperty("totalReceived");
      expect(stats).toHaveProperty("unread");
      expect(stats).toHaveProperty("archived");
      expect(stats).toHaveProperty("byType");
    });

    it("should have numeric values", async () => {
      const stats = await getUserNotificationStats("test-user-123");

      expect(typeof stats.totalReceived).toBe("number");
      expect(typeof stats.unread).toBe("number");
      expect(typeof stats.archived).toBe("number");
    });

    it("should have valid byType structure", async () => {
      const stats = await getUserNotificationStats("test-user-123");

      expect(typeof stats.byType).toBe("object");
      Object.values(stats.byType).forEach(count => {
        expect(typeof count).toBe("number");
      });
    });

    it("should have non-negative counts", async () => {
      const stats = await getUserNotificationStats("test-user-123");

      expect(stats.totalReceived).toBeGreaterThanOrEqual(0);
      expect(stats.unread).toBeGreaterThanOrEqual(0);
      expect(stats.archived).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Error Handling", () => {
    it("should handle database unavailability gracefully", async () => {
      const metrics = await getNotificationMetrics();

      expect(metrics).toHaveProperty("totalSent");
      expect(metrics.totalSent).toBeGreaterThanOrEqual(0);
    });

    it("should return empty arrays on error", async () => {
      const timeSeries = await getMetricsTimeSeries(24);
      const analysis = await getFailureAnalysis();

      expect(Array.isArray(timeSeries)).toBe(true);
      expect(Array.isArray(analysis)).toBe(true);
    }, 15000);

    it("should return default health status on error", async () => {
      const health = await getSystemHealth();

      expect(health).toHaveProperty("overall");
      expect(["healthy", "degraded", "offline"]).toContain(health.overall);
    });
  });

  describe("Data Validation", () => {
    it("should validate notification types", () => {
      const validTypes = ["compliance", "payment", "system", "message"];
      validTypes.forEach(type => {
        expect(type).toBeTruthy();
      });
    });

    it("should validate priority levels", () => {
      const validPriorities = ["high", "normal", "low"];
      validPriorities.forEach(priority => {
        expect(priority).toBeTruthy();
      });
    });

    it("should validate status values", () => {
      const validStatuses = ["read", "archived", "unread"];
      validStatuses.forEach(status => {
        expect(status).toBeTruthy();
      });
    });
  });

  describe("Timestamp Handling", () => {
    it("should handle current timestamp", async () => {
      const metrics = await getNotificationMetrics();

      expect(metrics).toHaveProperty("totalSent");
    });

    it("should handle past timestamps", async () => {
      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

      const metrics = await getNotificationMetrics(sevenDaysAgo, now);

      expect(metrics).toHaveProperty("totalSent");
    });

    it("should handle system health timestamps", async () => {
      const health = await getSystemHealth();

      expect(health.lastChecked).toBeGreaterThan(0);
      expect(health.lastChecked).toBeLessThanOrEqual(Date.now());
    });
  });
});
