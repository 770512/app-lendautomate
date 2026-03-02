CREATE TABLE `email_campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`campaignType` enum('digest','notification','reminder','alert','marketing') NOT NULL,
	`subject` varchar(255) NOT NULL,
	`sentCount` int NOT NULL DEFAULT 0,
	`deliveredCount` int NOT NULL DEFAULT 0,
	`bounceCount` int NOT NULL DEFAULT 0,
	`openCount` int NOT NULL DEFAULT 0,
	`clickCount` int NOT NULL DEFAULT 0,
	`complaintCount` int NOT NULL DEFAULT 0,
	`unsubscribeCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `email_campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_delivery_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`campaignId` int,
	`emailId` varchar(255) NOT NULL,
	`recipientEmail` varchar(255) NOT NULL,
	`eventType` enum('sent','delivered','opened','clicked','bounced','complained','unsubscribed') NOT NULL,
	`timestamp` timestamp NOT NULL,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_delivery_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `email_campaigns` ADD CONSTRAINT `email_campaigns_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_delivery_events` ADD CONSTRAINT `email_delivery_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_delivery_events` ADD CONSTRAINT `email_delivery_events_campaignId_email_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `email_campaigns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_campaigns_tenantId` ON `email_campaigns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_campaigns_campaignType` ON `email_campaigns` (`campaignType`);--> statement-breakpoint
CREATE INDEX `idx_campaigns_createdAt` ON `email_campaigns` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_tenantId` ON `email_delivery_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_campaignId` ON `email_delivery_events` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_emailId` ON `email_delivery_events` (`emailId`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_eventType` ON `email_delivery_events` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_timestamp` ON `email_delivery_events` (`timestamp`);