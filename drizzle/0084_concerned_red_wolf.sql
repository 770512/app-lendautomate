CREATE TABLE `alert_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`alertType` enum('cache_hit_rate_low','response_time_high','slow_requests_high') NOT NULL,
	`severity` enum('info','warning','critical') DEFAULT 'warning',
	`metricName` varchar(100) NOT NULL,
	`metricValue` decimal(10,2) NOT NULL,
	`thresholdValue` decimal(10,2) NOT NULL,
	`message` text NOT NULL,
	`emailSent` boolean DEFAULT false,
	`emailSentAt` timestamp,
	`emailError` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alert_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alert_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`alertLogId` int NOT NULL,
	`recipientEmail` varchar(255) NOT NULL,
	`notificationStatus` enum('pending','sent','failed','bounced') DEFAULT 'pending',
	`attemptCount` int DEFAULT 0,
	`lastAttemptAt` timestamp,
	`errorMessage` text,
	`sentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alert_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alert_suppressions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`suppressAlertType` enum('cache_hit_rate_low','response_time_high','slow_requests_high') NOT NULL,
	`startTime` timestamp NOT NULL,
	`endTime` timestamp NOT NULL,
	`reason` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alert_suppressions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alert_thresholds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`cacheHitRateMin` decimal(5,2) DEFAULT '80',
	`cacheHitRateEnabled` boolean DEFAULT true,
	`responseTimeP95Max` int DEFAULT 500,
	`responseTimeP99Max` int DEFAULT 1000,
	`responseTimeEnabled` boolean DEFAULT true,
	`slowRequestsMax` int DEFAULT 10,
	`slowRequestsEnabled` boolean DEFAULT true,
	`alertCooldownMinutes` int DEFAULT 60,
	`emailRecipients` text NOT NULL,
	`enableEmailNotifications` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alert_thresholds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `alert_logs` ADD CONSTRAINT `alert_logs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_notifications` ADD CONSTRAINT `alert_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_notifications` ADD CONSTRAINT `alert_notifications_alertLogId_alert_logs_id_fk` FOREIGN KEY (`alertLogId`) REFERENCES `alert_logs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_suppressions` ADD CONSTRAINT `alert_suppressions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_suppressions` ADD CONSTRAINT `alert_suppressions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_thresholds` ADD CONSTRAINT `alert_thresholds_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_alert_logs_tenantId` ON `alert_logs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_alert_logs_alertType` ON `alert_logs` (`alertType`);--> statement-breakpoint
CREATE INDEX `idx_alert_logs_createdAt` ON `alert_logs` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_alert_notifications_tenantId` ON `alert_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_alert_notifications_alertLogId` ON `alert_notifications` (`alertLogId`);--> statement-breakpoint
CREATE INDEX `idx_alert_notifications_status` ON `alert_notifications` (`notificationStatus`);--> statement-breakpoint
CREATE INDEX `idx_alert_suppressions_tenantId` ON `alert_suppressions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_alert_suppressions_alertType` ON `alert_suppressions` (`suppressAlertType`);--> statement-breakpoint
CREATE INDEX `idx_alert_suppressions_endTime` ON `alert_suppressions` (`endTime`);--> statement-breakpoint
CREATE INDEX `idx_alert_thresholds_tenantId` ON `alert_thresholds` (`tenantId`);