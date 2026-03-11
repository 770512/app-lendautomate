CREATE TABLE `deal_structuring_audit_trail` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`userId` int NOT NULL,
	`changeType` enum('principal_modified','rate_modified','term_modified','structure_applied','recommendation_viewed') NOT NULL,
	`previousValue` json,
	`newValue` json,
	`recommendationType` varchar(100),
	`approvalOddsImprovement` decimal(5,2),
	`reason` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deal_structuring_audit_trail_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deal_structuring_audit_trail` ADD CONSTRAINT `deal_structuring_audit_trail_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_structuring_audit_trail` ADD CONSTRAINT `deal_structuring_audit_trail_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_structuring_audit_trail` ADD CONSTRAINT `deal_structuring_audit_trail_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_tenantId` ON `deal_structuring_audit_trail` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_dealId` ON `deal_structuring_audit_trail` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_userId` ON `deal_structuring_audit_trail` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_changeType` ON `deal_structuring_audit_trail` (`changeType`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_createdAt` ON `deal_structuring_audit_trail` (`createdAt`);