CREATE TABLE `scoring_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`policyId` int,
	`outcome` enum('approve','conditional','decline') NOT NULL,
	`scorePercent` int NOT NULL DEFAULT 0,
	`inputSnapshot` json,
	`ruleResults` json,
	`evaluatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scoring_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_policyId_underwriting_policies_id_fk` FOREIGN KEY (`policyId`) REFERENCES `underwriting_policies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_evaluatedBy_users_id_fk` FOREIGN KEY (`evaluatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_scoring_history_tenantId` ON `scoring_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_scoring_history_dealId` ON `scoring_history` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_scoring_history_createdAt` ON `scoring_history` (`createdAt`);