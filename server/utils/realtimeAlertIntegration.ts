import { notifyOwner } from '../_core/notification';

export interface DegradationAlert {
  alertId: string;
  patternId: string;
  patternName: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  degradationType: 'performance' | 'false_positive' | 'error_rate' | 'health_score';
  currentValue: number;
  previousValue: number;
  changePercentage: number;
  threshold: number;
  affectedUsers: number;
  detectedAt: Date;
  incidentTimelineUrl: string;
  rollbackUrl: string;
}

export interface AlertNotificationPayload {
  title: string;
  content: string;
  severity: string;
  actionButtons: Array<{
    label: string;
    url: string;
    action: string;
  }>;
  metadata: Record<string, unknown>;
}

export class RealtimeAlertIntegration {
  /**
   * Create degradation alert
   */
  static createDegradationAlert(
    patternId: string,
    patternName: string,
    degradationType: string,
    currentValue: number,
    previousValue: number,
    threshold: number,
    affectedUsers: number,
    incidentTimelineUrl: string,
    rollbackUrl: string
  ): DegradationAlert {
    const changePercentage = ((previousValue - currentValue) / previousValue) * 100;
    const severity = this.calculateSeverity(changePercentage, affectedUsers);

    return {
      alertId: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patternId,
      patternName,
      severity,
      degradationType: degradationType as 'performance' | 'false_positive' | 'error_rate' | 'health_score',
      currentValue,
      previousValue,
      changePercentage,
      threshold,
      affectedUsers,
      detectedAt: new Date(),
      incidentTimelineUrl,
      rollbackUrl,
    };
  }

  /**
   * Calculate alert severity based on degradation metrics
   */
  static calculateSeverity(changePercentage: number, affectedUsers: number): 'low' | 'medium' | 'high' | 'critical' {
    const severityScore = Math.abs(changePercentage) * 0.6 + (affectedUsers / 1000) * 0.4;

    if (severityScore >= 80) return 'critical';
    if (severityScore >= 50) return 'high';
    if (severityScore >= 20) return 'medium';
    return 'low';
  }

  /**
   * Format alert for notification
   */
  static formatAlertNotification(alert: DegradationAlert): AlertNotificationPayload {
    const severityEmoji = {
      low: '⚠️',
      medium: '⚠️⚠️',
      high: '🔴',
      critical: '🚨',
    };

    const degradationLabel = {
      performance: 'Performance Degradation',
      false_positive: 'False Positive Spike',
      error_rate: 'Error Rate Increase',
      health_score: 'Health Score Decline',
    };

    return {
      title: `${severityEmoji[alert.severity]} Pattern Alert: ${alert.patternName}`,
      content: `
${degradationLabel[alert.degradationType]} Detected

Pattern: ${alert.patternName}
Severity: ${alert.severity.toUpperCase()}
Change: ${Math.abs(alert.changePercentage).toFixed(1)}% degradation
Current Value: ${alert.currentValue.toFixed(2)}
Previous Value: ${alert.previousValue.toFixed(2)}
Affected Users: ${alert.affectedUsers}
Detected At: ${alert.detectedAt.toISOString()}
      `.trim(),
      severity: alert.severity,
      actionButtons: [
        {
          label: 'View Incident Timeline',
          url: alert.incidentTimelineUrl,
          action: 'view_timeline',
        },
        {
          label: 'Initiate Rollback',
          url: alert.rollbackUrl,
          action: 'initiate_rollback',
        },
      ],
      metadata: {
        alertId: alert.alertId,
        patternId: alert.patternId,
        degradationType: alert.degradationType,
        changePercentage: alert.changePercentage,
        affectedUsers: alert.affectedUsers,
      },
    };
  }

  /**
   * Send alert notification to owner
   */
  static async sendAlertNotification(alert: DegradationAlert): Promise<boolean> {
    try {
      const notification = this.formatAlertNotification(alert);

      const result = await notifyOwner({
        title: notification.title,
        content: notification.content,
      });

      return result;
    } catch (error) {
      console.error('[RealtimeAlertIntegration] Failed to send alert notification:', error);
      return false;
    }
  }

