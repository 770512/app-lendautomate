CREATE TABLE `alert_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`alertId` int NOT NULL,
	`action` varchar(50) NOT NULL,
	`performedBy` int,
	`notes` longtext,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alert_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alert_preferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`enabledAlertTypes` longtext NOT NULL,
	`enabledSeverities` longtext NOT NULL,
	`inAppNotifications` boolean NOT NULL DEFAULT true,
	`emailNotifications` boolean NOT NULL DEFAULT true,
	`slackNotifications` boolean NOT NULL DEFAULT false,
	`slackWebhookUrl` text,
	`digestFrequency` enum('off','daily','weekly') NOT NULL DEFAULT 'daily',
	`lastDigestSentAt` timestamp,
	`quietHoursStart` varchar(5),
	`quietHoursEnd` varchar(5),
	`quietHoursTimezone` varchar(50),
	`dndEnabled` boolean NOT NULL DEFAULT false,
	`dndUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alert_preferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_alertPrefs_unique` UNIQUE(`tenantId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`type` varchar(50) NOT NULL,
	`severity` enum('low','medium','high','critical') NOT NULL,
	`title` varchar(255) NOT NULL,
	`message` longtext NOT NULL,
	`resolved` boolean NOT NULL DEFAULT false,
	`resolvedAt` timestamp,
	`resolvedBy` int,
	`resolutionNotes` longtext,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `alert_history` ADD CONSTRAINT `alert_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_history` ADD CONSTRAINT `alert_history_alertId_alerts_id_fk` FOREIGN KEY (`alertId`) REFERENCES `alerts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_history` ADD CONSTRAINT `alert_history_performedBy_users_id_fk` FOREIGN KEY (`performedBy`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_preferences` ADD CONSTRAINT `alert_preferences_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_preferences` ADD CONSTRAINT `alert_preferences_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_resolvedBy_users_id_fk` FOREIGN KEY (`resolvedBy`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_alertHistory_tenantId_alertId` ON `alert_history` (`tenantId`,`alertId`);--> statement-breakpoint
CREATE INDEX `idx_alertHistory_timestamp` ON `alert_history` (`timestamp`);--> statement-breakpoint
CREATE INDEX `idx_alertPrefs_tenantId_userId` ON `alert_preferences` (`tenantId`,`userId`);--> statement-breakpoint
CREATE INDEX `idx_alerts_tenantId_userId` ON `alerts` (`tenantId`,`userId`);--> statement-breakpoint
CREATE INDEX `idx_alerts_tenantId_resolved` ON `alerts` (`tenantId`,`resolved`);--> statement-breakpoint
CREATE INDEX `idx_alerts_tenantId_severity` ON `alerts` (`tenantId`,`severity`);--> statement-breakpoint
CREATE INDEX `idx_alerts_tenantId_type` ON `alerts` (`tenantId`,`type`);--> statement-breakpoint
CREATE INDEX `idx_alerts_timestamp` ON `alerts` (`timestamp`);