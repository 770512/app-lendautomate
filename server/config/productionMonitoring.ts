/**
 * Production Monitoring Configuration
 * Defines SLA thresholds and alert configuration for production environment
 */

export interface SLAThreshold {
  name: string;
  metric: string;
  warning: number;
  critical: number;
  unit: string;
  description: string;
}

export interface MonitoringConfig {
  environment: "development" | "staging" | "production";
  enabled: boolean;
  slaThresholds: SLAThreshold[];
  alertingChannels: {
    email: boolean;
    slack: boolean;
    pagerduty: boolean;
    webhook: boolean;
  };
  retentionDays: number;
  samplingRate: number; // 0-1, 1 = 100%
}

/**
 * Production SLA Thresholds
 * Conservative thresholds to minimize false positives
 */
export const PRODUCTION_SLA_THRESHOLDS: SLAThreshold[] = [
  {
    name: "Error Rate",
    metric: "error_rate",
    warning: 5, // 5% error rate triggers warning
    critical: 10, // 10% error rate triggers critical
    unit: "%",
    description: "Percentage of requests returning 4xx/5xx status codes",
  },
  {
    name: "Response Time (p95)",
    metric: "response_time_p95",
    warning: 2000, // 2 seconds
    critical: 5000, // 5 seconds
    unit: "ms",
    description: "95th percentile response time for API requests",
  },
  {
    name: "Response Time (p99)",
    metric: "response_time_p99",
    warning: 5000, // 5 seconds
    critical: 10000, // 10 seconds
    unit: "ms",
    description: "99th percentile response time for API requests",
  },
  {
    name: "API Availability",
    metric: "api_availability",
    warning: 99, // 99% uptime
    critical: 95, // 95% uptime
    unit: "%",
    description: "Percentage of successful API requests",
  },
  {
    name: "Database Query Time",
    metric: "db_query_time_p95",
    warning: 1000, // 1 second
    critical: 3000, // 3 seconds
    unit: "ms",
    description: "95th percentile database query execution time",
  },
  {
    name: "Cache Hit Rate",
    metric: "cache_hit_rate",
    warning: 70, // 70% hit rate
    critical: 50, // 50% hit rate
    unit: "%",
    description: "Percentage of cache hits for frequently accessed data",
  },
  {
    name: "Concurrent Connections",
    metric: "concurrent_connections",
    warning: 80, // 80% of limit
    critical: 95, // 95% of limit
    unit: "%",
    description: "Percentage of maximum concurrent connections in use",
  },
  {
    name: "Memory Usage",
    metric: "memory_usage",
    warning: 80, // 80% of available
    critical: 95, // 95% of available
    unit: "%",
    description: "Percentage of available memory in use",
  },
  {
    name: "Disk Usage",
    metric: "disk_usage",
    warning: 80, // 80% of capacity
    critical: 95, // 95% of capacity
    unit: "%",
    description: "Percentage of disk capacity in use",
  },
  {
    name: "Alert Processing Latency",
    metric: "alert_latency",
    warning: 500, // 500ms
    critical: 2000, // 2 seconds
    unit: "ms",
    description: "Time from alert trigger to delivery",
  },
];

/**
 * Staging SLA Thresholds
 * More relaxed thresholds for staging environment
 */
export const STAGING_SLA_THRESHOLDS: SLAThreshold[] = [
  {
    name: "Error Rate",
    metric: "error_rate",
    warning: 10, // 10% error rate
    critical: 20, // 20% error rate
    unit: "%",
    description: "Percentage of requests returning 4xx/5xx status codes",
  },
  {
    name: "Response Time (p95)",
    metric: "response_time_p95",
    warning: 3000, // 3 seconds
    critical: 8000, // 8 seconds
    unit: "ms",
    description: "95th percentile response time for API requests",
  },
  {
    name: "API Availability",
    metric: "api_availability",
    warning: 95, // 95% uptime
    critical: 90, // 90% uptime
    unit: "%",
    description: "Percentage of successful API requests",
  },
  {
    name: "Cache Hit Rate",
    metric: "cache_hit_rate",
    warning: 60, // 60% hit rate
    critical: 40, // 40% hit rate
    unit: "%",
    description: "Percentage of cache hits for frequently accessed data",
  },
];

/**
 * Development SLA Thresholds
 * Minimal thresholds for development environment
 */
export const DEVELOPMENT_SLA_THRESHOLDS: SLAThreshold[] = [
  {
    name: "Error Rate",
    metric: "error_rate",
    warning: 25, // 25% error rate
    critical: 50, // 50% error rate
    unit: "%",
    description: "Percentage of requests returning 4xx/5xx status codes",
  },
  {
    name: "Response Time (p95)",
    metric: "response_time_p95",
    warning: 5000, // 5 seconds
    critical: 15000, // 15 seconds
    unit: "ms",
    description: "95th percentile response time for API requests",
  },
];

/**
 * Get SLA thresholds for environment
 */
export function getSLAThresholds(environment: string): SLAThreshold[] {
  switch (environment) {
    case "production":
      return PRODUCTION_SLA_THRESHOLDS;
    case "staging":
      return STAGING_SLA_THRESHOLDS;
    case "development":
      return DEVELOPMENT_SLA_THRESHOLDS;
    default:
      return PRODUCTION_SLA_THRESHOLDS;
  }
}

