/**
 * Provider Status Notifications
 * Sends owner notifications when critical providers become unavailable
 */

export interface ProviderStatusAlert {
  providerName: string;
  status: 'available' | 'unavailable' | 'degraded';
  reason?: string;
  recoveryAttempts?: number;
  timestamp: Date;
}

/**
 * Format a provider status alert for notification
 */
export function formatProviderAlert(alert: ProviderStatusAlert): {
  title: string;
  content: string;
} {
  const statusEmoji = {
    available: '✓',
    unavailable: '⚠️',
    degraded: '⚡',
  };

  const emoji = statusEmoji[alert.status];

  if (alert.status === 'unavailable') {
    return {
      title: `${emoji} Critical: ${alert.providerName} Provider Unavailable`,
      content: `The ${alert.providerName} provider has become unavailable.

Reason: ${alert.reason || 'Unknown'}

Recovery Suggestions:
• Check the Provider Health Dashboard for detailed diagnostics
• Verify network connectivity and external service status
• Review recent error logs for related failures
• Recovery attempts: ${alert.recoveryAttempts || 0}

Quick Action: Navigate to /admin/provider-health to view detailed status and recovery options.`,
    };
  }

  if (alert.status === 'degraded') {
    return {
      title: `${emoji} Warning: ${alert.providerName} Provider Degraded`,
      content: `The ${alert.providerName} provider is experiencing degraded performance.

Reason: ${alert.reason || 'Unknown'}

Recommended Actions:
• Monitor the provider health dashboard for recovery
• Check system resources and network conditions
• Review recent error logs for patterns

Status Page: /admin/provider-health`,
    };
  }

  return {
    title: `${emoji} ${alert.providerName} Provider Recovered`,
    content: `The ${alert.providerName} provider has returned to normal operation.

All systems are functioning as expected. No action required.`,
  };
}

/**
 * Create a provider status alert
 */
export function createProviderAlert(
  providerName: string,
  status: 'available' | 'unavailable' | 'degraded',
  reason?: string,
  recoveryAttempts?: number
): ProviderStatusAlert {
  return {
    providerName,
    status,
    reason,
    recoveryAttempts,
    timestamp: new Date(),
  };
}

/**
 * Determine if an alert should trigger a notification
 */
export function shouldNotifyForAlert(alert: ProviderStatusAlert): boolean {
  // Only notify for unavailable or degraded status
  // Don't spam notifications for recovered providers unless explicitly requested
  return alert.status === 'unavailable' || alert.status === 'degraded';
}

/**
 * Get recovery suggestions based on provider name
 */
export function getRecoverySuggestions(providerName: string): string[] {
  const suggestions: Record<string, string[]> = {
    HelpProvider: [
      'Verify HelpProvider is wrapped in main.tsx',
      'Check browser console for context errors',
      'Clear localStorage and refresh',
      'Verify all required dependencies are installed',
    ],
    RealtimeNotificationProvider: [
      'Check WebSocket connection status',
      'Verify Socket.IO client is properly initialized',
      'Check network connectivity',
      'Review server logs for connection errors',
    ],
    ThemeProvider: [
      'Verify ThemeProvider is initialized in main.tsx',
      'Check CSS variables in index.css',
      'Clear browser cache',
      'Verify localStorage theme preference is valid',
    ],
    AuthContext: [
      'Verify authentication tokens are valid',
      'Check OAuth configuration',
      'Clear session cookies and re-authenticate',
      'Review auth server logs',
    ],
  };

  return suggestions[providerName] || [
    'Check provider initialization in main.tsx',
    'Review browser console for errors',
    'Verify all dependencies are installed',
    'Check network connectivity',
  ];
}

/**
 * Format alert for logging
 */
export function formatAlertForLog(alert: ProviderStatusAlert): string {
  const lines = [
    `[${alert.timestamp.toISOString()}] Provider Status Alert`,
    `Provider: ${alert.providerName}`,
    `Status: ${alert.status}`,
  ];

  if (alert.reason) {
    lines.push(`Reason: ${alert.reason}`);
  }

  if (alert.recoveryAttempts !== undefined) {
    lines.push(`Recovery Attempts: ${alert.recoveryAttempts}`);
  }

  return lines.join('\n');
}
