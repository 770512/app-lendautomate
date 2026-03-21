CREATE TABLE `agent_workflow` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`triggerType` enum('manual','deal_created','loan_funded','payment_received','document_uploaded','custom') NOT NULL DEFAULT 'manual',
	`triggerConfig` json,
	`steps` json NOT NULL,
	`status` enum('active','paused','archived') NOT NULL DEFAULT 'active',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_workflow_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_workflow_run` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workflowId` int NOT NULL,
	`tenantId` int NOT NULL,
	`triggeredBy` int,
	`triggerPayload` json,
	`status` enum('pending','running','completed','failed') NOT NULL DEFAULT 'pending',
	`startedAt` timestamp,
	`completedAt` timestamp,
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_workflow_run_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_workflow_step_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`runId` int NOT NULL,
	`tenantId` int NOT NULL,
	`stepIndex` int NOT NULL,
	`stepType` varchar(100) NOT NULL,
	`input` json,
	`output` json,
	`status` enum('pending','running','completed','failed','skipped') NOT NULL DEFAULT 'pending',
	`startedAt` timestamp,
	`completedAt` timestamp,
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_workflow_step_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doc_ingestion_field` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fieldName` varchar(255) NOT NULL,
	`fieldValue` text,
	`confidence` decimal(5,4),
	`pageNumber` int,
	`boundingBox` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doc_ingestion_field_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doc_ingestion_job` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int,
	`dealId` int,
	`fileUrl` text NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`status` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
	`extractedData` json,
	`confidence` decimal(5,4),
	`errorMessage` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doc_ingestion_job_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_account` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`type` enum('taxes','insurance','hoa','other') NOT NULL DEFAULT 'taxes',
	`balance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`targetBalance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('active','closed') NOT NULL DEFAULT 'active',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_account_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_digest_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`resendMessageId` varchar(255),
	`status` varchar(32) NOT NULL DEFAULT 'sent',
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_digest_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_digest_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`recipientEmail` varchar(320) NOT NULL,
	`digestDays` int NOT NULL DEFAULT 7,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`lastSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `escrow_digest_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `escrow_digest_prefs_tenantId_unique` UNIQUE(`tenantId`)
);
--> statement-breakpoint
CREATE TABLE `escrow_disbursement` (
	`id` int AUTO_INCREMENT NOT NULL,
	`escrowAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`payee` varchar(255) NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`dueDate` timestamp NOT NULL,
	`status` enum('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
	`paidAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_disbursement_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`escrowAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`disbursementType` enum('taxes','insurance','hoa','other') NOT NULL DEFAULT 'taxes',
	`payee` varchar(255) NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`cronExpression` varchar(100) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`nextRunAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_schedule_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_schedule_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scheduleId` int NOT NULL,
	`tenantId` int NOT NULL,
	`disbursementId` int,
	`status` enum('success','error','skipped') NOT NULL DEFAULT 'success',
	`errorMessage` text,
	`ranAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_schedule_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_transaction` (
	`id` int AUTO_INCREMENT NOT NULL,
	`escrowAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`type` enum('deposit','disbursement','adjustment') NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`description` text,
	`transactionDate` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_transaction_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_account_cache` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(64) NOT NULL,
	`account_id` varchar(64) NOT NULL,
	`name` varchar(255) NOT NULL,
	`account_type` varchar(100),
	`account_sub_type` varchar(100),
	`fully_qualified_name` varchar(512),
	`active` boolean DEFAULT true,
	`fetched_at` bigint NOT NULL,
	CONSTRAINT `qb_account_cache_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_cache_refresh_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(64) NOT NULL,
	`status` varchar(16) NOT NULL,
	`accounts_refreshed` int NOT NULL DEFAULT 0,
	`error_message` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qb_cache_refresh_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_cache_refresh_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(64) NOT NULL,
	`is_enabled` boolean NOT NULL DEFAULT false,
	`cron_hour` int NOT NULL DEFAULT 2,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `qb_cache_refresh_schedule_id` PRIMARY KEY(`id`),
	CONSTRAINT `qb_cache_refresh_schedule_tenant_id_unique` UNIQUE(`tenant_id`)
);
--> statement-breakpoint
CREATE TABLE `qb_field_mapping` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`fieldName` varchar(100) NOT NULL,
	`qbAccountCode` varchar(100) NOT NULL DEFAULT '',
	`qbClassName` varchar(100) NOT NULL DEFAULT '',
	`accountId` varchar(64) DEFAULT '',
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qb_field_mapping_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_integration` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`realmId` varchar(100) NOT NULL,
	`accessToken` text NOT NULL,
	`refreshToken` text NOT NULL,
	`tokenExpiresAt` bigint,
	`isActive` boolean NOT NULL DEFAULT true,
	`lastSyncAt` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qb_integration_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_sync_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`entityType` varchar(50) NOT NULL,
	`entityId` varchar(100) NOT NULL,
	`direction` enum('push','pull') NOT NULL DEFAULT 'push',
	`status` enum('success','error','pending') NOT NULL DEFAULT 'pending',
	`errorMessage` text,
	`syncedAt` bigint NOT NULL,
	CONSTRAINT `qb_sync_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD `resendCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `agent_workflow` ADD CONSTRAINT `agent_workflow_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow` ADD CONSTRAINT `agent_workflow_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_workflowId_agent_workflow_id_fk` FOREIGN KEY (`workflowId`) REFERENCES `agent_workflow`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_triggeredBy_users_id_fk` FOREIGN KEY (`triggeredBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_step_log` ADD CONSTRAINT `agent_workflow_step_log_runId_agent_workflow_run_id_fk` FOREIGN KEY (`runId`) REFERENCES `agent_workflow_run`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_step_log` ADD CONSTRAINT `agent_workflow_step_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_field` ADD CONSTRAINT `doc_ingestion_field_jobId_doc_ingestion_job_id_fk` FOREIGN KEY (`jobId`) REFERENCES `doc_ingestion_job`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_field` ADD CONSTRAINT `doc_ingestion_field_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_account` ADD CONSTRAINT `escrow_account_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_account` ADD CONSTRAINT `escrow_account_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_digest_log` ADD CONSTRAINT `escrow_digest_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_digest_prefs` ADD CONSTRAINT `escrow_digest_prefs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_disbursement` ADD CONSTRAINT `escrow_disbursement_escrowAccountId_escrow_account_id_fk` FOREIGN KEY (`escrowAccountId`) REFERENCES `escrow_account`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_disbursement` ADD CONSTRAINT `escrow_disbursement_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule` ADD CONSTRAINT `escrow_schedule_escrowAccountId_escrow_account_id_fk` FOREIGN KEY (`escrowAccountId`) REFERENCES `escrow_account`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule` ADD CONSTRAINT `escrow_schedule_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule_log` ADD CONSTRAINT `escrow_schedule_log_scheduleId_escrow_schedule_id_fk` FOREIGN KEY (`scheduleId`) REFERENCES `escrow_schedule`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule_log` ADD CONSTRAINT `escrow_schedule_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule_log` ADD CONSTRAINT `escrow_schedule_log_disbursementId_escrow_disbursement_id_fk` FOREIGN KEY (`disbursementId`) REFERENCES `escrow_disbursement`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_transaction` ADD CONSTRAINT `escrow_transaction_escrowAccountId_escrow_account_id_fk` FOREIGN KEY (`escrowAccountId`) REFERENCES `escrow_account`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_transaction` ADD CONSTRAINT `escrow_transaction_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qb_field_mapping` ADD CONSTRAINT `qb_field_mapping_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qb_integration` ADD CONSTRAINT `qb_integration_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qb_sync_log` ADD CONSTRAINT `qb_sync_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_agent_workflow_tenantId` ON `agent_workflow` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_agent_workflow_status` ON `agent_workflow` (`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_run_workflowId` ON `agent_workflow_run` (`workflowId`);--> statement-breakpoint
CREATE INDEX `idx_agent_run_tenantId` ON `agent_workflow_run` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_agent_run_status` ON `agent_workflow_run` (`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_step_runId` ON `agent_workflow_step_log` (`runId`);--> statement-breakpoint
CREATE INDEX `idx_agent_step_tenantId` ON `agent_workflow_step_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_field_jobId` ON `doc_ingestion_field` (`jobId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_field_tenantId` ON `doc_ingestion_field` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_tenantId` ON `doc_ingestion_job` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_loanId` ON `doc_ingestion_job` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_dealId` ON `doc_ingestion_job` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_status` ON `doc_ingestion_job` (`status`);--> statement-breakpoint
CREATE INDEX `idx_escrow_account_loanId` ON `escrow_account` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_account_tenantId` ON `escrow_account` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_disb_accountId` ON `escrow_disbursement` (`escrowAccountId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_disb_tenantId` ON `escrow_disbursement` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_disb_dueDate` ON `escrow_disbursement` (`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_escrow_schedule_accountId` ON `escrow_schedule` (`escrowAccountId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_schedule_tenantId` ON `escrow_schedule` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_schedule_nextRunAt` ON `escrow_schedule` (`nextRunAt`);--> statement-breakpoint
CREATE INDEX `idx_escrow_sched_log_scheduleId` ON `escrow_schedule_log` (`scheduleId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_sched_log_tenantId` ON `escrow_schedule_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_txn_accountId` ON `escrow_transaction` (`escrowAccountId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_txn_tenantId` ON `escrow_transaction` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_field_mapping_tenantId` ON `qb_field_mapping` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_field_mapping_fieldName` ON `qb_field_mapping` (`fieldName`);--> statement-breakpoint
CREATE INDEX `idx_qb_integration_tenantId` ON `qb_integration` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_sync_log_tenantId` ON `qb_sync_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_sync_log_syncedAt` ON `qb_sync_log` (`syncedAt`);