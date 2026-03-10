/**
 * Audit Log Alerts System
 * Monitors notification metrics and triggers alerts based on rules
 */

/**
 * Alert rule configuration
 */
export interface AlertRule {
  id: string;
  name: string;
  enabled: boolean;
  metric: "bounce_rate" | "complaint_rate" | "delivery_rate" | "error_rate";
  threshold: number; // Percentage (0-100)
  timeWindow: number; // Minutes
  operator: ">" | "<" | "==" | ">=";
  actions: AlertAction[];
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Alert action (Slack, email, webhook)
 */
export interface AlertAction {
  type: "slack" | "email" | "webhook" | "in_app";
  target: string; // Slack channel, email, webhook URL, or user ID
  message?: string;
  enabled: boolean;
}

/**
 * Alert event
 */
export interface AlertEvent {
  id: string;
  ruleId: string;
  ruleName: string;
  metric: string;
  currentValue: number;
  threshold: number;
  triggered: boolean;
  triggeredAt?: Date;
  acknowledgedAt?: Date;
  acknowledgedBy?: string;
  message: string;
}

/**
 * Metrics snapshot
 */
export interface MetricsSnapshot {
  timestamp: Date;
  bounceRate: number;
  complaintRate: number;
  deliveryRate: number;
  errorRate: number;
  totalSent: number;
  totalDelivered: number;
  totalBounced: number;
  totalComplaints: number;
  totalErrors: number;
}

/**
 * Default alert rules
 */
export const DEFAULT_ALERT_RULES: AlertRule[] = [
  {
    id: "bounce_rate_high",
    name: "High Bounce Rate",
    enabled: true,
    metric: "bounce_rate",
    threshold: 5, // 5%
    timeWindow: 60, // 1 hour
    operator: ">",
    actions: [
      {
        type: "slack",
        target: "#alerts",
        enabled: true,
      },
      {
        type: "email",
        target: "admin@example.com",
        enabled: true,
      },
    ],
  },
  {
    id: "complaint_rate_high",
    name: "High Complaint Rate",
    enabled: true,
    metric: "complaint_rate",
    threshold: 0.1, // 0.1%
    timeWindow: 60,
    operator: ">",
    actions: [
      {
        type: "slack",
        target: "#alerts",
        enabled: true,
      },
    ],
  },
  {
    id: "delivery_rate_low",
    name: "Low Delivery Rate",
    enabled: true,
    metric: "delivery_rate",
    threshold: 95, // 95%
    timeWindow: 60,
    operator: "<",
    actions: [
      {
        type: "slack",
        target: "#alerts",
        enabled: true,
      },
    ],
  },
];

/**
 * Audit Log Alerts Service
 */
export class AuditLogAlertsService {
  private rules: Map<string, AlertRule> = new Map();
  private alertHistory: AlertEvent[] = [];
  private metricsHistory: MetricsSnapshot[] = [];

  constructor(rules: AlertRule[] = DEFAULT_ALERT_RULES) {
    rules.forEach((rule) => {
      this.rules.set(rule.id, rule);
    });
    console.log("[AuditLogAlerts] Service initialized with", rules.length, "rules");
  }

  /**
   * Add alert rule
   */
  addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
    console.log("[AuditLogAlerts] Rule added:", rule.name);
  }

  /**
   * Remove alert rule
   */
  removeRule(ruleId: string): boolean {
    const removed = this.rules.delete(ruleId);
    if (removed) {
      console.log("[AuditLogAlerts] Rule removed:", ruleId);
    }
    return removed;
  }

  /**
   * Update alert rule
   */
  updateRule(ruleId: string, updates: Partial<AlertRule>): boolean {
    const rule = this.rules.get(ruleId);
    if (!rule) return false;

    const updated = { ...rule, ...updates };
    this.rules.set(ruleId, updated);
    console.log("[AuditLogAlerts] Rule updated:", ruleId);
    return true;
  }

  /**
   * Get all rules
   */
  getRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Get rule by ID
   */
  getRule(ruleId: string): AlertRule | undefined {
    return this.rules.get(ruleId);
  }

  /**
   * Enable rule
   */
  enableRule(ruleId: string): boolean {
    return this.updateRule(ruleId, { enabled: true });
  }

  /**
   * Disable rule
   */
  disableRule(ruleId: string): boolean {
    return this.updateRule(ruleId, { enabled: false });
  }

  /**
   * Evaluate metrics against rules
   */
  async evaluateMetrics(metrics: MetricsSnapshot): Promise<AlertEvent[]> {
    console.log("[AuditLogAlerts] Evaluating metrics:", {
      bounceRate: metrics.bounceRate,
      complaintRate: metrics.complaintRate,
      deliveryRate: metrics.deliveryRate,
    });

    this.metricsHistory.push(metrics);

    const alerts: AlertEvent[] = [];

    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      const triggered = this.checkRuleCondition(rule, metrics);

      if (triggered) {
        const alert: AlertEvent = {
          id: `alert_${Date.now()}_${Math.random()}`,
          ruleId: rule.id,
          ruleName: rule.name,
          metric: rule.metric,
          currentValue: this.getMetricValue(metrics, rule.metric),
          threshold: rule.threshold,
          triggered: true,
          triggeredAt: new Date(),
          message: this.buildAlertMessage(rule, metrics),
        };

        alerts.push(alert);
        this.alertHistory.push(alert);

        console.log("[AuditLogAlerts] Alert triggered:", alert.ruleName);

        // Execute actions
        await this.executeActions(rule, alert);
      }
    }

