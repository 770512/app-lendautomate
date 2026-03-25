CREATE TABLE `collections_agent_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`loanId` int NOT NULL,
	`playbookId` int,
	`stepIndex` int,
	`action` varchar(60) NOT NULL,
	`outcome` enum('success','skipped','failed') NOT NULL DEFAULT 'success',
	`detail` text,
	`dpdAtExecution` int,
	`messageBody` text,
	`escalatedTo` varchar(120),
	`triggeredBy` enum('cron','manual') NOT NULL DEFAULT 'cron',
	`executedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `collections_agent_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collections_agent_playbooks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`steps` json NOT NULL,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collections_agent_playbooks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_caseId_collection_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `collection_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_playbookId_collections_agent_playbooks_id_fk` FOREIGN KEY (`playbookId`) REFERENCES `collections_agent_playbooks`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_playbooks` ADD CONSTRAINT `collections_agent_playbooks_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_playbooks` ADD CONSTRAINT `collections_agent_playbooks_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_cal_tenantId` ON `collections_agent_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cal_caseId` ON `collections_agent_log` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_cal_loanId` ON `collections_agent_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_cal_executedAt` ON `collections_agent_log` (`executedAt`);--> statement-breakpoint
CREATE INDEX `idx_cal_action` ON `collections_agent_log` (`action`);--> statement-breakpoint
CREATE INDEX `idx_cal_outcome` ON `collections_agent_log` (`outcome`);--> statement-breakpoint
CREATE INDEX `idx_cap_tenantId` ON `collections_agent_playbooks` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cap_isActive` ON `collections_agent_playbooks` (`isActive`);