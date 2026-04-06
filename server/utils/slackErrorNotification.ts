/**
 * Slack Integration for Critical Error Notifications
 * Sends real-time alerts to Slack when critical errors occur
 */

interface ErrorNotificationPayload {
  errorType: string;
  errorMessage: string;
  affectedPage: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  componentStack?: string;
  timestamp: string;
  userId?: number;
  errorId?: string;
}

interface SlackConfig {
  webhookUrl: string;
  channel?: string;
  mentionOnCritical?: boolean;
  minSeverity?: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Format error data for Slack message
 */
function formatErrorForSlack(error: ErrorNotificationPayload): {
  title: string;
  color: string;
  fields: Array<{ title: string; value: string; short: boolean }>;
} {
  const severityColors = {
    critical: '#dc2626',
    high: '#ef4444',
    medium: '#f59e0b',
    low: '#10b981',
  };

  const severityEmoji = {
    critical: '🚨',
    high: '⚠️',
    medium: '⚡',
    low: 'ℹ️',
  };

  return {
    title: `${severityEmoji[error.severity]} ${error.errorType} - ${error.severity.toUpperCase()}`,
    color: severityColors[error.severity],
    fields: [
      {
        title: 'Error Message',
        value: error.errorMessage,
        short: false,
      },
      {
        title: 'Affected Page',
        value: error.affectedPage || 'Unknown',
        short: true,
      },
      {
        title: 'Severity',
        value: error.severity.toUpperCase(),
        short: true,
      },
      {
        title: 'Timestamp',
        value: new Date(error.timestamp).toLocaleString(),
        short: true,
      },
      {
        title: 'User ID',
        value: error.userId?.toString() || 'Anonymous',
        short: true,
      },
      ...(error.componentStack
        ? [
            {
              title: 'Component Stack',
              value: `\`\`\`${error.componentStack.substring(0, 500)}${error.componentStack.length > 500 ? '...' : ''}\`\`\``,
              short: false,
            },
          ]
        : []),
    ],
  };
}

/**
 * Send error notification to Slack
 */
export async function sendErrorToSlack(
  error: ErrorNotificationPayload,
  config: SlackConfig
): Promise<boolean> {
  try {
    // Check if error severity meets minimum threshold
    const severityLevels = { low: 1, medium: 2, high: 3, critical: 4 };
    const minLevel = severityLevels[config.minSeverity || 'high'];
    const errorLevel = severityLevels[error.severity];

    if (errorLevel < minLevel) {
      console.log(`[SlackNotification] Error severity ${error.severity} below threshold ${config.minSeverity}`);
      return false;
    }

    // Format error for Slack
    const formatted = formatErrorForSlack(error);

    // Build Slack message
    const slackMessage = {
      channel: config.channel,
      attachments: [
        {
          color: formatted.color,
          title: formatted.title,
          title_link: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/admin/error-resolution`,
          fields: formatted.fields,
          footer: 'Error Tracking System',
          ts: Math.floor(new Date(error.timestamp).getTime() / 1000),
          actions: [
            {
              type: 'button',
              text: 'View in Dashboard',
              url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/admin/error-resolution`,
            },
            {
              type: 'button',
              text: 'View Trends',
              url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/admin/error-trends`,
            },
          ],
        },
      ],
    };

    // Add mention for critical errors
    if (error.severity === 'critical' && config.mentionOnCritical) {
      slackMessage.attachments[0].pretext = '<!channel> Critical error detected!';
    }

    // Send to Slack
    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(slackMessage),
    });

    if (!response.ok) {
      console.error(`[SlackNotification] Failed to send to Slack: ${response.statusText}`);
      return false;
    }

    console.log(`[SlackNotification] Error notification sent to Slack: ${error.errorType}`);
    return true;
  } catch (error) {
    console.error('[SlackNotification] Error sending to Slack:', error);
    return false;
  }
}

/**
 * Batch send multiple errors to Slack
 */
export async function sendErrorBatchToSlack(
  errors: ErrorNotificationPayload[],
  config: SlackConfig
): Promise<number> {
  let successCount = 0;

  for (const error of errors) {
    const success = await sendErrorToSlack(error, config);
    if (success) {
      successCount++;
    }

    // Rate limit: wait 500ms between requests
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return successCount;
}

/**
 * Get Slack configuration from environment
 */
export function getSlackConfig(): SlackConfig | null {
  const webhookUrl = process.env.SLACK_ERROR_WEBHOOK_URL;

  if (!webhookUrl) {
    console.warn('[SlackNotification] SLACK_ERROR_WEBHOOK_URL not configured');
    return null;
  }

  return {
    webhookUrl,
    channel: process.env.SLACK_ERROR_CHANNEL,
    mentionOnCritical: process.env.SLACK_MENTION_ON_CRITICAL === 'true',
    minSeverity: (process.env.SLACK_MIN_SEVERITY as any) || 'high',
  };
}

/**
 * Test Slack webhook connectivity
 */
export async function testSlackWebhook(webhookUrl: string): Promise<boolean> {
  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: '✅ Slack webhook test successful - Error tracking integration is working!',
      }),
    });

    return response.ok;
  } catch (error) {
    console.error('[SlackNotification] Webhook test failed:', error);
    return false;
  }
}
