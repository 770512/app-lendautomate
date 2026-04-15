-- Migration: Add missing API rate limiting, alerts, notifications, and analytics tables
-- Generated: 2026-04-15

CREATE TABLE IF NOT EXISTS `api_usage_logs` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `userId` int,
  `endpoint` varchar(500) NOT NULL,
  `method` varchar(10) NOT NULL,
  `statusCode` int,
  `responseTime` int,
  `requestSize` int,
  `responseSize` int,
  `ipAddress` varchar(45),
  `userAgent` varchar(500),
  `timestamp` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `api_usage_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_apiUsageLogs_tenantId_timestamp` ON `api_usage_logs` (`tenantId`,`timestamp`);
--> statement-breakpoint
CREATE INDEX `idx_apiUsageLogs_tenantId_statusCode` ON `api_usage_logs` (`tenantId`,`statusCode`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `api_quotas` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `planType` varchar(50) NOT NULL DEFAULT 'free',
  `requestsPerDay` int NOT NULL DEFAULT 1000,
  `requestsPerMonth` int NOT NULL DEFAULT 30000,
  `concurrentRequests` int NOT NULL DEFAULT 10,
  `storageGBPerMonth` int NOT NULL DEFAULT 5,
  `customIntegrationsAllowed` int NOT NULL DEFAULT 0,
  `advancedReportingEnabled` boolean NOT NULL DEFAULT false,
  `prioritySupportEnabled` boolean NOT NULL DEFAULT false,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `api_quotas_id` PRIMARY KEY(`id`),
  CONSTRAINT `idx_apiQuotas_tenantId` UNIQUE(`tenantId`)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `api_quota_usage` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `date` varchar(10) NOT NULL,
  `requestsUsed` int NOT NULL DEFAULT 0,
  `errorCount` int NOT NULL DEFAULT 0,
  `averageResponseTime` int DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `api_quota_usage_id` PRIMARY KEY(`id`),
  CONSTRAINT `idx_apiQuotaUsage_tenantId_date` UNIQUE(`tenantId`,`date`)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `api_quota_usage_monthly` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `year` int NOT NULL,
  `month` int NOT NULL,
  `totalRequests` int NOT NULL DEFAULT 0,
  `totalErrors` int NOT NULL DEFAULT 0,
  `averageResponseTime` int DEFAULT 0,
  `peakConcurrency` int DEFAULT 0,
  `storageUsedGB` decimal(10,2) DEFAULT '0',
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `api_quota_usage_monthly_id` PRIMARY KEY(`id`),
  CONSTRAINT `idx_apiQuotaUsageMonthly_tenantId_year_month` UNIQUE(`tenantId`,`year`,`month`)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `rate_limit_events` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `userId` int,
  `eventType` varchar(50) NOT NULL,
  `quotaType` varchar(50) NOT NULL,
  `currentUsage` int NOT NULL DEFAULT 0,
  `quotaLimit` int NOT NULL DEFAULT 0,
  `percentageUsed` decimal(5,2) DEFAULT '0',
  `timestamp` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `rate_limit_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_rateLimitEvents_tenantId_timestamp` ON `rate_limit_events` (`tenantId`,`timestamp`);
--> statement-breakpoint
CREATE INDEX `idx_rateLimitEvents_eventType` ON `rate_limit_events` (`eventType`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `pricing_plans` (
  `id` int AUTO_INCREMENT NOT NULL,
  `planType` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text,
  `monthlyPrice` decimal(10,2) NOT NULL DEFAULT '0',
  `annualPrice` decimal(10,2) NOT NULL DEFAULT '0',
  `requestsPerDay` int NOT NULL DEFAULT 1000,
  `requestsPerMonth` int NOT NULL DEFAULT 30000,
  `concurrentRequests` int NOT NULL DEFAULT 10,
  `storageGBPerMonth` int NOT NULL DEFAULT 5,
  `customIntegrationsAllowed` int NOT NULL DEFAULT 0,
  `advancedReportingEnabled` boolean NOT NULL DEFAULT false,
  `prioritySupportEnabled` boolean NOT NULL DEFAULT false,
  `isActive` boolean NOT NULL DEFAULT true,
  `displayOrder` int NOT NULL DEFAULT 0,
  `features` longtext,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `pricing_plans_id` PRIMARY KEY(`id`),
  CONSTRAINT `idx_pricingPlans_planType` UNIQUE(`planType`)
);
--> statement-breakpoint
CREATE INDEX `idx_pricingPlans_isActive` ON `pricing_plans` (`isActive`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `upgrade_recommendations` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `currentPlan` varchar(50) NOT NULL,
  `recommendedPlan` varchar(50) NOT NULL,
  `reason` text,
  `triggerMetric` varchar(100),
  `triggerValue` decimal(10,2),
  `triggerThreshold` decimal(10,2),
  `status` enum('pending','viewed','accepted','dismissed') NOT NULL DEFAULT 'pending',
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `upgrade_recommendations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_upgradeRecommendations_tenantId` ON `upgrade_recommendations` (`tenantId`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `alert_logs` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `alertType` varchar(100) NOT NULL,
  `severity` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  `metricName` varchar(100),
  `currentValue` decimal(15,4),
  `thresholdValue` decimal(15,4),
  `message` text,
  `emailSent` boolean NOT NULL DEFAULT false,
  `acknowledged` boolean NOT NULL DEFAULT false,
  `acknowledgedBy` int,
  `acknowledgedAt` timestamp,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `alert_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_alertLogs_tenantId_alertType` ON `alert_logs` (`tenantId`,`alertType`);
--> statement-breakpoint
CREATE INDEX `idx_alertLogs_tenantId_createdAt` ON `alert_logs` (`tenantId`,`createdAt`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `alert_suppressions` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `alertType` varchar(100) NOT NULL,
  `startTime` timestamp NOT NULL,
  `endTime` timestamp NOT NULL,
  `reason` text,
  `createdBy` int,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `alert_suppressions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_alertSuppressions_tenantId_alertType` ON `alert_suppressions` (`tenantId`,`alertType`);
--> statement-breakpoint
CREATE INDEX `idx_alertSuppressions_timeRange` ON `alert_suppressions` (`startTime`,`endTime`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `alert_notifications` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `alertLogId` int,
  `recipientEmail` varchar(255) NOT NULL,
  `status` enum('pending','sent','failed','bounced') NOT NULL DEFAULT 'pending',
  `attemptCount` int NOT NULL DEFAULT 0,
  `lastError` text,
  `sentAt` timestamp,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `alert_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_alertNotifications_tenantId_status` ON `alert_notifications` (`tenantId`,`status`);
--> statement-breakpoint
CREATE INDEX `idx_alertNotifications_alertLogId` ON `alert_notifications` (`alertLogId`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `notification_delivery_log` (
  `id` int AUTO_INCREMENT NOT NULL,
  `notificationId` int NOT NULL,
  `channel` varchar(50) NOT NULL,
  `status` enum('pending','sent','failed','delivered','bounced') NOT NULL DEFAULT 'pending',
  `attemptCount` int NOT NULL DEFAULT 0,
  `lastError` text,
  `nextRetryAt` timestamp,
  `sentAt` timestamp,
  `deliveredAt` timestamp,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `notification_delivery_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_notificationDeliveryLog_notificationId` ON `notification_delivery_log` (`notificationId`);
--> statement-breakpoint
CREATE INDEX `idx_notificationDeliveryLog_status_nextRetry` ON `notification_delivery_log` (`status`,`nextRetryAt`);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `notification_audit_log` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `notificationId` int,
  `action` varchar(100) NOT NULL,
  `channel` varchar(50),
  `status` varchar(50),
  `metadata` longtext,
  `performedBy` int,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `notification_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_notificationAuditLog_tenantId_createdAt` ON `notification_audit_log` (`tenantId`,`createdAt`);
--> statement-breakpoint
CREATE INDEX `idx_notificationAuditLog_notificationId` ON `notification_audit_log` (`notificationId`);
