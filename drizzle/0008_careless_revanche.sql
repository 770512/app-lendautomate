CREATE TABLE `help_search_analytics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`query` varchar(512) NOT NULL,
	`resultCount` int NOT NULL DEFAULT 0,
	`clickedRoute` varchar(128),
	`clickedSection` varchar(255),
	`source` varchar(32) NOT NULL DEFAULT 'guide',
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `help_search_analytics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `help_videos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`route` varchar(128) NOT NULL,
	`sectionTitle` varchar(255),
	`embedUrl` varchar(1024) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`duration` varchar(16),
	`thumbnailUrl` varchar(1024),
	`displayOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `help_videos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `help_search_analytics` ADD CONSTRAINT `help_search_analytics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_search_analytics` ADD CONSTRAINT `help_search_analytics_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_videos` ADD CONSTRAINT `help_videos_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_hsa_tenantId_timestamp` ON `help_search_analytics` (`tenantId`,`timestamp`);--> statement-breakpoint
CREATE INDEX `idx_hsa_tenantId_query` ON `help_search_analytics` (`tenantId`,`query`);--> statement-breakpoint
CREATE INDEX `idx_hv_tenantId_route` ON `help_videos` (`tenantId`,`route`);