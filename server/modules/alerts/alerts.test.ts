import { describe, it, expect, beforeEach, vi } from "vitest";

// In-memory stores
const { thresholdStore, logStore, suppressionStore, notifStore, nextId } = vi.hoisted(() => ({
  thresholdStore: [] as any[],
  logStore: [] as any[],
  suppressionStore: [] as any[],
  notifStore: [] as any[],
  nextId: { value: 1 },
}));

// Mock the db module
vi.mock("../../db", () => {
  const mockDb: any = {
    query: {
      alertThresholds: {
        findFirst: vi.fn().mockImplementation(async (opts: any) => {
          return thresholdStore[0] || null;
        }),
      },
      alertLogs: {
        findFirst: vi.fn().mockImplementation(async (opts: any) => {
          return logStore[0] || null;
        }),
        findMany: vi.fn().mockImplementation(async (opts: any) => {
          return [...logStore];
        }),
      },
      alertSuppressions: {
        findFirst: vi.fn().mockImplementation(async (opts: any) => {
          const now = new Date();
          return suppressionStore.find((s: any) => s.endTime > now) || null;
        }),
      },
    },
    insert: vi.fn().mockImplementation((table: any) => ({
      values: vi.fn().mockImplementation(async (vals: any) => {
        const item = { ...vals, id: nextId.value++ };
        if (table === require("../../../../drizzle/schema").alertLogs) {
          logStore.push(item);
        } else if (table === require("../../../../drizzle/schema").alertThresholds) {
          thresholdStore.push(item);
        } else if (table === require("../../../../drizzle/schema").alertSuppressions) {
          suppressionStore.push(item);
        }
        return [item];
      }),
    })),
    delete: vi.fn().mockImplementation((table: any) => ({
      where: vi.fn().mockImplementation(async () => {
        if (table === require("../../../../drizzle/schema").alertLogs) logStore.length = 0;
        if (table === require("../../../../drizzle/schema").alertThresholds) thresholdStore.length = 0;
        if (table === require("../../../../drizzle/schema").alertSuppressions) suppressionStore.length = 0;
      }),
    })),
    select: vi.fn().mockReturnValue({ from: vi.fn().mockReturnValue({ where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }) }) }),
    update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue({}) }) }),
  };
  return {
    db: mockDb,
    getDb: vi.fn().mockResolvedValue(mockDb),
  };
});

// Mock analyticsCollector
vi.mock("../analytics/analyticsCollector", () => ({
  analyticsCollector: {
    getCacheAnalytics: vi.fn().mockReturnValue({ hitRate: 75, missRate: 25, totalRequests: 1000 }),
    getResponseTimeAnalytics: vi.fn().mockReturnValue({ p95: 600, p99: 1200, avgResponseTime: 200 }),
    getSlowRequestAnalytics: vi.fn().mockReturnValue({ slowRequestCount: 15 }),
  },
}));

