CREATE TABLE `tenant_addon_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`addon` enum('aiCredit','smsAutomation','compliancePack') NOT NULL,
	`stripeCustomerId` varchar(100) NOT NULL,
	`stripeSubscriptionId` varchar(100) NOT NULL,
	`stripeSessionId` varchar(200),
	`status` enum('active','cancelled','pending') NOT NULL DEFAULT 'pending',
	`cancelAtPeriodEnd` boolean NOT NULL DEFAULT false,
	`cancelAt` timestamp,
	`activatedAt` timestamp,
	`cancelledAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_addon_subscriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_tas_tenant_addon` UNIQUE(`tenantId`,`addon`)
);
--> statement-breakpoint
ALTER TABLE `tenant_addon_subscriptions` ADD CONSTRAINT `tenant_addon_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_tas_tenantId` ON `tenant_addon_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tas_addon` ON `tenant_addon_subscriptions` (`addon`);--> statement-breakpoint
CREATE INDEX `idx_tas_stripeSubscriptionId` ON `tenant_addon_subscriptions` (`stripeSubscriptionId`);