    return alerts;
  }

  /**
   * Check if rule condition is met
   */
  private checkRuleCondition(rule: AlertRule, metrics: MetricsSnapshot): boolean {
    const value = this.getMetricValue(metrics, rule.metric);

    switch (rule.operator) {
      case ">":
        return value > rule.threshold;
      case "<":
        return value < rule.threshold;
      case ">=":
        return value >= rule.threshold;
      case "==":
        return value === rule.threshold;
      default:
        return false;
    }
  }

  /**
   * Get metric value from snapshot
   */
  private getMetricValue(metrics: MetricsSnapshot, metric: string): number {
    switch (metric) {
      case "bounce_rate":
        return metrics.bounceRate;
      case "complaint_rate":
        return metrics.complaintRate;
      case "delivery_rate":
        return metrics.deliveryRate;
      case "error_rate":
        return metrics.errorRate;
      default:
        return 0;
    }
  }

  /**
   * Build alert message
   */
  private buildAlertMessage(rule: AlertRule, metrics: MetricsSnapshot): string {
    const value = this.getMetricValue(metrics, rule.metric);
    return `Alert: ${rule.name} - Current value: ${value.toFixed(2)}% (threshold: ${rule.threshold}%)`;
  }

  /**
   * Execute alert actions
   */
  private async executeActions(rule: AlertRule, alert: AlertEvent): Promise<void> {
    for (const action of rule.actions) {
      if (!action.enabled) continue;

      try {
        switch (action.type) {
          case "slack":
            await this.sendSlackAlert(action.target, alert);
            break;
          case "email":
            await this.sendEmailAlert(action.target, alert);
            break;
          case "webhook":
            await this.sendWebhookAlert(action.target, alert);
            break;
          case "in_app":
            await this.createInAppAlert(action.target, alert);
            break;
        }
      } catch (error) {
        console.error("[AuditLogAlerts] Error executing action:", error);
      }
    }
  }

  /**
   * Send Slack alert
   */
  private async sendSlackAlert(channel: string, alert: AlertEvent): Promise<void> {
    console.log("[AuditLogAlerts] Sending Slack alert to", channel);
    // In production, would call Slack API
    // For now, just log
  }

  /**
   * Send email alert
   */
  private async sendEmailAlert(email: string, alert: AlertEvent): Promise<void> {
    console.log("[AuditLogAlerts] Sending email alert to", email);
    // In production, would call email service (Resend, SendGrid, etc.)
    // For now, just log
  }

  /**
   * Send webhook alert
   */
  private async sendWebhookAlert(webhookUrl: string, alert: AlertEvent): Promise<void> {
    console.log("[AuditLogAlerts] Sending webhook alert to", webhookUrl);
    // In production, would POST to webhook URL
    // For now, just log
  }

  /**
   * Create in-app alert
   */
  private async createInAppAlert(userId: string, alert: AlertEvent): Promise<void> {
    console.log("[AuditLogAlerts] Creating in-app alert for user", userId);
    // In production, would create notification in database
    // For now, just log
  }

  /**
   * Get alert history
   */
  getAlertHistory(limit: number = 100): AlertEvent[] {
    return this.alertHistory.slice(-limit);
  }

  /**
   * Acknowledge alert
   */
  acknowledgeAlert(alertId: string, userId: string): boolean {
    const alert = this.alertHistory.find((a) => a.id === alertId);
    if (!alert) return false;

    alert.acknowledgedAt = new Date();
    alert.acknowledgedBy = userId;
    console.log("[AuditLogAlerts] Alert acknowledged:", alertId);
    return true;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit: number = 100): MetricsSnapshot[] {
    return this.metricsHistory.slice(-limit);
  }

  /**
   * Get alert statistics
   */
  getAlertStatistics(): {
    totalAlerts: number;
    acknowledgedAlerts: number;
    unacknowledgedAlerts: number;
    alertsByRule: Record<string, number>;
  } {
    const totalAlerts = this.alertHistory.length;
    const acknowledgedAlerts = this.alertHistory.filter((a) => a.acknowledgedAt).length;
    const unacknowledgedAlerts = totalAlerts - acknowledgedAlerts;

    const alertsByRule: Record<string, number> = {};
    this.alertHistory.forEach((alert) => {
      alertsByRule[alert.ruleName] = (alertsByRule[alert.ruleName] || 0) + 1;
    });

    return {
      totalAlerts,
      acknowledgedAlerts,
      unacknowledgedAlerts,
      alertsByRule,
    };
  }
}

/**
 * Create alerts service instance
 */
export function createAlertsService(rules?: AlertRule[]): AuditLogAlertsService {
  return new AuditLogAlertsService(rules);
}

/**
 * Export alerts service
 */
export const auditLogAlerts = {
  createAlertsService,
  DEFAULT_ALERT_RULES,
};