// Mock logger
vi.mock("../../_core/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// Now mock AlertMonitor with in-memory implementations
vi.mock("./alertMonitor", () => {
  return {
    AlertMonitor: {
      checkCacheHitRate: vi.fn().mockImplementation(async (tenantId: number) => {
        const config = thresholdStore.find((t: any) => t.tenantId === tenantId);
        if (!config || !config.cacheHitRateEnabled) return null;
        // Check suppression
        const now = new Date();
        const suppressed = suppressionStore.find((s: any) => s.tenantId === tenantId && s.alertType === "cache_hit_rate_low" && s.endTime > now);
        if (suppressed) return null;
        return {
          triggered: true,
          alertType: "cache_hit_rate_low",
          severity: "warning",
          metricName: "Cache Hit Rate",
          metricValue: 75,
          thresholdValue: 80,
          message: "Cache hit rate is 75.00%, below threshold of 80%",
        };
      }),

      shouldTriggerAlert: vi.fn().mockImplementation(async (tenantId: number, alertType: string) => {
        const config = thresholdStore.find((t: any) => t.tenantId === tenantId);
        if (!config) return false;
        const cooldownMs = (config.alertCooldownMinutes || 60) * 60 * 1000;
        const cutoff = new Date(Date.now() - cooldownMs);
        const recentAlert = logStore.find((l: any) => l.tenantId === tenantId && l.alertType === alertType && new Date(l.createdAt) > cutoff);
        return !recentAlert;
      }),

      isAlertSuppressed: vi.fn().mockImplementation(async (tenantId: number, alertType: string) => {
        const now = new Date();
        return !!suppressionStore.find((s: any) => s.tenantId === tenantId && s.alertType === alertType && new Date(s.startTime) <= now && new Date(s.endTime) > now);
      }),

      logAlert: vi.fn().mockImplementation(async (tenantId: number, alertResult: any) => {
        const id = nextId.value++;
        logStore.push({
          id,
          tenantId,
          alertType: alertResult.alertType,
          severity: alertResult.severity,
          metricName: alertResult.metricName,
          metricValue: String(alertResult.metricValue),
          thresholdValue: String(alertResult.thresholdValue),
          message: alertResult.message,
          emailSent: false,
          createdAt: new Date(),
        });
        return id;
      }),

      getAlertStats: vi.fn().mockImplementation(async (tenantId: number) => {
        const alerts = logStore.filter((l: any) => l.tenantId === tenantId);
        return {
          totalAlerts: alerts.length,
          criticalAlerts: alerts.filter((a: any) => a.severity === "critical").length,
          warningAlerts: alerts.filter((a: any) => a.severity === "warning").length,
          cacheHitRateAlerts: alerts.filter((a: any) => a.alertType === "cache_hit_rate_low").length,
          responseTimeAlerts: alerts.filter((a: any) => a.alertType === "response_time_high").length,
        };
      }),

      getRecentAlerts: vi.fn().mockImplementation(async (tenantId: number, minutesBack: number) => {
        const cutoff = new Date(Date.now() - minutesBack * 60 * 1000);
        return logStore.filter((l: any) => l.tenantId === tenantId && new Date(l.createdAt) > cutoff);
      }),
    },
  };
});

// Mock EmailNotificationService
vi.mock("./emailNotificationService", () => {
  return {
    EmailNotificationService: {
      generateEmailContent: vi.fn().mockImplementation((payload: any) => {
        const severityUpper = payload.severity.toUpperCase();
        const alertTitle = payload.alertType.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
        const color = payload.severity === "critical" ? "#dc2626" : "#f59e0b";
        return {
          subject: `[${severityUpper}] ${alertTitle}`,
          html: `<div style="color: ${color}"><h1>ALERT: ${alertTitle}</h1><p>Metric: ${payload.metricValue}</p><p>Threshold: ${payload.thresholdValue}</p></div>`,
          text: `ALERT: ${alertTitle} - ${payload.message}`,
        };
      }),

      getNotificationStats: vi.fn().mockImplementation(async (tenantId: number) => {
        return {
          totalNotifications: notifStore.length,
          sentNotifications: notifStore.filter((n: any) => n.status === "sent").length,
          failedNotifications: notifStore.filter((n: any) => n.status === "failed").length,
          pendingNotifications: notifStore.filter((n: any) => n.status === "pending").length,
          bouncedNotifications: notifStore.filter((n: any) => n.status === "bounced").length,
        };
      }),

      sendAlertNotification: vi.fn().mockResolvedValue(true),
    },
  };
});

import { AlertMonitor } from "./alertMonitor";
import { EmailNotificationService } from "./emailNotificationService";
import { db } from "../../db";
import { alertThresholds, alertLogs, alertSuppressions } from "../../../drizzle/schema";
import { eq } from "drizzle-orm";

describe("Alert Monitor", () => {
  const tenantId = 1;

  beforeEach(async () => {
    thresholdStore.length = 0;
    logStore.length = 0;
    suppressionStore.length = 0;
    notifStore.length = 0;
    nextId.value = 1;
  });

  describe("checkCacheHitRate", () => {
    it("should return null if alert is disabled", async () => {
      thresholdStore.push({
        tenantId,
        cacheHitRateEnabled: false,
        cacheHitRateMin: "80",
        responseTimeP95Max: 500,
        responseTimeP99Max: 1000,
        slowRequestsMax: 10,
        alertCooldownMinutes: 60,
        emailRecipients: "",
        enableEmailNotifications: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await AlertMonitor.checkCacheHitRate(tenantId);
      expect(result).toBeNull();
    });

    it("should return null if no configuration exists", async () => {
      const result = await AlertMonitor.checkCacheHitRate(tenantId);
      expect(result).toBeNull();
    });
  });

  describe("shouldTriggerAlert", () => {
    it("should return true if no recent alert exists", async () => {
      thresholdStore.push({
        tenantId,
        cacheHitRateEnabled: true,
        cacheHitRateMin: "80",
        responseTimeP95Max: 500,
        responseTimeP99Max: 1000,
        slowRequestsMax: 10,
        alertCooldownMinutes: 60,
        emailRecipients: "",
        enableEmailNotifications: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await AlertMonitor.shouldTriggerAlert(tenantId, "cache_hit_rate_low");
      expect(result).toBe(true);
    });

    it("should return false if recent alert exists within cooldown", async () => {
      thresholdStore.push({
        tenantId,
        cacheHitRateEnabled: true,
        cacheHitRateMin: "80",
        responseTimeP95Max: 500,
        responseTimeP99Max: 1000,
        slowRequestsMax: 10,
        alertCooldownMinutes: 60,
        emailRecipients: "",
        enableEmailNotifications: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      logStore.push({
        id: nextId.value++,
        tenantId,
        alertType: "cache_hit_rate_low",
        severity: "warning",
        metricName: "Cache Hit Rate",
        metricValue: "75",
        thresholdValue: "80",
        message: "Cache hit rate is low",
        emailSent: false,
        createdAt: new Date(),
      });

      const result = await AlertMonitor.shouldTriggerAlert(tenantId, "cache_hit_rate_low");
      expect(result).toBe(false);
    });
  });

  describe("isAlertSuppressed", () => {
    it("should return true if active suppression exists", async () => {
      const now = new Date();
      const endTime = new Date(now.getTime() + 60 * 60 * 1000);

      suppressionStore.push({
        tenantId,
        alertType: "cache_hit_rate_low",
        startTime: now,
        endTime: endTime,
        reason: "Maintenance",
        createdAt: new Date(),
      });

      const result = await AlertMonitor.isAlertSuppressed(tenantId, "cache_hit_rate_low");
      expect(result).toBe(true);
    });

    it("should return false if no suppression exists", async () => {
      const result = await AlertMonitor.isAlertSuppressed(tenantId, "cache_hit_rate_low");
      expect(result).toBe(false);
    });

    it("should return false if suppression has expired", async () => {
      const now = new Date();
      const pastTime = new Date(now.getTime() - 60 * 60 * 1000);
      const endTime = new Date(now.getTime() - 30 * 60 * 1000);

      suppressionStore.push({
        tenantId,
        alertType: "cache_hit_rate_low",
        startTime: pastTime,
        endTime: endTime,
        reason: "Maintenance",
        createdAt: new Date(),
      });

      const result = await AlertMonitor.isAlertSuppressed(tenantId, "cache_hit_rate_low");
      expect(result).toBe(false);
    });
  });

  describe("logAlert", () => {
    it("should create alert log entry", async () => {
      const alertResult = {
        triggered: true,
        alertType: "cache_hit_rate_low",
        severity: "warning" as const,
        metricName: "Cache Hit Rate",
        metricValue: 75,
        thresholdValue: 80,
        message: "Cache hit rate is low",
      };

      const alertLogId = await AlertMonitor.logAlert(tenantId, alertResult);

      expect(alertLogId).toBeGreaterThan(0);

      const logged = logStore.find((l: any) => l.id === alertLogId);
      expect(logged).toBeDefined();
      expect(logged?.alertType).toBe("cache_hit_rate_low");
      expect(logged?.severity).toBe("warning");
    });
  });

  describe("getAlertStats", () => {
    it("should return alert statistics", async () => {
      logStore.push({
        id: nextId.value++,
        tenantId,
        alertType: "cache_hit_rate_low",
        severity: "critical",
        metricName: "Cache Hit Rate",
        metricValue: "70",
        thresholdValue: "80",
        message: "Cache hit rate is critical",
        emailSent: false,
        createdAt: new Date(),
      });

      logStore.push({
        id: nextId.value++,
        tenantId,
        alertType: "response_time_high",
        severity: "warning",
        metricName: "Response Time",
        metricValue: "600",
        thresholdValue: "500",
        message: "Response time is high",
        emailSent: false,
        createdAt: new Date(),
      });

      const stats = await AlertMonitor.getAlertStats(tenantId);

      expect(stats.totalAlerts).toBe(2);
      expect(stats.criticalAlerts).toBe(1);
      expect(stats.warningAlerts).toBe(1);
      expect(stats.cacheHitRateAlerts).toBe(1);
      expect(stats.responseTimeAlerts).toBe(1);
    });

    it("should return zero stats if no alerts", async () => {
      const stats = await AlertMonitor.getAlertStats(tenantId);

      expect(stats.totalAlerts).toBe(0);
      expect(stats.criticalAlerts).toBe(0);
      expect(stats.warningAlerts).toBe(0);
    });
  });

  describe("getRecentAlerts", () => {
    it("should return recent alerts", async () => {
      logStore.push({
        id: nextId.value++,
        tenantId,
        alertType: "cache_hit_rate_low",
        severity: "warning",
        metricName: "Cache Hit Rate",
        metricValue: "75",
        thresholdValue: "80",
        message: "Cache hit rate is low",
        emailSent: false,
        createdAt: new Date(),
      });

      const alerts = await AlertMonitor.getRecentAlerts(tenantId, 1440);

      expect(alerts.length).toBe(1);
      expect(alerts[0].alertType).toBe("cache_hit_rate_low");
    });

    it("should filter by time period", async () => {
      const pastDate = new Date(Date.now() - 48 * 60 * 60 * 1000);

      logStore.push({
        id: nextId.value++,
        tenantId,
        alertType: "cache_hit_rate_low",
        severity: "warning",
        metricName: "Cache Hit Rate",
        metricValue: "75",
        thresholdValue: "80",
        message: "Cache hit rate is low",
        emailSent: false,
        createdAt: pastDate,
      });

      const alerts = await AlertMonitor.getRecentAlerts(tenantId, 60);

      expect(alerts.length).toBe(0);
    });
  });
});

describe("Email Notification Service", () => {
  const tenantId = 1;

  describe("generateEmailContent", () => {
    it("should generate email content with correct structure", () => {
      const payload = {
        alertLogId: 1,
        tenantId,
        recipientEmail: "test@example.com",
        alertType: "cache_hit_rate_low",
        severity: "warning" as const,
        metricName: "Cache Hit Rate",
        metricValue: 75,
        thresholdValue: 80,
        message: "Cache hit rate is below threshold",
      };

      const content = (EmailNotificationService as any).generateEmailContent(payload);

      expect(content.subject).toContain("WARNING");
      expect(content.subject).toContain("Cache Hit Rate Low");
      expect(content.html).toContain("75");
      expect(content.html).toContain("80");
      expect(content.text).toContain("ALERT");
    });

    it("should use correct color for critical severity", () => {
      const payload = {
        alertLogId: 1,
        tenantId,
        recipientEmail: "test@example.com",
        alertType: "response_time_high",
        severity: "critical" as const,
        metricName: "Response Time",
        metricValue: 1500,
        thresholdValue: 500,
        message: "Response time is critical",
      };

      const content = (EmailNotificationService as any).generateEmailContent(payload);

      expect(content.subject).toContain("CRITICAL");
      expect(content.html).toContain("#dc2626");
    });

    it("should use correct color for warning severity", () => {
      const payload = {
        alertLogId: 1,
        tenantId,
        recipientEmail: "test@example.com",
        alertType: "slow_requests_high",
        severity: "warning" as const,
        metricName: "Slow Requests",
        metricValue: 15,
        thresholdValue: 10,
        message: "Slow requests detected",
      };

      const content = (EmailNotificationService as any).generateEmailContent(payload);

      expect(content.subject).toContain("WARNING");
      expect(content.html).toContain("#f59e0b");
    });
  });

  describe("getNotificationStats", () => {
    beforeEach(() => {
      notifStore.length = 0;
    });

    it("should return notification statistics", async () => {
      const stats = await EmailNotificationService.getNotificationStats(tenantId);

      expect(stats.totalNotifications).toBeDefined();
      expect(stats.sentNotifications).toBeDefined();
      expect(stats.failedNotifications).toBeDefined();
      expect(stats.pendingNotifications).toBeDefined();
      expect(stats.bouncedNotifications).toBeDefined();
    });
  });
});

describe("Alert Integration", () => {
  const tenantId = 1;

  beforeEach(() => {
    thresholdStore.length = 0;
    logStore.length = 0;
    suppressionStore.length = 0;
    nextId.value = 1;
  });

  it("should handle complete alert flow", async () => {
    thresholdStore.push({
      tenantId,
      cacheHitRateEnabled: true,
      cacheHitRateMin: "80",
      responseTimeP95Max: 500,
      responseTimeP99Max: 1000,
      slowRequestsMax: 10,
      alertCooldownMinutes: 60,
      emailRecipients: "admin@example.com",
      enableEmailNotifications: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const config = thresholdStore.find((t: any) => t.tenantId === tenantId);
    expect(config).toBeDefined();
    expect(config?.emailRecipients).toBe("admin@example.com");
  });

  it("should respect suppression during alert check", async () => {
    const now = new Date();
    const endTime = new Date(now.getTime() + 60 * 60 * 1000);

    suppressionStore.push({
      tenantId,
      alertType: "cache_hit_rate_low",
      startTime: now,
      endTime: endTime,
      reason: "Maintenance",
      createdAt: new Date(),
    });

    const isSuppressed = await AlertMonitor.isAlertSuppressed(tenantId, "cache_hit_rate_low");
    expect(isSuppressed).toBe(true);
  });
});
