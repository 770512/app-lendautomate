/**
 * Delivery Metrics Tracker
 * Tracks email delivery metrics and statistics
 */

/**
 * Delivery metrics
 */
export interface DeliveryMetrics {
  timestamp: number;
  sent: number;
  delivered: number;
  bounced: number;
  complained: number;
  opened: number;
  clicked: number;
  failed: number;
}

/**
 * Delivery rate calculation
 */
export interface DeliveryRate {
  sent: number;
  delivered: number;
  deliveryRate: number; // percentage
  bounceRate: number; // percentage
  complaintRate: number; // percentage
  openRate: number; // percentage
  clickRate: number; // percentage
}

/**
 * In-memory metrics store (in production, would use database)
 */
const metricsStore: Map<string, DeliveryMetrics> = new Map();

/**
 * Record email sent
 */
export function recordEmailSent(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.sent++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email sent recorded:", {
    emailId,
    totalSent: metrics.sent,
  });
}

/**
 * Record email delivered
 */
export function recordEmailDelivered(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.delivered++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email delivered recorded:", {
    emailId,
    totalDelivered: metrics.delivered,
  });
}

/**
 * Record email bounced
 */
export function recordEmailBounced(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.bounced++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email bounce recorded:", {
    emailId,
    totalBounced: metrics.bounced,
  });
}

/**
 * Record email complained
 */
export function recordEmailComplained(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.complained++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email complaint recorded:", {
    emailId,
    totalComplaints: metrics.complained,
  });
}

/**
 * Record email opened
 */
export function recordEmailOpened(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.opened++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email open recorded:", {
    emailId,
    totalOpened: metrics.opened,
  });
}

/**
 * Record email clicked
 */
export function recordEmailClicked(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.clicked++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email click recorded:", {
    emailId,
    totalClicked: metrics.clicked,
  });
}

/**
 * Record email failed
 */
export function recordEmailFailed(emailId: string): void {
  const key = getMetricsKey();
  const metrics = metricsStore.get(key) || getEmptyMetrics();

  metrics.failed++;
  metricsStore.set(key, metrics);

  console.log("[DeliveryMetrics] Email failure recorded:", {
    emailId,
    totalFailed: metrics.failed,
  });
}

/**
 * Get current metrics
 */
export function getCurrentMetrics(): DeliveryMetrics {
  const key = getMetricsKey();
  return metricsStore.get(key) || getEmptyMetrics();
}

/**
 * Get metrics for date range
 */
export function getMetricsForRange(startDate: Date, endDate: Date): DeliveryMetrics {
  // In production, would query database for date range
  // For now, return current metrics

  return getCurrentMetrics();
}

/**
 * Calculate delivery rate
 */
export function calculateDeliveryRate(metrics: DeliveryMetrics): DeliveryRate {
  const sent = metrics.sent || 1; // Avoid division by zero

  return {
    sent: metrics.sent,
    delivered: metrics.delivered,
    deliveryRate: Math.round((metrics.delivered / sent) * 100),
    bounceRate: Math.round((metrics.bounced / sent) * 100),
    complaintRate: Math.round((metrics.complained / sent) * 100),
    openRate: Math.round((metrics.opened / sent) * 100),
    clickRate: Math.round((metrics.clicked / sent) * 100),
  };
}

/**
 * Get delivery rate summary
 */
export function getDeliveryRateSummary(): DeliveryRate {
  const metrics = getCurrentMetrics();
  return calculateDeliveryRate(metrics);
}

/**
 * Reset metrics (for testing)
 */
export function resetMetrics(): void {
  metricsStore.clear();
  console.log("[DeliveryMetrics] Metrics reset");
}

/**
 * Get metrics key (date-based)
 */
function getMetricsKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/**
 * Get empty metrics object
 */
function getEmptyMetrics(): DeliveryMetrics {
  return {
    timestamp: Date.now(),
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    opened: 0,
    clicked: 0,
    failed: 0,
  };
}

/**
 * Get metrics history (last N days)
 */
export function getMetricsHistory(days: number = 7): DeliveryMetrics[] {
  // In production, would query database
  // For now, return current metrics only

  return [getCurrentMetrics()];
}

/**
 * Alert on low delivery rate
 */
export function checkDeliveryRateHealth(): {
  healthy: boolean;
  warnings: string[];
} {
  const rate = getDeliveryRateSummary();
  const warnings: string[] = [];

  if (rate.deliveryRate < 95) {
    warnings.push(`Low delivery rate: ${rate.deliveryRate}%`);
  }

  if (rate.bounceRate > 5) {
    warnings.push(`High bounce rate: ${rate.bounceRate}%`);
  }

  if (rate.complaintRate > 0.1) {
    warnings.push(`High complaint rate: ${rate.complaintRate}%`);
  }

  return {
    healthy: warnings.length === 0,
    warnings,
  };
}

/**
 * Export metrics tracker instance
 */
export const deliveryMetrics = {
  recordEmailSent,
  recordEmailDelivered,
  recordEmailBounced,
  recordEmailComplained,
  recordEmailOpened,
  recordEmailClicked,
  recordEmailFailed,
  getCurrentMetrics,
  getMetricsForRange,
  calculateDeliveryRate,
  getDeliveryRateSummary,
  resetMetrics,
  getMetricsHistory,
  checkDeliveryRateHealth,
};
