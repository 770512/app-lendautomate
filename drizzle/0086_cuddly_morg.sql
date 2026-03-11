CREATE TABLE `copilot_usage_analytics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`contextType` enum('loan','deal','lead','collection','bulk') NOT NULL,
	`contextId` int,
	`promptText` text NOT NULL,
	`promptCategory` varchar(100),
	`isSuggestedPrompt` boolean NOT NULL DEFAULT false,
	`responseLength` int DEFAULT 0,
	`responseTime` int DEFAULT 0,
	`userRating` tinyint,
	`wasUseful` boolean,
	`actionTaken` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_usage_analytics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `custom_prompt_library` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`createdBy` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`promptText` text NOT NULL,
	`category` varchar(100) NOT NULL,
	`contextType` enum('loan','deal','lead','collection','bulk') NOT NULL,
	`isPublic` boolean NOT NULL DEFAULT false,
	`usageCount` int NOT NULL DEFAULT 0,
	`averageRating` decimal(3,2) DEFAULT 0,
	`tags` json DEFAULT ('[]'),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `custom_prompt_library_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `copilot_usage_analytics` ADD CONSTRAINT `copilot_usage_analytics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_usage_analytics` ADD CONSTRAINT `copilot_usage_analytics_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `custom_prompt_library` ADD CONSTRAINT `custom_prompt_library_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `custom_prompt_library` ADD CONSTRAINT `custom_prompt_library_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_copilot_usage_tenantId` ON `copilot_usage_analytics` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_usage_userId` ON `copilot_usage_analytics` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_usage_contextType` ON `copilot_usage_analytics` (`contextType`);--> statement-breakpoint
CREATE INDEX `idx_copilot_usage_createdAt` ON `copilot_usage_analytics` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_tenantId` ON `custom_prompt_library` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_createdBy` ON `custom_prompt_library` (`createdBy`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_category` ON `custom_prompt_library` (`category`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_contextType` ON `custom_prompt_library` (`contextType`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_isPublic` ON `custom_prompt_library` (`isPublic`);