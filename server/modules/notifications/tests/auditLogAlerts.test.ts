/**
 * Audit Log Alerts Tests
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  createAlertsService,
  DEFAULT_ALERT_RULES,
  MetricsSnapshot,
  AlertRule,
  AlertEvent,
} from "../alerts/auditLogAlerts";

describe("Audit Log Alerts Service", () => {
  let alertsService: ReturnType<typeof createAlertsService>;

  beforeEach(() => {
    alertsService = createAlertsService();
  });

  describe("Rule Management", () => {
    it("should initialize with default rules", () => {
      const rules = alertsService.getRules();
      expect(rules.length).toBeGreaterThan(0);
    });

    it("should add new rule", () => {
      const rule: AlertRule = {
        id: "test_rule",
        name: "Test Rule",
        enabled: true,
        metric: "bounce_rate",
        threshold: 10,
        timeWindow: 60,
        operator: ">",
        actions: [
          {
            type: "email",
            target: "test@example.com",
            enabled: true,
          },
        ],
      };

      alertsService.addRule(rule);
      const retrieved = alertsService.getRule("test_rule");

      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe("Test Rule");
    });

    it("should remove rule", () => {
      const rule: AlertRule = {
        id: "remove_test",
        name: "Remove Test",
        enabled: true,
        metric: "bounce_rate",
        threshold: 10,
        timeWindow: 60,
        operator: ">",
        actions: [],
      };

      alertsService.addRule(rule);
      const removed = alertsService.removeRule("remove_test");

      expect(removed).toBe(true);
      expect(alertsService.getRule("remove_test")).toBeUndefined();
    });

    it("should update rule", () => {
      const rule: AlertRule = {
        id: "update_test",
        name: "Update Test",
        enabled: true,
        metric: "bounce_rate",
        threshold: 5,
        timeWindow: 60,
        operator: ">",
        actions: [],
      };

      alertsService.addRule(rule);
      const updated = alertsService.updateRule("update_test", { threshold: 10 });

      expect(updated).toBe(true);
      expect(alertsService.getRule("update_test")?.threshold).toBe(10);
    });

    it("should enable/disable rules", () => {
      const rule: AlertRule = {
        id: "toggle_test",
        name: "Toggle Test",
        enabled: true,
        metric: "bounce_rate",
        threshold: 5,
        timeWindow: 60,
        operator: ">",
        actions: [],
      };

      alertsService.addRule(rule);

      alertsService.disableRule("toggle_test");
      expect(alertsService.getRule("toggle_test")?.enabled).toBe(false);

      alertsService.enableRule("toggle_test");
      expect(alertsService.getRule("toggle_test")?.enabled).toBe(true);
    });
  });

  describe("Metrics Evaluation", () => {
    it("should trigger alert on high bounce rate", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10, // 10% - exceeds 5% threshold
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);

      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts.some((a) => a.metric === "bounce_rate")).toBe(true);
    });

    it("should not trigger alert when metrics are normal", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 2, // 2% - below 5% threshold
        complaintRate: 0.05,
        deliveryRate: 97.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 980,
        totalBounced: 20,
        totalComplaints: 0,
        totalErrors: 0,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);

      expect(alerts.filter((a) => a.metric === "bounce_rate").length).toBe(0);
    });

    it("should trigger alert on low delivery rate", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 2,
        complaintRate: 0.05,
        deliveryRate: 90, // 90% - below 95% threshold
        errorRate: 8,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 20,
        totalComplaints: 0,
        totalErrors: 80,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);

      expect(alerts.some((a) => a.metric === "delivery_rate")).toBe(true);
    });

    it("should trigger multiple alerts", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10, // High
        complaintRate: 0.5, // High
        deliveryRate: 85, // Low
        errorRate: 5,
        totalSent: 1000,
        totalDelivered: 850,
        totalBounced: 100,
        totalComplaints: 5,
        totalErrors: 45,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);

      expect(alerts.length).toBeGreaterThanOrEqual(2);
    });

    it("should respect disabled rules", async () => {
      alertsService.disableRule("bounce_rate_high");

      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10,
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);

      expect(alerts.filter((a) => a.ruleId === "bounce_rate_high").length).toBe(0);
    });
  });

  describe("Alert History", () => {
    it("should store alert history", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10,
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      await alertsService.evaluateMetrics(metrics);

      const history = alertsService.getAlertHistory();
      expect(history.length).toBeGreaterThan(0);
    });

    it("should acknowledge alert", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10,
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      const alerts = await alertsService.evaluateMetrics(metrics);
      if (alerts.length > 0) {
        const acknowledged = alertsService.acknowledgeAlert(alerts[0].id, "user_123");
        expect(acknowledged).toBe(true);

        const history = alertsService.getAlertHistory();
        const alert = history.find((a) => a.id === alerts[0].id);
        expect(alert?.acknowledgedAt).toBeDefined();
        expect(alert?.acknowledgedBy).toBe("user_123");
      }
    });

    it("should limit alert history", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10,
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      for (let i = 0; i < 5; i++) {
        await alertsService.evaluateMetrics(metrics);
      }

      const history = alertsService.getAlertHistory(3);
      expect(history.length).toBeLessThanOrEqual(3);
    });
  });

  describe("Statistics", () => {
    it("should calculate alert statistics", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10,
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      await alertsService.evaluateMetrics(metrics);

      const stats = alertsService.getAlertStatistics();

      expect(stats.totalAlerts).toBeGreaterThan(0);
      expect(stats.acknowledgedAlerts).toBeGreaterThanOrEqual(0);
      expect(stats.unacknowledgedAlerts).toBeGreaterThanOrEqual(0);
      expect(stats.totalAlerts).toBe(stats.acknowledgedAlerts + stats.unacknowledgedAlerts);
    });

    it("should track alerts by rule", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 10,
        complaintRate: 0.05,
        deliveryRate: 89.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 900,
        totalBounced: 100,
        totalComplaints: 0,
        totalErrors: 0,
      };

      await alertsService.evaluateMetrics(metrics);

      const stats = alertsService.getAlertStatistics();

      expect(Object.keys(stats.alertsByRule).length).toBeGreaterThan(0);
    });
  });

  describe("Metrics History", () => {
    it("should store metrics history", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 2,
        complaintRate: 0.05,
        deliveryRate: 97.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 980,
        totalBounced: 20,
        totalComplaints: 0,
        totalErrors: 0,
      };

      await alertsService.evaluateMetrics(metrics);

      const history = alertsService.getMetricsHistory();
      expect(history.length).toBeGreaterThan(0);
    });

    it("should limit metrics history", async () => {
      const metrics: MetricsSnapshot = {
        timestamp: new Date(),
        bounceRate: 2,
        complaintRate: 0.05,
        deliveryRate: 97.95,
        errorRate: 0,
        totalSent: 1000,
        totalDelivered: 980,
        totalBounced: 20,
        totalComplaints: 0,
        totalErrors: 0,
      };

      for (let i = 0; i < 5; i++) {
        await alertsService.evaluateMetrics(metrics);
      }

      const history = alertsService.getMetricsHistory(3);
      expect(history.length).toBeLessThanOrEqual(3);
    });
  });

  describe("Default Rules", () => {
    it("should have bounce rate rule", () => {
      const bounceRule = DEFAULT_ALERT_RULES.find((r) => r.id === "bounce_rate_high");
      expect(bounceRule).toBeDefined();
      expect(bounceRule?.threshold).toBe(5);
      expect(bounceRule?.operator).toBe(">");
    });

    it("should have complaint rate rule", () => {
      const complaintRule = DEFAULT_ALERT_RULES.find((r) => r.id === "complaint_rate_high");
      expect(complaintRule).toBeDefined();
      expect(complaintRule?.threshold).toBe(0.1);
    });

    it("should have delivery rate rule", () => {
      const deliveryRule = DEFAULT_ALERT_RULES.find((r) => r.id === "delivery_rate_low");
      expect(deliveryRule).toBeDefined();
      expect(deliveryRule?.threshold).toBe(95);
      expect(deliveryRule?.operator).toBe("<");
    });
  });
});
