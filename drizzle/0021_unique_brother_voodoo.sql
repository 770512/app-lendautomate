CREATE TABLE `credit_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`borrowerName` varchar(255) NOT NULL,
	`borrowerSsn` varchar(11),
	`borrowerDob` varchar(10),
	`borrowerAddress` text,
	`bureauProvider` enum('soft_pull_solutions','experian','equifax','transunion','simulation') NOT NULL,
	`pullType` enum('soft','hard') NOT NULL DEFAULT 'soft',
	`bureaus` json NOT NULL,
	`status` enum('pending','completed','failed','error') NOT NULL DEFAULT 'pending',
	`experianScore` int,
	`equifaxScore` int,
	`transunionScore` int,
	`recommendedScore` int,
	`totalAccounts` int,
	`openAccounts` int,
	`derogAccounts` int,
	`publicRecords` int,
	`inquiries` int,
	`totalDebt` int,
	`monthlyObligations` int,
	`reportJson` json,
	`errorMessage` text,
	`requestedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `credit_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `credit_reports` ADD CONSTRAINT `credit_reports_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_reports` ADD CONSTRAINT `credit_reports_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_reports` ADD CONSTRAINT `credit_reports_requestedBy_users_id_fk` FOREIGN KEY (`requestedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_credit_reports_tenantId` ON `credit_reports` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_credit_reports_dealId` ON `credit_reports` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_credit_reports_status` ON `credit_reports` (`status`);