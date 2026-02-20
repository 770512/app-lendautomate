CREATE TABLE `eligibility_overrides` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`overriddenBy` int NOT NULL,
	`justification` text NOT NULL,
	`failuresSummary` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `eligibility_overrides_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deals` ADD `eligibilityStatus` enum('pending','eligible','ineligible','overridden') DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE `deals` ADD `eligibilityCheckedAt` timestamp;--> statement-breakpoint
ALTER TABLE `deals` ADD `eligibilityFailures` json;--> statement-breakpoint
ALTER TABLE `eligibility_overrides` ADD CONSTRAINT `eligibility_overrides_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `eligibility_overrides` ADD CONSTRAINT `eligibility_overrides_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `eligibility_overrides` ADD CONSTRAINT `eligibility_overrides_overriddenBy_users_id_fk` FOREIGN KEY (`overriddenBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_eligibility_overrides_tenantId` ON `eligibility_overrides` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_eligibility_overrides_dealId` ON `eligibility_overrides` (`dealId`);