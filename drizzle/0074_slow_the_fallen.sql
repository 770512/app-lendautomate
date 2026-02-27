CREATE TABLE `lender_push_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` varchar(512) NOT NULL,
	`notifyNewDeals` tinyint NOT NULL DEFAULT 1,
	`notifyLoanPayments` tinyint NOT NULL DEFAULT 1,
	`notifyCapitalCallFunded` tinyint NOT NULL DEFAULT 1,
	`notifyDocUploads` tinyint NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lender_push_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD CONSTRAINT `lender_push_subscriptions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD CONSTRAINT `lender_push_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_lender_push_userId` ON `lender_push_subscriptions` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_lender_push_tenantId` ON `lender_push_subscriptions` (`tenantId`);