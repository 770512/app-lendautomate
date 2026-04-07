import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getAlertChannelConfig,
  sendSlackAlert,
  sendPagerDutyAlert,
  sendEmailAlert,
  routeAlert,
  testAlertChannels,
  validateAlertChannelConfig,
  AlertMessage,
} from "./alertChannelService";
import { AlertSeverity } from "../config/productionMonitoring";
import axios from "axios";

// Mock axios
vi.mock("axios");
const mockedAxios = vi.mocked(axios);

describe("Alert Channel Service", () => {
  const testAlert: AlertMessage = {
    title: "Test Alert",
    message: "This is a test alert",
    severity: AlertSeverity.WARNING,
    timestamp: new Date(),
    tenantId: 1,
    metric: "test_metric",
    currentValue: 50,
    threshold: 80,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Set up environment variables for testing
    process.env.SLACK_WEBHOOK_URL = "https://hooks.slack.com/services/TEST/WEBHOOK/URL";
    process.env.SLACK_ALERT_CHANNEL = "#alerts";
    process.env.PAGERDUTY_INTEGRATION_KEY = "test_integration_key";
    process.env.ALERT_EMAIL_RECIPIENTS = "test@example.com";
  });

  describe("getAlertChannelConfig", () => {
    it("should return Slack configuration when SLACK_WEBHOOK_URL is set", () => {
      const config = getAlertChannelConfig();
      expect(config.slack?.enabled).toBe(true);
      expect(config.slack?.webhookUrl).toBe("https://hooks.slack.com/services/TEST/WEBHOOK/URL");
      expect(config.slack?.channel).toBe("#alerts");
    });

    it("should return PagerDuty configuration when PAGERDUTY_INTEGRATION_KEY is set", () => {
      const config = getAlertChannelConfig();
      expect(config.pagerduty?.enabled).toBe(true);
      expect(config.pagerduty?.integrationKey).toBe("test_integration_key");
    });

    it("should return Email configuration when ALERT_EMAIL_RECIPIENTS is set", () => {
      const config = getAlertChannelConfig();
      expect(config.email?.enabled).toBe(true);
      expect(config.email?.recipients).toContain("test@example.com");
    });

    it("should handle multiple email recipients", () => {
      process.env.ALERT_EMAIL_RECIPIENTS = "test1@example.com,test2@example.com,test3@example.com";
      const config = getAlertChannelConfig();
      expect(config.email?.recipients).toHaveLength(3);
      expect(config.email?.recipients).toContain("test1@example.com");
      expect(config.email?.recipients).toContain("test2@example.com");
      expect(config.email?.recipients).toContain("test3@example.com");
    });

    it("should disable channels when environment variables are not set", () => {
      delete process.env.SLACK_WEBHOOK_URL;
      delete process.env.PAGERDUTY_INTEGRATION_KEY;
      delete process.env.ALERT_EMAIL_RECIPIENTS;

      const config = getAlertChannelConfig();
      expect(config.slack?.enabled).toBe(false);
      expect(config.pagerduty?.enabled).toBe(false);
      expect(config.email?.enabled).toBe(false);
    });
  });

  describe("sendSlackAlert", () => {
    it("should send alert to Slack webhook", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 200 });

      const result = await sendSlackAlert(testAlert);

      expect(result).toBe(true);
      expect(mockedAxios.post).toHaveBeenCalledWith(
        "https://hooks.slack.com/services/TEST/WEBHOOK/URL",
        expect.objectContaining({
          channel: "#alerts",
          username: "LendAutomate Alerts",
          attachments: expect.arrayContaining([
            expect.objectContaining({
              title: "Test Alert",
              text: "This is a test alert",
              color: "#ff9900", // Warning color
            }),
          ]),
        })
      );
    });

    it("should return false when Slack is not configured", async () => {
      delete process.env.SLACK_WEBHOOK_URL;

      const result = await sendSlackAlert(testAlert);

      expect(result).toBe(false);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it("should return false when Slack API call fails", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 400, statusText: "Bad Request" });

      const result = await sendSlackAlert(testAlert);

      expect(result).toBe(false);
    });

    it("should use correct color for different severity levels", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 200 });

      const criticalAlert: AlertMessage = {
        ...testAlert,
        severity: AlertSeverity.CRITICAL,
      };

      await sendSlackAlert(criticalAlert);

      const callArgs = mockedAxios.post.mock.calls[0][1];
      expect(callArgs.attachments[0].color).toBe("#ff0000"); // Red for critical
    });
  });

  describe("sendPagerDutyAlert", () => {
    it("should send alert to PagerDuty", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 202 });

      const result = await sendPagerDutyAlert(testAlert);

      expect(result).toBe(true);
      expect(mockedAxios.post).toHaveBeenCalledWith(
        "https://events.pagerduty.com/v2/enqueue",
        expect.objectContaining({
          routing_key: "test_integration_key",
          event_action: "trigger",
          payload: expect.objectContaining({
            summary: "Test Alert",
            severity: "warning",
            source: "LendAutomate Monitoring",
          }),
        })
      );
    });

    it("should return false when PagerDuty is not configured", async () => {
      delete process.env.PAGERDUTY_INTEGRATION_KEY;

      const result = await sendPagerDutyAlert(testAlert);

      expect(result).toBe(false);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it("should return false when PagerDuty API call fails", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 400, statusText: "Bad Request" });

      const result = await sendPagerDutyAlert(testAlert);

      expect(result).toBe(false);
    });

    it("should map severity correctly to PagerDuty", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 202 });

      const emergencyAlert: AlertMessage = {
        ...testAlert,
        severity: AlertSeverity.EMERGENCY,
      };

      await sendPagerDutyAlert(emergencyAlert);

      const callArgs = mockedAxios.post.mock.calls[0][1];
      expect(callArgs.payload.severity).toBe("critical"); // Emergency maps to critical
    });
  });

  describe("routeAlert", () => {
    it("should route alert to all configured channels", async () => {
      mockedAxios.post.mockResolvedValue({ status: 200 });

      const result = await routeAlert(testAlert);

      expect(result.slack).toBe(true);
      expect(result.pagerduty).toBe(true);
      expect(result.email).toBe(true);
    });

    it("should handle partial channel failures", async () => {
      mockedAxios.post
        .mockResolvedValueOnce({ status: 200 }) // Slack succeeds
        .mockResolvedValueOnce({ status: 400 }) // PagerDuty fails
        .mockResolvedValueOnce({ status: 200 }); // Email succeeds

      const result = await routeAlert(testAlert);

      expect(result.slack).toBe(true);
      expect(result.pagerduty).toBe(false);
      expect(result.email).toBe(true);
    });

    it("should route CRITICAL alerts to all channels", async () => {
      mockedAxios.post.mockResolvedValue({ status: 200 });

      const criticalAlert: AlertMessage = {
        ...testAlert,
        severity: AlertSeverity.CRITICAL,
      };

      const result = await routeAlert(criticalAlert);

      expect(result.slack).toBe(true);
      expect(result.pagerduty).toBe(true);
      expect(result.email).toBe(true);
    });

    it("should route INFO alerts only to email", async () => {
      mockedAxios.post.mockResolvedValue({ status: 200 });

      const infoAlert: AlertMessage = {
        ...testAlert,
        severity: AlertSeverity.INFO,
      };

      const result = await routeAlert(infoAlert);

      // INFO alerts should only go to email
      expect(result.email).toBe(true);
    });
  });

  describe("validateAlertChannelConfig", () => {
    it("should validate correct configuration", () => {
      const validation = validateAlertChannelConfig();

      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it("should report error when Slack is enabled but webhook URL is missing", () => {
      process.env.SLACK_WEBHOOK_URL = "";

      const validation = validateAlertChannelConfig();

      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain("Slack enabled but SLACK_WEBHOOK_URL not set");
    });

    it("should report error when PagerDuty is enabled but integration key is missing", () => {
      process.env.PAGERDUTY_INTEGRATION_KEY = "";

      const validation = validateAlertChannelConfig();

      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain("PagerDuty enabled but PAGERDUTY_INTEGRATION_KEY not set");
    });

    it("should report warning when no channels are configured", () => {
      delete process.env.SLACK_WEBHOOK_URL;
      delete process.env.PAGERDUTY_INTEGRATION_KEY;
      delete process.env.ALERT_EMAIL_RECIPIENTS;

      const validation = validateAlertChannelConfig();

      expect(validation.warnings).toContain(
        "No alert channels configured. Alerts will not be delivered."
      );
    });
  });

  describe("testAlertChannels", () => {
    it("should test all configured channels", async () => {
      mockedAxios.post.mockResolvedValue({ status: 200 });

      const results = await testAlertChannels();

      expect(results.slack).toBe(true);
      expect(results.pagerduty).toBe(true);
      expect(results.email).toBe(true);
    });

    it("should return false for disabled channels", async () => {
      delete process.env.SLACK_WEBHOOK_URL;
      mockedAxios.post.mockResolvedValue({ status: 200 });

      const results = await testAlertChannels();

      expect(results.slack).toBe(false);
      expect(results.pagerduty).toBe(true);
      expect(results.email).toBe(true);
    });
  });

  describe("Alert message formatting", () => {
    it("should include all alert details in Slack message", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 200 });

      const detailedAlert: AlertMessage = {
        title: "High Error Rate",
        message: "Error rate exceeded threshold",
        severity: AlertSeverity.CRITICAL,
        timestamp: new Date("2026-04-07T12:00:00Z"),
        tenantId: 42,
        metric: "error_rate",
        currentValue: 25,
        threshold: 10,
      };

      await sendSlackAlert(detailedAlert);

      const callArgs = mockedAxios.post.mock.calls[0][1];
      const fields = callArgs.attachments[0].fields;

      expect(fields).toContainEqual(expect.objectContaining({ title: "Severity", value: "CRITICAL" }));
      expect(fields).toContainEqual(expect.objectContaining({ title: "Tenant ID", value: "42" }));
      expect(fields).toContainEqual(expect.objectContaining({ title: "Metric", value: "error_rate" }));
      expect(fields).toContainEqual(expect.objectContaining({ title: "Current Value", value: "25" }));
      expect(fields).toContainEqual(expect.objectContaining({ title: "Threshold", value: "10" }));
    });

    it("should handle alerts without optional fields", async () => {
      mockedAxios.post.mockResolvedValueOnce({ status: 200 });

      const minimalAlert: AlertMessage = {
        title: "Test",
        message: "Test message",
        severity: AlertSeverity.INFO,
        timestamp: new Date(),
        tenantId: 1,
      };

      const result = await sendSlackAlert(minimalAlert);

      expect(result).toBe(true);
      expect(mockedAxios.post).toHaveBeenCalled();
    });
  });
});
