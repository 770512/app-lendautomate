/**
 * Notifications Module - Configuration
 */

import type { NotificationModuleConfig } from "./types";

/**
 * Default notification module configuration
 */
export const NOTIFICATION_CONFIG: NotificationModuleConfig = {
  // Enabled channels
  channels: {
    inApp: true,
    email: true,
    sms: false, // Disabled until Twilio integration
    webSocket: true,
    push: false, // Disabled until mobile app support
  },

  // Retry logic configuration
  retry: {
    maxAttempts: 3,
    backoffDelays: [1000, 5000, 30000], // 1s, 5s, 30s
    retryableErrors: [
      "NETWORK_ERROR",
      "network error",
      "TIMEOUT",
      "RATE_LIMITED",
      "rate limit",
      "SERVICE_UNAVAILABLE",
      "service unavailable",
      "TEMPORARY_ERROR",
      "temporarily unavailable",
      "connection refused",
      "too many requests",
    ],
  },

  // Email digest configuration
  emailDigest: {
    enabled: true,
    batchSize: 100,
    maxNotificationsPerDigest: 50,
  },

  // Metrics and monitoring
  metrics: {
    trackingEnabled: true,
    retentionDays: 90,
  },

  // Logging
  logging: {
    enabled: true,
    level: process.env.NODE_ENV === "production" ? "info" : "debug",
  },
};

/**
 * Notification type labels and colors
 */
export const NOTIFICATION_TYPE_CONFIG = {
  compliance: {
    label: "Compliance",
    icon: "⚠️",
    color: "#DC2626", // Red
    priority: 1, // Highest
  },
  payment: {
    label: "Payment",
    icon: "💰",
    color: "#059669", // Green
    priority: 2,
  },
  system: {
    label: "System",
    icon: "⚙️",
    color: "#0891B2", // Cyan
    priority: 3,
  },
  message: {
    label: "Message",
    icon: "💬",
    color: "#7C3AED", // Purple
    priority: 4,
  },
} as const;

/**
 * Priority configuration
 */
export const PRIORITY_CONFIG = {
  high: {
    label: "High",
    color: "#DC2626",
    sound: "alert",
    retryAttempts: 5,
  },
  normal: {
    label: "Normal",
    color: "#F59E0B",
    sound: "chime",
    retryAttempts: 3,
  },
  low: {
    label: "Low",
    color: "#10B981",
    sound: "bell",
    retryAttempts: 1,
  },
} as const;

/**
 * Digest frequency options
 */
export const DIGEST_FREQUENCY_OPTIONS = {
  immediate: {
    label: "Immediate",
    description: "Receive notifications as they happen",
  },
  daily: {
    label: "Daily",
    description: "Receive a digest once per day",
  },
  weekly: {
    label: "Weekly",
    description: "Receive a digest once per week",
  },
  disabled: {
    label: "Disabled",
    description: "Do not receive email notifications",
  },
} as const;

/**
 * Default digest send times (24-hour format)
 */
export const DEFAULT_DIGEST_TIMES = [
  "09:00", // 9 AM
  "12:00", // 12 PM
  "15:00", // 3 PM
  "18:00", // 6 PM
] as const;

/**
 * Snooze duration presets
 */
export const SNOOZE_PRESETS = {
  "1h": {
    label: "1 hour",
    duration: 60 * 60 * 1000,
  },
  "4h": {
    label: "4 hours",
    duration: 4 * 60 * 60 * 1000,
  },
  "1d": {
    label: "1 day",
    duration: 24 * 60 * 60 * 1000,
  },
} as const;

/**
 * Quiet hours presets
 */
export const QUIET_HOURS_PRESETS = {
  none: {
    label: "No quiet hours",
    start: null,
    end: null,
  },
  evening: {
    label: "Evening (6 PM - 8 AM)",
    start: "18:00",
    end: "08:00",
  },
  night: {
    label: "Night (10 PM - 7 AM)",
    start: "22:00",
    end: "07:00",
  },
  custom: {
    label: "Custom",
    start: null,
    end: null,
  },
} as const;

/**
 * Email template configuration
 */
export const EMAIL_TEMPLATE_CONFIG = {
  from: process.env.EMAIL_FROM || "notifications@lendautomate.com",
  replyTo: process.env.EMAIL_REPLY_TO || "support@lendautomate.com",
  appName: "Lend Automate",
  appUrl: process.env.VITE_APP_URL || "https://app.lendautomate.com",
  supportEmail: "support@lendautomate.com",
  unsubscribeUrl: (token: string) =>
    `${process.env.VITE_APP_URL || "https://app.lendautomate.com"}/notifications/unsubscribe?token=${token}`,
} as const;

