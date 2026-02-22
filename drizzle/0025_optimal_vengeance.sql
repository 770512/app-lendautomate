CREATE TABLE `credit_scorecards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`productType` varchar(100),
	`isActive` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`rules` text NOT NULL DEFAULT ('[]'),
	`thresholds` text NOT NULL DEFAULT ('{"approve":80,"conditional":60}'),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `credit_scorecards_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scorecard_decisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`scorecardId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`recommendation` enum('approve','conditional','decline') NOT NULL,
	`totalScore` decimal(5,2) NOT NULL,
	`maxScore` decimal(5,2) NOT NULL,
	`scorePercent` decimal(5,2) NOT NULL,
	`hardStopTriggered` boolean NOT NULL DEFAULT false,
	`hardStopReason` text,
	`ruleResults` text NOT NULL DEFAULT ('[]'),
	`inputSnapshot` text NOT NULL DEFAULT ('{}'),
	`runBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scorecard_decisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `credit_scorecards` ADD CONSTRAINT `credit_scorecards_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_scorecards` ADD CONSTRAINT `credit_scorecards_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_scorecardId_credit_scorecards_id_fk` FOREIGN KEY (`scorecardId`) REFERENCES `credit_scorecards`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_runBy_users_id_fk` FOREIGN KEY (`runBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_scorecards_tenantId` ON `credit_scorecards` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_scorecards_isActive` ON `credit_scorecards` (`isActive`);--> statement-breakpoint
CREATE INDEX `idx_decisions_tenantId` ON `scorecard_decisions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_decisions_dealId` ON `scorecard_decisions` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_decisions_scorecardId` ON `scorecard_decisions` (`scorecardId`);