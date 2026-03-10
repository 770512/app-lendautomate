import { mysqlTable, varchar, int, decimal, boolean, timestamp, text, enum as mysqlEnum } from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

/**
 * Alert threshold configurations
 */
export const alertThresholds = mysqlTable("alert_thresholds", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenant_id").notNull(),
  
  // Cache hit rate threshold
  cacheHitRateMin: decimal("cache_hit_rate_min", { precision: 5, scale: 2 }).default("80"), // Minimum acceptable hit rate (%)
  cacheHitRateEnabled: boolean("cache_hit_rate_enabled").default(true),
  
  // Response time thresholds
  responseTimeP95Max: int("response_time_p95_max").default(500), // Maximum acceptable P95 response time (ms)
  responseTimeP99Max: int("response_time_p99_max").default(1000), // Maximum acceptable P99 response time (ms)
  responseTimeEnabled: boolean("response_time_enabled").default(true),
  
  // Slow request threshold
  slowRequestsMax: int("slow_requests_max").default(10), // Maximum acceptable slow requests per period
  slowRequestsEnabled: boolean("slow_requests_enabled").default(true),
  
  // Alert frequency (to prevent alert spam)
  alertCooldownMinutes: int("alert_cooldown_minutes").default(60), // Minimum minutes between alerts of same type
  
  // Notification settings
  emailRecipients: text("email_recipients").notNull(), // Comma-separated email addresses
  enableEmailNotifications: boolean("enable_email_notifications").default(true),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

/**
 * Alert history/log
 */
export const alertLogs = mysqlTable("alert_logs", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenant_id").notNull(),
  
  // Alert type
  alertType: mysqlEnum("alert_type", [
    "cache_hit_rate_low",
    "response_time_high",
    "slow_requests_high",
  ]).notNull(),
  
  // Severity level
  severity: mysqlEnum("severity", ["info", "warning", "critical"]).default("warning"),
  
  // Metric values that triggered alert
  metricName: varchar("metric_name", { length: 100 }).notNull(),
  metricValue: decimal("metric_value", { precision: 10, scale: 2 }).notNull(),
  thresholdValue: decimal("threshold_value", { precision: 10, scale: 2 }).notNull(),
  
  // Message
  message: text("message").notNull(),
  
  // Email notification status
  emailSent: boolean("email_sent").default(false),
  emailSentAt: timestamp("email_sent_at"),
  emailError: text("email_error"),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow(),
});

/**
 * Alert notification history
 */
export const alertNotifications = mysqlTable("alert_notifications", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenant_id").notNull(),
  
  // Reference to alert log
  alertLogId: int("alert_log_id").notNull(),
  
  // Recipient
  recipientEmail: varchar("recipient_email", { length: 255 }).notNull(),
  
  // Notification status
  status: mysqlEnum("status", ["pending", "sent", "failed", "bounced"]).default("pending"),
  
  // Retry information
  attemptCount: int("attempt_count").default(0),
  lastAttemptAt: timestamp("last_attempt_at"),
  
  // Error tracking
  errorMessage: text("error_message"),
  
  // Metadata
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

/**
 * Alert suppression rules (temporarily disable alerts)
 */
export const alertSuppressions = mysqlTable("alert_suppressions", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenant_id").notNull(),
  
  // Alert type to suppress
  alertType: mysqlEnum("alert_type", [
    "cache_hit_rate_low",
    "response_time_high",
    "slow_requests_high",
  ]).notNull(),
  
  // Suppression period
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  
  // Reason for suppression
  reason: text("reason"),
  
  // Who created this suppression
  createdBy: int("created_by"),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow(),
});

/**
 * Relations
 */
export const alertThresholdsRelations = relations(alertThresholds, ({ many }) => ({
  logs: many(alertLogs),
  notifications: many(alertNotifications),
  suppressions: many(alertSuppressions),
}));

export const alertLogsRelations = relations(alertLogs, ({ one, many }) => ({
  threshold: one(alertThresholds, {
    fields: [alertLogs.tenantId],
    references: [alertThresholds.tenantId],
  }),
  notifications: many(alertNotifications),
}));

export const alertNotificationsRelations = relations(alertNotifications, ({ one }) => ({
  log: one(alertLogs, {
    fields: [alertNotifications.alertLogId],
    references: [alertLogs.id],
  }),
}));

export const alertSuppressionsRelations = relations(alertSuppressions, ({ one }) => ({
  threshold: one(alertThresholds, {
    fields: [alertSuppressions.tenantId],
    references: [alertThresholds.tenantId],
  }),
}));

/**
 * Type exports
 */
export type AlertThreshold = typeof alertThresholds.$inferSelect;
export type AlertThresholdInsert = typeof alertThresholds.$inferInsert;
export type AlertLog = typeof alertLogs.$inferSelect;
export type AlertLogInsert = typeof alertLogs.$inferInsert;
export type AlertNotification = typeof alertNotifications.$inferSelect;
export type AlertNotificationInsert = typeof alertNotifications.$inferInsert;
export type AlertSuppression = typeof alertSuppressions.$inferSelect;
export type AlertSuppressionInsert = typeof alertSuppressions.$inferInsert;
