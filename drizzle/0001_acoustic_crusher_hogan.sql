CREATE TABLE `borrower_activity_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`eventType` varchar(64) NOT NULL,
	`description` varchar(500) NOT NULL,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `borrower_activity_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_statements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`s3Url` text NOT NULL,
	`s3Key` text NOT NULL,
	`generatedAt` bigint NOT NULL,
	CONSTRAINT `borrower_statements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `borrower_submitted_docs` ADD `expiresAt` bigint;--> statement-breakpoint
ALTER TABLE `borrower_support_replies` ADD `seenAt` bigint;--> statement-breakpoint
ALTER TABLE `borrower_support_requests` ADD `priority` varchar(16) DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE `borrower_support_requests` ADD `internalNotes` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `slaWarnHours` int DEFAULT 24 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `slaEscalateHours` int DEFAULT 72 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `supportAutoCloseDays` int DEFAULT 7 NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_bal_loanId` ON `borrower_activity_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bal_tenantId` ON `borrower_activity_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bstmt_loanId` ON `borrower_statements` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bstmt_tenantId` ON `borrower_statements` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bsr_priority` ON `borrower_support_requests` (`priority`);