/**
 * Production Monitoring Configuration
 */
export const PRODUCTION_MONITORING_CONFIG: MonitoringConfig = {
  environment: "production",
  enabled: true,
  slaThresholds: PRODUCTION_SLA_THRESHOLDS,
  alertingChannels: {
    email: true,
    slack: true,
    pagerduty: true,
    webhook: false,
  },
  retentionDays: 90, // Keep 90 days of monitoring data
  samplingRate: 1, // 100% sampling in production
};

/**
 * Staging Monitoring Configuration
 */
export const STAGING_MONITORING_CONFIG: MonitoringConfig = {
  environment: "staging",
  enabled: true,
  slaThresholds: STAGING_SLA_THRESHOLDS,
  alertingChannels: {
    email: true,
    slack: true,
    pagerduty: false,
    webhook: false,
  },
  retentionDays: 30, // Keep 30 days of monitoring data
  samplingRate: 0.5, // 50% sampling in staging
};

/**
 * Development Monitoring Configuration
 */
export const DEVELOPMENT_MONITORING_CONFIG: MonitoringConfig = {
  environment: "development",
  enabled: false, // Disabled by default in development
  slaThresholds: DEVELOPMENT_SLA_THRESHOLDS,
  alertingChannels: {
    email: false,
    slack: false,
    pagerduty: false,
    webhook: false,
  },
  retentionDays: 7, // Keep 7 days of monitoring data
  samplingRate: 0.1, // 10% sampling in development
};

/**
 * Get monitoring configuration for environment
 */
export function getMonitoringConfig(environment: string): MonitoringConfig {
  switch (environment) {
    case "production":
      return PRODUCTION_MONITORING_CONFIG;
    case "staging":
      return STAGING_MONITORING_CONFIG;
    case "development":
      return DEVELOPMENT_MONITORING_CONFIG;
    default:
      return PRODUCTION_MONITORING_CONFIG;
  }
}

/**
 * Alert Severity Levels
 */
export enum AlertSeverity {
  INFO = "info",
  WARNING = "warning",
  CRITICAL = "critical",
  EMERGENCY = "emergency",
}

/**
 * Alert routing configuration
 */
export interface AlertRoutingConfig {
  severity: AlertSeverity;
  channels: string[];
  escalationMinutes: number;
  notificationInterval: number; // Minutes between repeated alerts
}

/**
 * Alert routing rules
 */
export const ALERT_ROUTING_RULES: Record<AlertSeverity, AlertRoutingConfig> = {
  [AlertSeverity.INFO]: {
    severity: AlertSeverity.INFO,
    channels: ["email"],
    escalationMinutes: 0,
    notificationInterval: 60,
  },
  [AlertSeverity.WARNING]: {
    severity: AlertSeverity.WARNING,
    channels: ["email", "slack"],
    escalationMinutes: 15,
    notificationInterval: 30,
  },
  [AlertSeverity.CRITICAL]: {
    severity: AlertSeverity.CRITICAL,
    channels: ["email", "slack", "pagerduty"],
    escalationMinutes: 5,
    notificationInterval: 10,
  },
  [AlertSeverity.EMERGENCY]: {
    severity: AlertSeverity.EMERGENCY,
    channels: ["email", "slack", "pagerduty"],
    escalationMinutes: 1,
    notificationInterval: 5,
  },
};

/**
 * Determine alert severity based on threshold
 */
export function determineAlertSeverity(
  currentValue: number,
  warningThreshold: number,
  criticalThreshold: number,
  isInverse: boolean = false
): AlertSeverity {
  if (isInverse) {
    // For metrics where lower is worse (e.g., availability, cache hit rate)
    if (currentValue <= criticalThreshold) {
      return AlertSeverity.CRITICAL;
    }
    if (currentValue <= warningThreshold) {
      return AlertSeverity.WARNING;
    }
  } else {
    // For metrics where higher is worse (e.g., error rate, response time)
    if (currentValue >= criticalThreshold) {
      return AlertSeverity.CRITICAL;
    }
    if (currentValue >= warningThreshold) {
      return AlertSeverity.WARNING;
    }
  }

  return AlertSeverity.INFO;
}

/**
 * Get alert routing for severity
 */
export function getAlertRouting(severity: AlertSeverity): AlertRoutingConfig {
  return ALERT_ROUTING_RULES[severity];
}

/**
 * Monitoring metrics to collect
 */
export const MONITORING_METRICS = {
  ERROR_RATE: "error_rate",
  RESPONSE_TIME_P95: "response_time_p95",
  RESPONSE_TIME_P99: "response_time_p99",
  API_AVAILABILITY: "api_availability",
  DB_QUERY_TIME_P95: "db_query_time_p95",
  CACHE_HIT_RATE: "cache_hit_rate",
  CONCURRENT_CONNECTIONS: "concurrent_connections",
  MEMORY_USAGE: "memory_usage",
  DISK_USAGE: "disk_usage",
  ALERT_LATENCY: "alert_latency",
};

/**
 * Monitoring collection intervals (in seconds)
 */
export const MONITORING_INTERVALS = {
  REAL_TIME: 10, // 10 seconds for real-time metrics
  SHORT_TERM: 60, // 1 minute for short-term aggregation
  MEDIUM_TERM: 300, // 5 minutes for medium-term aggregation
  LONG_TERM: 3600, // 1 hour for long-term aggregation
};
