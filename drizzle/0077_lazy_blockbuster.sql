CREATE TABLE `investor_fund_notification_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`fundId` int NOT NULL,
	`notifyDistributions` boolean NOT NULL DEFAULT true,
	`notifyCapitalCalls` boolean NOT NULL DEFAULT true,
	`notifyNavUpdates` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_fund_notification_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_fund_notif_prefs_unique` UNIQUE(`investorId`,`fundId`)
);
--> statement-breakpoint
CREATE TABLE `lender_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`type` varchar(64) NOT NULL,
	`title` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`url` varchar(512),
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lender_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `investor_fund_notification_prefs` ADD CONSTRAINT `investor_fund_notification_prefs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_fund_notification_prefs` ADD CONSTRAINT `investor_fund_notification_prefs_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_fund_notification_prefs` ADD CONSTRAINT `investor_fund_notification_prefs_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD CONSTRAINT `lender_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD CONSTRAINT `lender_notifications_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_fund_notif_prefs_tenantId` ON `investor_fund_notification_prefs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lender_notif_userId` ON `lender_notifications` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_lender_notif_tenantId` ON `lender_notifications` (`tenantId`);