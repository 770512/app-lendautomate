/**
 * Alert Routing Service
 * Routes alerts to appropriate channels based on severity and configuration
 */

export interface AlertRoute {
  severity: "info" | "warning" | "critical";
  channel: "email" | "slack" | "pagerduty" | "teams";
  recipients: string[];
  escalationMinutes?: number; // Time before escalating to next level
}

export interface AlertRoutingConfig {
  routes: AlertRoute[];
  enablePagerDuty: boolean;
  enableSlack: boolean;
  enableTeams: boolean;
  pagerDutyApiKey?: string;
  slackWebhookUrl?: string;
  teamsWebhookUrl?: string;
  onCallScheduleId?: string; // PagerDuty schedule ID
}

/**
 * Route alert based on severity and configuration
 */
export async function routeAlert(
  alert: {
    dealId: number;
    alertType: string;
    severity: "info" | "warning" | "critical";
    message: string;
  },
  config: AlertRoutingConfig
): Promise<boolean> {
  const routes = config.routes.filter((r) => r.severity === alert.severity);

  if (routes.length === 0) {
    console.log(`No routes configured for severity: ${alert.severity}`);
    return false;
  }

  let success = true;

  for (const route of routes) {
    try {
      switch (route.channel) {
        case "email":
          await sendEmailAlert(alert, route.recipients);
          break;
        case "slack":
          if (config.enableSlack && config.slackWebhookUrl) {
            await sendSlackAlert(alert, config.slackWebhookUrl);
          }
          break;
        case "pagerduty":
          if (config.enablePagerDuty && config.pagerDutyApiKey) {
            await sendPagerDutyAlert(
              alert,
              config.pagerDutyApiKey,
              config.onCallScheduleId
            );
          }
          break;
        case "teams":
          if (config.enableTeams && config.teamsWebhookUrl) {
            await sendTeamsAlert(alert, config.teamsWebhookUrl);
          }
          break;
      }
    } catch (error) {
      console.error(`Failed to route alert to ${route.channel}:`, error);
      success = false;
    }
  }

  return success;
}

/**
 * Send email alert
 */
async function sendEmailAlert(
  alert: {
    dealId: number;
    alertType: string;
    severity: string;
    message: string;
  },
  recipients: string[]
): Promise<void> {
  const subject = `[${alert.severity.toUpperCase()}] AI Score Alert - Deal #${alert.dealId}`;
  const body = `
Alert Type: ${alert.alertType}
Severity: ${alert.severity}
Deal ID: ${alert.dealId}

Message:
${alert.message}

Timestamp: ${new Date().toISOString()}
  `.trim();

  console.log(`Sending email alert to ${recipients.join(", ")}`);
  console.log(`Subject: ${subject}`);
  console.log(`Body: ${body}`);

  // In production, use email service (Resend, SendGrid, etc.)
}

/**
 * Send Slack alert
 */
async function sendSlackAlert(
  alert: {
    dealId: number;
    alertType: string;
    severity: string;
    message: string;
  },
  webhookUrl: string
): Promise<void> {
  const color =
    alert.severity === "critical"
      ? "danger"
      : alert.severity === "warning"
        ? "warning"
        : "good";

  const payload = {
    attachments: [
      {
        color,
        title: `AI Score Alert - Deal #${alert.dealId}`,
        fields: [
          {
            title: "Severity",
            value: alert.severity.toUpperCase(),
            short: true,
          },
          {
            title: "Alert Type",
            value: alert.alertType,
            short: true,
          },
          {
            title: "Message",
            value: alert.message,
            short: false,
          },
          {
            title: "Timestamp",
            value: new Date().toISOString(),
            short: true,
          },
        ],
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Slack webhook failed: ${response.statusText}`);
    }

    console.log("Slack alert sent successfully");
  } catch (error) {
    console.error("Failed to send Slack alert:", error);
    throw error;
  }
}

/**
 * Send PagerDuty alert
 */
async function sendPagerDutyAlert(
  alert: {
    dealId: number;
    alertType: string;
    severity: string;
    message: string;
  },
  apiKey: string,
  scheduleId?: string
): Promise<void> {
  const pdSeverity =
    alert.severity === "critical" ? "critical" : "warning";

  const payload = {
    routing_key: apiKey,
    event_action: "trigger",
    dedup_key: `deal-${alert.dealId}-${alert.alertType}`,
    payload: {
      summary: `AI Score Alert - Deal #${alert.dealId}`,
      severity: pdSeverity,
      source: "MortgageAutomator",
      custom_details: {
        deal_id: alert.dealId,
        alert_type: alert.alertType,
        message: alert.message,
        timestamp: new Date().toISOString(),
      },
    },
  };

  try {
    const response = await fetch("https://events.pagerduty.com/v2/enqueue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`PagerDuty API failed: ${response.statusText}`);
    }

    console.log("PagerDuty alert sent successfully");
  } catch (error) {
    console.error("Failed to send PagerDuty alert:", error);
    throw error;
  }
}

/**
 * Send Microsoft Teams alert
 */
async function sendTeamsAlert(
  alert: {
    dealId: number;
    alertType: string;
    severity: string;
    message: string;
  },
  webhookUrl: string
): Promise<void> {
  const themeColor =
    alert.severity === "critical"
      ? "FF0000"
      : alert.severity === "warning"
        ? "FFA500"
        : "00AA00";

  const payload = {
    "@type": "MessageCard",
    "@context": "https://schema.org/extensions",
    summary: `AI Score Alert - Deal #${alert.dealId}`,
    themeColor,
    sections: [
      {
        activityTitle: `AI Score Alert - Deal #${alert.dealId}`,
        facts: [
          {
            name: "Severity",
            value: alert.severity.toUpperCase(),
          },
          {
            name: "Alert Type",
            value: alert.alertType,
          },
          {
            name: "Message",
            value: alert.message,
          },
          {
            name: "Timestamp",
            value: new Date().toISOString(),
          },
        ],
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Teams webhook failed: ${response.statusText}`);
    }

    console.log("Teams alert sent successfully");
  } catch (error) {
    console.error("Failed to send Teams alert:", error);
    throw error;
  }
}

/**
 * Get default routing configuration
 */
export function getDefaultRoutingConfig(): AlertRoutingConfig {
  return {
    routes: [
      {
        severity: "critical",
        channel: "pagerduty",
        recipients: [],
        escalationMinutes: 15,
      },
      {
        severity: "critical",
        channel: "slack",
        recipients: ["#critical-alerts"],
      },
      {
        severity: "warning",
        channel: "email",
        recipients: ["ops@example.com"],
      },
      {
        severity: "warning",
        channel: "slack",
        recipients: ["#warnings"],
      },
      {
        severity: "info",
        channel: "email",
        recipients: ["logs@example.com"],
      },
    ],
    enablePagerDuty: false,
    enableSlack: false,
    enableTeams: false,
  };
}
