import { AlertSeverity, getAlertRouting } from "../config/productionMonitoring";
import axios from "axios";

/**
 * Alert Channel Service
 * Manages routing of alerts to multiple channels (Slack, PagerDuty, Email)
 */

export interface AlertChannelConfig {
  slack?: {
    webhookUrl: string;
    enabled: boolean;
    channel?: string;
  };
  pagerduty?: {
    integrationKey: string;
    enabled: boolean;
  };
  email?: {
    enabled: boolean;
    recipients: string[];
  };
}

export interface AlertMessage {
  title: string;
  message: string;
  severity: AlertSeverity;
  timestamp: Date;
  tenantId: number;
  metric?: string;
  currentValue?: number;
  threshold?: number;
}

/**
 * Get alert channel configuration from environment
 */
export function getAlertChannelConfig(): AlertChannelConfig {
  return {
    slack: {
      webhookUrl: process.env.SLACK_WEBHOOK_URL || "",
      enabled: !!process.env.SLACK_WEBHOOK_URL,
      channel: process.env.SLACK_ALERT_CHANNEL || "#alerts",
    },
    pagerduty: {
      integrationKey: process.env.PAGERDUTY_INTEGRATION_KEY || "",
      enabled: !!process.env.PAGERDUTY_INTEGRATION_KEY,
    },
    email: {
      enabled: !!process.env.ALERT_EMAIL_RECIPIENTS,
      recipients: (process.env.ALERT_EMAIL_RECIPIENTS || "").split(",").filter(Boolean),
    },
  };
}

/**
 * Send alert to Slack
 */
export async function sendSlackAlert(alert: AlertMessage): Promise<boolean> {
  try {
    const config = getAlertChannelConfig();

    if (!config.slack?.enabled || !config.slack.webhookUrl) {
      console.log("[AlertChannel] Slack not configured");
      return false;
    }

    const color = getSeverityColor(alert.severity);
    const routing = getAlertRouting(alert.severity);

    const payload = {
      channel: config.slack.channel,
      username: "LendAutomate Alerts",
      icon_emoji: ":warning:",
      attachments: [
        {
          color,
          title: alert.title,
          text: alert.message,
          fields: [
            {
              title: "Severity",
              value: alert.severity.toUpperCase(),
              short: true,
            },
            {
              title: "Tenant ID",
              value: alert.tenantId.toString(),
              short: true,
            },
            ...(alert.metric
              ? [
                  {
                    title: "Metric",
                    value: alert.metric,
                    short: true,
                  },
                ]
              : []),
            ...(alert.currentValue !== undefined
              ? [
                  {
                    title: "Current Value",
                    value: alert.currentValue.toString(),
                    short: true,
                  },
                ]
              : []),
            ...(alert.threshold !== undefined
              ? [
                  {
                    title: "Threshold",
                    value: alert.threshold.toString(),
                    short: true,
                  },
                ]
              : []),
            {
              title: "Timestamp",
              value: alert.timestamp.toISOString(),
              short: false,
            },
          ],
          footer: "LendAutomate Monitoring",
          ts: Math.floor(alert.timestamp.getTime() / 1000),
        },
      ],
    };

    const response = await axios.post(config.slack.webhookUrl, payload);

    if (response.status === 200) {
      console.log(`[AlertChannel] Slack alert sent successfully for ${alert.title}`);
      return true;
    }

    console.error(`[AlertChannel] Slack alert failed: ${response.statusText}`);
    return false;
  } catch (error) {
    console.error(`[AlertChannel] Error sending Slack alert: ${error}`);
    return false;
  }
}

/**
 * Send alert to PagerDuty
 */
export async function sendPagerDutyAlert(alert: AlertMessage): Promise<boolean> {
  try {
    const config = getAlertChannelConfig();

    if (!config.pagerduty?.enabled || !config.pagerduty.integrationKey) {
      console.log("[AlertChannel] PagerDuty not configured");
      return false;
    }

    const severity = mapSeverityToPagerDuty(alert.severity);

    const payload = {
      routing_key: config.pagerduty.integrationKey,
      event_action: "trigger",
      dedup_key: `${alert.tenantId}-${alert.metric || "general"}-${Math.floor(Date.now() / 60000)}`,
      payload: {
        summary: alert.title,
        severity,
        source: "LendAutomate Monitoring",
        timestamp: alert.timestamp.toISOString(),
        custom_details: {
          message: alert.message,
          tenantId: alert.tenantId,
          metric: alert.metric,
          currentValue: alert.currentValue,
          threshold: alert.threshold,
        },
      },
    };

    const response = await axios.post("https://events.pagerduty.com/v2/enqueue", payload);

    if (response.status === 202) {
      console.log(`[AlertChannel] PagerDuty alert sent successfully for ${alert.title}`);
      return true;
    }

    console.error(`[AlertChannel] PagerDuty alert failed: ${response.statusText}`);
    return false;
  } catch (error) {
    console.error(`[AlertChannel] Error sending PagerDuty alert: ${error}`);
    return false;
  }
}

/**
 * Send alert via email
 */
