CREATE TABLE `onboarding_stats` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int,
	`userId` int,
	`tourName` varchar(100) NOT NULL,
	`sessionsStarted` int NOT NULL DEFAULT 0,
	`sessionsCompleted` int NOT NULL DEFAULT 0,
	`sessionsSkipped` int NOT NULL DEFAULT 0,
	`stepDropOff` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `onboarding_stats_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `onboarding_stats` ADD CONSTRAINT `onboarding_stats_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `onboarding_stats` ADD CONSTRAINT `onboarding_stats_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_tenantId` ON `onboarding_stats` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_userId` ON `onboarding_stats` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_tourName` ON `onboarding_stats` (`tourName`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_createdAt` ON `onboarding_stats` (`createdAt`);