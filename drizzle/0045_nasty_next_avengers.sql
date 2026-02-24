CREATE TABLE `construction_draws` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`drawNumber` int NOT NULL,
	`requestedAmount` decimal(15,2) NOT NULL,
	`approvedAmount` decimal(15,2),
	`disbursedAmount` decimal(15,2),
	`status` enum('draft','submitted','under_review','approved','disbursed','rejected') NOT NULL DEFAULT 'draft',
	`requestedDate` timestamp NOT NULL,
	`inspectionDate` timestamp,
	`inspectorName` varchar(200),
	`inspectorReport` text,
	`approvedBy` int,
	`approvedDate` timestamp,
	`disbursedDate` timestamp,
	`disbursementMethod` enum('wire','check','ach','internal'),
	`referenceNumber` varchar(100),
	`notes` text,
	`rejectionReason` text,
	`transactionId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `construction_draws_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `loans` ADD `constructionBudget` decimal(15,2);--> statement-breakpoint
ALTER TABLE `loans` ADD `numberOfDraws` int;--> statement-breakpoint
ALTER TABLE `loans` ADD `holdbackBalance` decimal(15,2);--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_approvedBy_users_id_fk` FOREIGN KEY (`approvedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_cd_loanId` ON `construction_draws` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_cd_dealId` ON `construction_draws` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_cd_tenantId` ON `construction_draws` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cd_status` ON `construction_draws` (`status`);