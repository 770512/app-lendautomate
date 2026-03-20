CREATE TABLE `underwriting_evaluations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`policyId` int,
	`outcome` enum('approve','conditional','decline') NOT NULL,
	`scorePercent` decimal(5,2),
	`hardStopTriggered` boolean NOT NULL DEFAULT false,
	`hardStopReason` text,
	`ruleResults` json,
	`inputSnapshot` json,
	`ficoScore` int,
	`kycStatus` varchar(50),
	`runBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `underwriting_evaluations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `underwriting_policies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`rules` json NOT NULL,
	`approveThreshold` int NOT NULL DEFAULT 80,
	`conditionalThreshold` int NOT NULL DEFAULT 60,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `underwriting_policies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_policyId_underwriting_policies_id_fk` FOREIGN KEY (`policyId`) REFERENCES `underwriting_policies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_runBy_users_id_fk` FOREIGN KEY (`runBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_policies` ADD CONSTRAINT `underwriting_policies_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_policies` ADD CONSTRAINT `underwriting_policies_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_uw_evals_tenantId` ON `underwriting_evaluations` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_uw_evals_dealId` ON `underwriting_evaluations` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_uw_evals_outcome` ON `underwriting_evaluations` (`outcome`);--> statement-breakpoint
CREATE INDEX `idx_uw_policies_tenantId` ON `underwriting_policies` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_uw_policies_isActive` ON `underwriting_policies` (`isActive`);