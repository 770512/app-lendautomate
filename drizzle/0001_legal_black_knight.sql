CREATE TABLE `bulk_statement_jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`fromDate` varchar(32) NOT NULL,
	`toDate` varchar(32) NOT NULL,
	`total` int NOT NULL DEFAULT 0,
	`succeeded` int NOT NULL DEFAULT 0,
	`failed` int NOT NULL DEFAULT 0,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`errors` json,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `bulk_statement_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_statement_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fromDate` varchar(32) NOT NULL,
	`toDate` varchar(32) NOT NULL,
	`s3Url` text NOT NULL,
	`s3Key` varchar(512) NOT NULL,
	`filename` varchar(255) NOT NULL,
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_statement_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `auditLogExportEnabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `auditLogExportCadence` varchar(20) DEFAULT 'weekly' NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `auditLogExportHour` int DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE `bulk_statement_jobs` ADD CONSTRAINT `bulk_statement_jobs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_statement_history` ADD CONSTRAINT `investor_statement_history_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_statement_history` ADD CONSTRAINT `investor_statement_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_bulk_stmt_jobs_tenantId` ON `bulk_statement_jobs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bulk_stmt_jobs_status` ON `bulk_statement_jobs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_stmt_history_investorId` ON `investor_statement_history` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_stmt_history_tenantId` ON `investor_statement_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_stmt_history_generatedAt` ON `investor_statement_history` (`generatedAt`);