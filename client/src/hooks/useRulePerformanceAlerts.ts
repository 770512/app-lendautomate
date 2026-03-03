import { useEffect, useState, useCallback } from 'react';
import { useDeploymentMetrics } from './useDeploymentWebSocket';

/**
 * Alert Configuration for Rule Performance Monitoring
 */
export interface AlertThreshold {
  approvalRateMin: number; // Minimum acceptable approval rate (%)
  errorRateMax: number; // Maximum acceptable error rate (%)
  processingTimeMax: number; // Maximum acceptable processing time (seconds)
  throughputMin: number; // Minimum acceptable throughput (apps/hour)
}

export interface PerformanceAlert {
  id: string;
  type: 'approval_rate_low' | 'error_rate_high' | 'processing_time_high' | 'throughput_low';
  severity: 'warning' | 'critical';
  metric: string;
  currentValue: number;
  threshold: number;
  message: string;
  timestamp: number;
  resolved: boolean;
}

const DEFAULT_THRESHOLDS: AlertThreshold = {
  approvalRateMin: 75, // Alert if approval rate drops below 75%
  errorRateMax: 5, // Alert if error rate exceeds 5%
  processingTimeMax: 30, // Alert if processing time exceeds 30 seconds
  throughputMin: 100, // Alert if throughput drops below 100 apps/hour
};

/**
 * Hook for monitoring rule performance and generating alerts
 */
export function useRulePerformanceAlerts(
  deploymentId: string,
  thresholds: Partial<AlertThreshold> = {}
) {
  const metrics = useDeploymentMetrics(deploymentId);
  const [alerts, setAlerts] = useState<PerformanceAlert[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<PerformanceAlert[]>([]);

  const finalThresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };

  const checkMetrics = useCallback(() => {
    const newAlerts: PerformanceAlert[] = [];

    // Check approval rate
    if (metrics.approvalRate < finalThresholds.approvalRateMin) {
      const severity = metrics.approvalRate < finalThresholds.approvalRateMin - 10 ? 'critical' : 'warning';
      newAlerts.push({
        id: `approval-${Date.now()}`,
        type: 'approval_rate_low',
        severity,
        metric: 'Approval Rate',
        currentValue: metrics.approvalRate,
        threshold: finalThresholds.approvalRateMin,
        message: `Approval rate dropped to ${metrics.approvalRate}% (threshold: ${finalThresholds.approvalRateMin}%)`,
        timestamp: Date.now(),
        resolved: false,
      });
    }

    // Check error rate
    if (metrics.errorRate > finalThresholds.errorRateMax) {
      const severity = metrics.errorRate > finalThresholds.errorRateMax * 2 ? 'critical' : 'warning';
      newAlerts.push({
        id: `error-${Date.now()}`,
        type: 'error_rate_high',
        severity,
        metric: 'Error Rate',
        currentValue: metrics.errorRate,
        threshold: finalThresholds.errorRateMax,
        message: `Error rate increased to ${metrics.errorRate}% (threshold: ${finalThresholds.errorRateMax}%)`,
        timestamp: Date.now(),
        resolved: false,
      });
    }

    // Check processing time
    if (metrics.processingTime > finalThresholds.processingTimeMax) {
      const severity = metrics.processingTime > finalThresholds.processingTimeMax * 1.5 ? 'critical' : 'warning';
      newAlerts.push({
        id: `processing-${Date.now()}`,
        type: 'processing_time_high',
        severity,
        metric: 'Processing Time',
        currentValue: metrics.processingTime,
        threshold: finalThresholds.processingTimeMax,
        message: `Processing time increased to ${metrics.processingTime}s (threshold: ${finalThresholds.processingTimeMax}s)`,
        timestamp: Date.now(),
        resolved: false,
      });
    }

    // Check throughput
    if (metrics.throughput < finalThresholds.throughputMin) {
      const severity = metrics.throughput < finalThresholds.throughputMin * 0.5 ? 'critical' : 'warning';
      newAlerts.push({
        id: `throughput-${Date.now()}`,
        type: 'throughput_low',
        severity,
        metric: 'Throughput',
        currentValue: metrics.throughput,
        threshold: finalThresholds.throughputMin,
        message: `Throughput dropped to ${metrics.throughput} apps/hour (threshold: ${finalThresholds.throughputMin})`,
        timestamp: Date.now(),
        resolved: false,
      });
    }

    // Update active alerts
    setActiveAlerts(newAlerts);

    // Add to history
    setAlerts((prev) => [...newAlerts, ...prev].slice(0, 100)); // Keep last 100 alerts
  }, [metrics, finalThresholds]);

  // Check metrics on update
  useEffect(() => {
    checkMetrics();
  }, [metrics, checkMetrics]);

  const dismissAlert = useCallback((alertId: string) => {
    setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId));
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, resolved: true } : a))
    );
  }, []);

  const dismissAllAlerts = useCallback(() => {
    setActiveAlerts([]);
    setAlerts((prev) => prev.map((a) => ({ ...a, resolved: true })));
  }, []);

  const getCriticalAlerts = useCallback(() => {
    return activeAlerts.filter((a) => a.severity === 'critical');
  }, [activeAlerts]);

  const getWarningAlerts = useCallback(() => {
    return activeAlerts.filter((a) => a.severity === 'warning');
  }, [activeAlerts]);

  return {
    alerts,
    activeAlerts,
    criticalAlerts: getCriticalAlerts(),
    warningAlerts: getWarningAlerts(),
    dismissAlert,
    dismissAllAlerts,
    hasAlerts: activeAlerts.length > 0,
    hasCriticalAlerts: getCriticalAlerts().length > 0,
  };
}

/**
 * Hook for managing alert thresholds
 */
export function useAlertThresholds(initialThresholds: Partial<AlertThreshold> = {}) {
  const [thresholds, setThresholds] = useState<AlertThreshold>({
    ...DEFAULT_THRESHOLDS,
    ...initialThresholds,
  });

  const updateThreshold = useCallback(
    (key: keyof AlertThreshold, value: number) => {
      setThresholds((prev) => ({
        ...prev,
        [key]: value,
      }));
    },
    []
  );

  const resetThresholds = useCallback(() => {
    setThresholds(DEFAULT_THRESHOLDS);
  }, []);

  return {
    thresholds,
    updateThreshold,
    resetThresholds,
  };
}

/**
 * Hook for alert notifications
 */
export function useAlertNotifications(alerts: PerformanceAlert[]) {
  const [notifications, setNotifications] = useState<PerformanceAlert[]>([]);

  useEffect(() => {
    // Add new critical alerts as notifications
    const criticalAlerts = alerts.filter((a) => a.severity === 'critical' && !a.resolved);
    if (criticalAlerts.length > 0) {
      setNotifications((prev) => [...criticalAlerts, ...prev].slice(0, 50));

      // Play notification sound if available
      if ('Notification' in window && Notification.permission === 'granted') {
        criticalAlerts.forEach((alert) => {
          new Notification('Rule Performance Alert', {
            body: alert.message,
            icon: '⚠️',
            tag: alert.id,
          });
        });
      }
    }
  }, [alerts]);

  const clearNotification = useCallback((alertId: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== alertId));
  }, []);

  return {
    notifications,
    clearNotification,
  };
}
