/**
 * Notifications Module - Type Definitions
 */

export type NotificationType = "compliance" | "payment" | "system" | "message";
export type NotificationPriority = "high" | "normal" | "low";
export type NotificationStatus = "pending" | "sent" | "delivered" | "failed" | "bounced";
export type DeliveryChannel = "inApp" | "email" | "sms" | "webSocket" | "push";
export type DigestFrequency = "immediate" | "daily" | "weekly" | "disabled";

/**
 * Core Notification
 */
export interface Notification {
  id: string;
  userId: string;
  tenantId: string;
  title: string;
  description?: string;
  type: NotificationType;
  priority: NotificationPriority;
  status: NotificationStatus;
  isRead: boolean;
  isArchived: boolean;
  data?: Record<string, any>;
  createdAt: number;
  updatedAt: number;
  readAt?: number;
  archivedAt?: number;
}

/**
 * Notification Creation Input
 */
export interface CreateNotificationInput {
  userId: string;
  tenantId: string;
  title: string;
  description?: string;
  type: NotificationType;
  priority?: NotificationPriority;
  data?: Record<string, any>;
  channels?: DeliveryChannel[];
}

/**
 * Notification Delivery Log
 */
export interface DeliveryLog {
  id: string;
  notificationId: string;
  channel: DeliveryChannel;
  status: NotificationStatus;
  attempt: number;
  error?: string;
  nextRetryAt?: number;
  deliveredAt?: number;
  createdAt: number;
  updatedAt: number;
}

/**
 * User Notification Preferences
 */
export interface NotificationPreferences {
  userId: string;
  tenantId: string;
  
  // Channel preferences
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  
  // Email digest settings
  emailDigestEnabled: boolean;
  emailDigestFrequency: DigestFrequency;
  emailDigestTime?: string; // HH:mm format
  
  // SMS settings
  smsEnabled: boolean;
  smsPhoneNumber?: string;
  
  // Notification type preferences
  notificationTypes: NotificationType[];
  
  // Quiet hours
  quietHoursEnabled: boolean;
  quietHoursStart?: string; // HH:mm format
  quietHoursEnd?: string;   // HH:mm format
  
  // Snooze
  snoozeUntil?: number;
  
  createdAt: number;
  updatedAt: number;
}

/**
 * Notification Metrics
 */
export interface NotificationMetrics {
  totalSent: number;
  totalDelivered: number;
  totalFailed: number;
  totalBounced: number;
  deliveryRate: number; // percentage
  failureRate: number;  // percentage
  averageDeliveryTime: number; // ms
  retrySuccessRate: number; // percentage
}

/**
 * System Health Status
 */
export interface SystemHealth {
  status: "healthy" | "degraded" | "critical";
  timestamp: number;
  components: {
    database: ComponentHealth;
    emailService: ComponentHealth;
    smsService: ComponentHealth;
    webSocket: ComponentHealth;
  };
}

export interface ComponentHealth {
  status: "healthy" | "degraded" | "critical" | "unconfigured";
  lastChecked: number;
  message?: string;
}

/**
 * Email Digest Data
 */
export interface EmailDigestData {
  userName: string;
  userEmail: string;
  notifications: DigestNotification[];
  digestType: "daily" | "weekly";
  unsubscribeUrl: string;
  preferencesUrl: string;
  viewAllUrl: string;
}

export interface DigestNotification {
  id: string;
  title: string;
  description?: string;
  type: NotificationType;
  priority: NotificationPriority;
  createdAt: number;
}

/**
 * Snooze Configuration
 */
export interface SnoozeConfig {
  duration: number; // milliseconds
  label: string;
  preset?: "1h" | "4h" | "1d" | "custom";
}

/**
 * Notification Query Options
 */
export interface NotificationQueryOptions {
  userId: string;
  tenantId: string;
  limit?: number;
  offset?: number;
  types?: NotificationType[];
  priorities?: NotificationPriority[];
  isRead?: boolean;
  isArchived?: boolean;
  startDate?: number;
  endDate?: number;
}

/**
 * Batch Notification Input
 */
export interface BatchNotificationInput {
  userIds: string[];
  tenantId: string;
  title: string;
  description?: string;
  type: NotificationType;
  priority?: NotificationPriority;
  data?: Record<string, any>;
}

/**
 * Notification Event (for WebSocket)
 */
export interface NotificationEvent {
  type: "created" | "read" | "archived" | "deleted" | "snoozed" | "unsnoozed";
  notification: Notification;
  timestamp: number;
}

/**
 * Admin Dashboard Data
 */
export interface AdminDashboardData {
  metrics: NotificationMetrics;
  health: SystemHealth;
  recentFailures: FailureRecord[];
  topFailureReasons: FailureReason[];
  deliveryTrend: DeliveryTrendPoint[];
  activeWebSocketConnections: number;
}

export interface FailureRecord {
  id: string;
  notificationId: string;
  userId: string;
  error: string;
  channel: DeliveryChannel;
  timestamp: number;
}

export interface FailureReason {
  reason: string;
  count: number;
  percentage: number;
}

export interface DeliveryTrendPoint {
  timestamp: number;
  sent: number;
  delivered: number;
  failed: number;
}

/**
 * Email Service Configuration
 */
export interface EmailServiceConfig {
  apiKey: string;
  from: string;
  replyTo: string;
  batchSize: number;
  retryAttempts: number;
}

/**
 * SMS Service Configuration
 */
export interface SmsServiceConfig {
  accountSid: string;
  authToken: string;
  phoneNumber: string;
  retryAttempts: number;
}

/**
 * Notification Module Config
 */
export interface NotificationModuleConfig {
  channels: {
    inApp: boolean;
    email: boolean;
    sms: boolean;
    webSocket: boolean;
    push: boolean;
  };
  retry: {
    maxAttempts: number;
    backoffDelays: number[];
    retryableErrors: string[];
  };
  emailDigest: {
    enabled: boolean;
    batchSize: number;
    maxNotificationsPerDigest: number;
  };
  metrics: {
    trackingEnabled: boolean;
    retentionDays: number;
  };
  logging: {
    enabled: boolean;
    level: "debug" | "info" | "warn" | "error";
  };
}

/**
 * Preference Update Input
 */
export interface UpdatePreferencesInput {
  inAppEnabled?: boolean;
  emailEnabled?: boolean;
  smsEnabled?: boolean;
  pushEnabled?: boolean;
  emailDigestEnabled?: boolean;
  emailDigestFrequency?: DigestFrequency;
  emailDigestTime?: string;
  smsPhoneNumber?: string;
  notificationTypes?: NotificationType[];
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
}

/**
 * Export Format
 */
export type ExportFormat = "csv" | "json" | "xlsx";

export interface ExportOptions {
  format: ExportFormat;
  startDate: number;
  endDate: number;
  includeMetrics: boolean;
  includeFailures: boolean;
}