export async function sendEmailAlert(alert: AlertMessage): Promise<boolean> {
  try {
    const config = getAlertChannelConfig();

    if (!config.email?.enabled || config.email.recipients.length === 0) {
      console.log("[AlertChannel] Email not configured");
      return false;
    }

    const { sendEmail } = await import("../services/emailService");

    const htmlContent = `
      <h2>${alert.title}</h2>
      <p>${alert.message}</p>
      <table style="border-collapse: collapse; margin-top: 20px;">
        <tr style="border-bottom: 1px solid #ddd;">
          <td style="padding: 8px; font-weight: bold;">Severity:</td>
          <td style="padding: 8px;">${alert.severity.toUpperCase()}</td>
        </tr>
        <tr style="border-bottom: 1px solid #ddd;">
          <td style="padding: 8px; font-weight: bold;">Tenant ID:</td>
          <td style="padding: 8px;">${alert.tenantId}</td>
        </tr>
        ${alert.metric ? `<tr style="border-bottom: 1px solid #ddd;"><td style="padding: 8px; font-weight: bold;">Metric:</td><td style="padding: 8px;">${alert.metric}</td></tr>` : ""}
        ${alert.currentValue !== undefined ? `<tr style="border-bottom: 1px solid #ddd;"><td style="padding: 8px; font-weight: bold;">Current Value:</td><td style="padding: 8px;">${alert.currentValue}</td></tr>` : ""}
        ${alert.threshold !== undefined ? `<tr style="border-bottom: 1px solid #ddd;"><td style="padding: 8px; font-weight: bold;">Threshold:</td><td style="padding: 8px;">${alert.threshold}</td></tr>` : ""}
        <tr>
          <td style="padding: 8px; font-weight: bold;">Timestamp:</td>
          <td style="padding: 8px;">${alert.timestamp.toISOString()}</td>
        </tr>
      </table>
    `;

    for (const recipient of config.email.recipients) {
      await sendEmail({
        to: recipient,
        subject: `[${alert.severity.toUpperCase()}] ${alert.title}`,
        html: htmlContent,
      });
    }

    console.log(
      `[AlertChannel] Email alert sent to ${config.email.recipients.length} recipients`
    );
    return true;
  } catch (error) {
    console.error(`[AlertChannel] Error sending email alert: ${error}`);
    return false;
  }
}

/**
 * Route alert to appropriate channels based on severity
 */
export async function routeAlert(alert: AlertMessage): Promise<{
  slack: boolean;
  pagerduty: boolean;
  email: boolean;
}> {
  try {
    const routing = getAlertRouting(alert.severity);

    const results = {
      slack: false,
      pagerduty: false,
      email: false,
    };

    // Send to Slack if configured
    if (routing.channels.includes("slack")) {
      results.slack = await sendSlackAlert(alert);
    }

    // Send to PagerDuty if configured
    if (routing.channels.includes("pagerduty")) {
      results.pagerduty = await sendPagerDutyAlert(alert);
    }

    // Send via email if configured
    if (routing.channels.includes("email")) {
      results.email = await sendEmailAlert(alert);
    }

    console.log(
      `[AlertChannel] Alert routed - Slack: ${results.slack}, PagerDuty: ${results.pagerduty}, Email: ${results.email}`
    );

    return results;
  } catch (error) {
    console.error(`[AlertChannel] Error routing alert: ${error}`);
    return { slack: false, pagerduty: false, email: false };
  }
}

/**
 * Map severity to Slack color
 */
function getSeverityColor(severity: AlertSeverity): string {
  switch (severity) {
    case AlertSeverity.INFO:
      return "#36a64f"; // Green
    case AlertSeverity.WARNING:
      return "#ff9900"; // Orange
    case AlertSeverity.CRITICAL:
      return "#ff0000"; // Red
    case AlertSeverity.EMERGENCY:
      return "#8b0000"; // Dark red
    default:
      return "#808080"; // Gray
  }
}

/**
 * Map severity to PagerDuty severity
 */
function mapSeverityToPagerDuty(severity: AlertSeverity): string {
  switch (severity) {
    case AlertSeverity.INFO:
      return "info";
    case AlertSeverity.WARNING:
      return "warning";
    case AlertSeverity.CRITICAL:
      return "critical";
    case AlertSeverity.EMERGENCY:
      return "critical"; // PagerDuty doesn't have emergency, use critical
    default:
      return "info";
  }
}

/**
 * Test alert channel configuration
 */
export async function testAlertChannels(): Promise<{
  slack: boolean;
  pagerduty: boolean;
  email: boolean;
}> {
  const testAlert: AlertMessage = {
    title: "Test Alert",
    message: "This is a test alert to verify channel configuration",
    severity: AlertSeverity.WARNING,
    timestamp: new Date(),
    tenantId: 1,
    metric: "test_metric",
    currentValue: 50,
    threshold: 80,
  };

  return routeAlert(testAlert);
}

/**
 * Validate alert channel configuration
 */
export function validateAlertChannelConfig(): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const config = getAlertChannelConfig();
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config.slack?.enabled && !config.pagerduty?.enabled && !config.email?.enabled) {
    warnings.push("No alert channels configured. Alerts will not be delivered.");
  }

  if (config.slack?.enabled && !config.slack.webhookUrl) {
    errors.push("Slack enabled but SLACK_WEBHOOK_URL not set");
  }

  if (config.pagerduty?.enabled && !config.pagerduty.integrationKey) {
    errors.push("PagerDuty enabled but PAGERDUTY_INTEGRATION_KEY not set");
  }

  if (config.email?.enabled && config.email.recipients.length === 0) {
    errors.push("Email enabled but ALERT_EMAIL_RECIPIENTS not set");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
