CREATE TABLE `deal_disclosures` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`templateId` int NOT NULL,
	`generatedHtml` text NOT NULL,
	`status` enum('pending','sent','acknowledged','expired') NOT NULL DEFAULT 'pending',
	`ackToken` varchar(128),
	`acknowledgedAt` timestamp,
	`sentAt` timestamp,
	`sentTo` varchar(255),
	`generatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_disclosures_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `disclosure_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`bodyHtml` text NOT NULL,
	`disclosureType` varchar(100) DEFAULT 'custom',
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `disclosure_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_templateId_disclosure_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `disclosure_templates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_generatedBy_users_id_fk` FOREIGN KEY (`generatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `disclosure_templates` ADD CONSTRAINT `disclosure_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `disclosure_templates` ADD CONSTRAINT `disclosure_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_deal_disclosures_tenantId` ON `deal_disclosures` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_deal_disclosures_dealId` ON `deal_disclosures` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_disclosures_status` ON `deal_disclosures` (`status`);--> statement-breakpoint
CREATE INDEX `idx_disclosure_templates_tenantId` ON `disclosure_templates` (`tenantId`);