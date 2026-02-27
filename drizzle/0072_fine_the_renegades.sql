CREATE TABLE `investor_push_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` text NOT NULL,
	`notifyDistributions` boolean NOT NULL DEFAULT true,
	`notifyCapitalCalls` boolean NOT NULL DEFAULT true,
	`notifyNavUpdates` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_push_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `investor_push_subscriptions` ADD CONSTRAINT `investor_push_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_push_subscriptions` ADD CONSTRAINT `investor_push_subscriptions_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_push_subs_tenantId` ON `investor_push_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_push_subs_investorId` ON `investor_push_subscriptions` (`investorId`);