  /**
   * Send batch alerts
   */
  static async sendBatchAlerts(alerts: DegradationAlert[]): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();

    for (const alert of alerts) {
      const success = await this.sendAlertNotification(alert);
      results.set(alert.alertId, success);
    }

    return results;
  }

  /**
   * Create Slack-formatted alert message
   */
  static formatSlackAlert(alert: DegradationAlert): Record<string, unknown> {
    const severityColor = {
      low: '#FFA500',
      medium: '#FF8C00',
      high: '#FF4500',
      critical: '#DC143C',
    };

    const degradationLabel = {
      performance: 'Performance Degradation',
      false_positive: 'False Positive Spike',
      error_rate: 'Error Rate Increase',
      health_score: 'Health Score Decline',
    };

    return {
      attachments: [
        {
          color: severityColor[alert.severity],
          title: `Pattern Alert: ${alert.patternName}`,
          text: degradationLabel[alert.degradationType],
          fields: [
            {
              title: 'Severity',
              value: alert.severity.toUpperCase(),
              short: true,
            },
            {
              title: 'Change',
              value: `${Math.abs(alert.changePercentage).toFixed(1)}% degradation`,
              short: true,
            },
            {
              title: 'Current Value',
              value: alert.currentValue.toFixed(2),
              short: true,
            },
            {
              title: 'Previous Value',
              value: alert.previousValue.toFixed(2),
              short: true,
            },
            {
              title: 'Affected Users',
              value: alert.affectedUsers.toString(),
              short: true,
            },
            {
              title: 'Detected At',
              value: alert.detectedAt.toISOString(),
              short: true,
            },
          ],
          actions: [
            {
              type: 'button',
              text: 'View Incident Timeline',
              url: alert.incidentTimelineUrl,
            },
            {
              type: 'button',
              text: 'Initiate Rollback',
              url: alert.rollbackUrl,
            },
          ],
          footer: 'Pattern Degradation Alert',
          ts: Math.floor(alert.detectedAt.getTime() / 1000),
        },
      ],
    };
  }

  /**
   * Determine if alert should be sent based on cooldown
   */
  static shouldSendAlert(
    lastAlertTime: Date | null,
    cooldownMinutes: number = 5
  ): boolean {
    if (!lastAlertTime) return true;

    const now = new Date();
    const timeSinceLastAlert = (now.getTime() - lastAlertTime.getTime()) / 1000 / 60;

    return timeSinceLastAlert >= cooldownMinutes;
  }

  /**
   * Generate alert summary for dashboard
   */
  static generateAlertSummary(alerts: DegradationAlert[]): Record<string, unknown> {
    const bySeverity = {
      critical: alerts.filter(a => a.severity === 'critical').length,
      high: alerts.filter(a => a.severity === 'high').length,
      medium: alerts.filter(a => a.severity === 'medium').length,
      low: alerts.filter(a => a.severity === 'low').length,
    };

    const byType = {
      performance: alerts.filter(a => a.degradationType === 'performance').length,
      false_positive: alerts.filter(a => a.degradationType === 'false_positive').length,
      error_rate: alerts.filter(a => a.degradationType === 'error_rate').length,
      health_score: alerts.filter(a => a.degradationType === 'health_score').length,
    };

    const totalAffectedUsers = alerts.reduce((sum, a) => sum + a.affectedUsers, 0);
    const averageChangePercentage = alerts.length > 0
      ? alerts.reduce((sum, a) => sum + Math.abs(a.changePercentage), 0) / alerts.length
      : 0;

    return {
      totalAlerts: alerts.length,
      bySeverity,
      byType,
      totalAffectedUsers,
      averageChangePercentage: averageChangePercentage.toFixed(2),
      mostRecentAlert: alerts.length > 0 ? alerts[0].detectedAt : null,
      oldestAlert: alerts.length > 0 ? alerts[alerts.length - 1].detectedAt : null,
    };
  }
}
