CREATE TABLE `help_analytics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`pageId` varchar(100) NOT NULL,
	`helpSectionId` varchar(100) NOT NULL,
	`eventType` enum('view','expand','click','close','search') NOT NULL,
	`timeSpent` int DEFAULT 0,
	`searchQuery` varchar(255),
	`ipAddress` varchar(45),
	`userAgent` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `help_analytics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `help_content_management` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`templateId` varchar(100) NOT NULL,
	`pageId` varchar(100) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`tips` json DEFAULT ('[]'),
	`shortcuts` json DEFAULT ('[]'),
	`relatedResources` json DEFAULT ('[]'),
	`videoUrl` varchar(500),
	`videoTitle` varchar(255),
	`documentationUrl` varchar(500),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `help_content_management_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `help_analytics` ADD CONSTRAINT `help_analytics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_analytics` ADD CONSTRAINT `help_analytics_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_content_management` ADD CONSTRAINT `help_content_management_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_content_management` ADD CONSTRAINT `help_content_management_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_content_management` ADD CONSTRAINT `help_content_management_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_help_analytics_tenantId` ON `help_analytics` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_userId` ON `help_analytics` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_pageId` ON `help_analytics` (`pageId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_eventType` ON `help_analytics` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_createdAt` ON `help_analytics` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_help_content_tenantId` ON `help_content_management` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_help_content_templateId` ON `help_content_management` (`templateId`);--> statement-breakpoint
CREATE INDEX `idx_help_content_pageId` ON `help_content_management` (`pageId`);--> statement-breakpoint
CREATE INDEX `idx_help_content_isActive` ON `help_content_management` (`isActive`);