/**
 * Resend API configuration
 */
export const RESEND_CONFIG = {
  apiKey: process.env.RESEND_API_KEY,
  enabled: !!process.env.RESEND_API_KEY,
  retryAttempts: 3,
  retryDelayMs: 1000,
} as const;

/**
 * Twilio SMS configuration (future)
 */
export const TWILIO_CONFIG = {
  accountSid: process.env.TWILIO_ACCOUNT_SID,
  authToken: process.env.TWILIO_AUTH_TOKEN,
  phoneNumber: process.env.TWILIO_PHONE_NUMBER,
  enabled: !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ),
  retryAttempts: 3,
  retryDelayMs: 1000,
} as const;

/**
 * WebSocket configuration
 */
export const WEBSOCKET_CONFIG = {
  url: process.env.WEBSOCKET_URL || "ws://localhost:3000",
  reconnectAttempts: 5,
  reconnectDelay: 1000,
  heartbeatInterval: 30000, // 30 seconds
} as const;

/**
 * Database configuration
 */
export const DATABASE_CONFIG = {
  notificationRetentionDays: 90,
  metricsRetentionDays: 90,
  logRetentionDays: 30,
  batchQuerySize: 100,
  indexOptimization: true,
} as const;

/**
 * Cron job schedules
 */
export const CRON_SCHEDULES = {
  dailyDigest: "0 9 * * *", // 9 AM daily
  weeklyDigest: "0 9 * * 1", // 9 AM every Monday
  retryEngine: "*/5 * * * *", // Every 5 minutes
  metricsAggregation: "0 * * * *", // Every hour
  cleanupOldNotifications: "0 2 * * *", // 2 AM daily
  healthCheck: "*/10 * * * *", // Every 10 minutes
} as const;

/**
 * Error messages
 */
export const ERROR_MESSAGES = {
  NOTIFICATION_NOT_FOUND: "Notification not found",
  USER_NOT_FOUND: "User not found",
  PREFERENCES_NOT_FOUND: "User preferences not found",
  EMAIL_SERVICE_UNCONFIGURED: "Email service is not configured",
  SMS_SERVICE_UNCONFIGURED: "SMS service is not configured",
  INVALID_EMAIL: "Invalid email address",
  INVALID_PHONE: "Invalid phone number",
  DELIVERY_FAILED: "Failed to deliver notification",
  PREFERENCE_UPDATE_FAILED: "Failed to update preferences",
  BATCH_SEND_FAILED: "Failed to send batch notifications",
} as const;

/**
 * Success messages
 */
export const SUCCESS_MESSAGES = {
  NOTIFICATION_CREATED: "Notification created successfully",
  NOTIFICATION_MARKED_READ: "Notification marked as read",
  NOTIFICATION_ARCHIVED: "Notification archived",
  NOTIFICATION_DELETED: "Notification deleted",
  PREFERENCES_UPDATED: "Preferences updated successfully",
  DIGEST_SENT: "Digest sent successfully",
  TEST_EMAIL_SENT: "Test email sent successfully",
} as const;

/**
 * Feature flags
 */
export const FEATURE_FLAGS = {
  enableEmailDigests: true,
  enableSmsNotifications: false,
  enablePushNotifications: false,
  enableWebSocketRealtime: true,
  enableNotificationGrouping: true,
  enableSnoozeFeature: true,
  enableNotificationHistory: true,
  enableAdminMetrics: true,
  enableBounceHandling: true,
  enableRetryLogic: true,
} as const;

/**
 * Rate limiting configuration
 */
export const RATE_LIMIT_CONFIG = {
  notificationsPerHour: 1000,
  notificationsPerDay: 10000,
  emailsPerHour: 100,
  emailsPerDay: 1000,
  smsPerHour: 50,
  smsPerDay: 500,
} as const;

/**
 * Get configuration value with fallback
 */
export function getConfig<K extends keyof typeof NOTIFICATION_CONFIG>(
  key: K
): (typeof NOTIFICATION_CONFIG)[K] {
  return NOTIFICATION_CONFIG[key];
}

/**
 * Check if a channel is enabled
 */
export function isChannelEnabled(channel: keyof typeof NOTIFICATION_CONFIG.channels): boolean {
  return NOTIFICATION_CONFIG.channels[channel];
}

/**
 * Check if a feature is enabled
 */
export function isFeatureEnabled(feature: keyof typeof FEATURE_FLAGS): boolean {
  return FEATURE_FLAGS[feature];
}
