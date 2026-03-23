CREATE TABLE `copilot_click_event` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`queryLogId` int,
	`query` varchar(500) NOT NULL,
	`resultType` varchar(50) NOT NULL,
	`resultId` int NOT NULL,
	`resultTitle` varchar(255) NOT NULL,
	`resultUrl` varchar(500) NOT NULL,
	`clickedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_click_event_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `copilot_search_query_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`query` text NOT NULL,
	`resultCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_search_query_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `copilot_click_event` ADD CONSTRAINT `copilot_click_event_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_click_event` ADD CONSTRAINT `copilot_click_event_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_click_event` ADD CONSTRAINT `copilot_click_event_queryLogId_copilot_search_query_log_id_fk` FOREIGN KEY (`queryLogId`) REFERENCES `copilot_search_query_log`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_search_query_log` ADD CONSTRAINT `copilot_search_query_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_search_query_log` ADD CONSTRAINT `copilot_search_query_log_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_copilot_click_tenantId` ON `copilot_click_event` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_userId` ON `copilot_click_event` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_query` ON `copilot_click_event` (`query`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_resultType` ON `copilot_click_event` (`resultType`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_clickedAt` ON `copilot_click_event` (`clickedAt`);--> statement-breakpoint
CREATE INDEX `idx_copilot_query_tenantId` ON `copilot_search_query_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_query_userId` ON `copilot_search_query_log` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_query_createdAt` ON `copilot_search_query_log` (`createdAt`);