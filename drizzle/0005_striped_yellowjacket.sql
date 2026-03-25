CREATE TABLE `capital_call_revoked_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`capitalCallId` int NOT NULL,
	`investorId` int NOT NULL,
	`tokenFingerprint` varchar(64) NOT NULL,
	`revokedAt` bigint NOT NULL,
	`revokedReason` varchar(100) NOT NULL DEFAULT 'investor_responded',
	CONSTRAINT `capital_call_revoked_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_ccrt_fingerprint` UNIQUE(`tokenFingerprint`)
);
--> statement-breakpoint
CREATE TABLE `collections_rebalance_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`fromAssigneeId` int,
	`fromAssigneeName` varchar(255),
	`toAssigneeId` int,
	`toAssigneeName` varchar(255),
	`loanIdsJson` text NOT NULL,
	`caseCount` int NOT NULL DEFAULT 0,
	`rationale` text,
	`appliedBy` int,
	`appliedAt` bigint NOT NULL,
	CONSTRAINT `collections_rebalance_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_audit_log` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` bigint NOT NULL,
	`action` varchar(40) NOT NULL,
	`fromStage` varchar(60),
	`toStage` varchar(60),
	`actorId` int NOT NULL,
	`actorName` varchar(200),
	`actorRole` varchar(20) NOT NULL DEFAULT 'admin',
	`documentGenerated` varchar(100),
	`documentUrl` text,
	`notes` text,
	`occurredAt` bigint NOT NULL,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `pos_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_case_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`content` text NOT NULL,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_case_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_sla_escalation_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`branchManagerEmail` varchar(320),
	`escalationMultiplier` decimal(4,2) NOT NULL DEFAULT '2.00',
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pos_sla_escalation_config_id` PRIMARY KEY(`id`),
	CONSTRAINT `pos_sla_escalation_config_tenantId_unique` UNIQUE(`tenantId`)
);
--> statement-breakpoint
CREATE TABLE `tranche_capital_call_responses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`capitalCallId` int NOT NULL,
	`investorId` int NOT NULL,
	`decision` varchar(20) NOT NULL,
	`amountCommitted` decimal(15,2) NOT NULL DEFAULT '0.00',
	`respondedAt` bigint,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tranche_capital_call_responses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tranche_capital_calls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`trancheId` int NOT NULL,
	`loanId` int NOT NULL,
	`referenceCode` varchar(50) NOT NULL,
	`amountCalled` decimal(15,2) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`dueDate` date NOT NULL,
	`issuedBy` int,
	`issuedAt` bigint NOT NULL,
	`totalCommitted` decimal(15,2) DEFAULT '0.00',
	`shortfallRemaining` decimal(15,2),
	`notes` text,
	`lastRemindedAt` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tranche_capital_calls_id` PRIMARY KEY(`id`),
	CONSTRAINT `tranche_capital_calls_referenceCode_unique` UNIQUE(`referenceCode`)
);
--> statement-breakpoint
ALTER TABLE `collection_cases` ADD `lastEscalatedAt` timestamp;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD `posEscalationEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD `posEscalationDpd` int DEFAULT 90;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD `requireNoActivePtp` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD `requireLegalStage` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD `assignedTo` int;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD `stageEnteredAt` bigint;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD `slaConfigJson` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `capitalCallDeadlineReminderDays` int DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `ptpOverdueAlertThreshold` int DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD `notification_preferences` text;--> statement-breakpoint
ALTER TABLE `capital_call_revoked_tokens` ADD CONSTRAINT `capital_call_revoked_tokens_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_revoked_tokens` ADD CONSTRAINT `capital_call_revoked_tokens_capitalCallId_tranche_capital_calls_id_fk` FOREIGN KEY (`capitalCallId`) REFERENCES `tranche_capital_calls`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_revoked_tokens` ADD CONSTRAINT `capital_call_revoked_tokens_investorId_tranche_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `tranche_investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_fromAssigneeId_users_id_fk` FOREIGN KEY (`fromAssigneeId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_toAssigneeId_users_id_fk` FOREIGN KEY (`toAssigneeId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_appliedBy_users_id_fk` FOREIGN KEY (`appliedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_case_notes` ADD CONSTRAINT `pos_case_notes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_case_notes` ADD CONSTRAINT `pos_case_notes_caseId_pos_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `pos_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_case_notes` ADD CONSTRAINT `pos_case_notes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_sla_escalation_config` ADD CONSTRAINT `pos_sla_escalation_config_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_call_responses` ADD CONSTRAINT `tranche_capital_call_responses_capitalCallId_tranche_capital_calls_id_fk` FOREIGN KEY (`capitalCallId`) REFERENCES `tranche_capital_calls`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_call_responses` ADD CONSTRAINT `tranche_capital_call_responses_investorId_tranche_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `tranche_investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_calls` ADD CONSTRAINT `tranche_capital_calls_trancheId_loan_tranches_id_fk` FOREIGN KEY (`trancheId`) REFERENCES `loan_tranches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_calls` ADD CONSTRAINT `tranche_capital_calls_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_calls` ADD CONSTRAINT `tranche_capital_calls_issuedBy_users_id_fk` FOREIGN KEY (`issuedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ccrt_tenantId` ON `capital_call_revoked_tokens` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ccrt_capitalCallId` ON `capital_call_revoked_tokens` (`capitalCallId`);--> statement-breakpoint
CREATE INDEX `idx_ccrt_tokenFingerprint` ON `capital_call_revoked_tokens` (`tokenFingerprint`);--> statement-breakpoint
CREATE INDEX `idx_crl_tenantId` ON `collections_rebalance_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_crl_appliedAt` ON `collections_rebalance_log` (`appliedAt`);--> statement-breakpoint
CREATE INDEX `idx_crl_fromAssigneeId` ON `collections_rebalance_log` (`fromAssigneeId`);--> statement-breakpoint
CREATE INDEX `idx_crl_toAssigneeId` ON `collections_rebalance_log` (`toAssigneeId`);--> statement-breakpoint
CREATE INDEX `idx_pal_tenantCase` ON `pos_audit_log` (`tenantId`,`caseId`);--> statement-breakpoint
CREATE INDEX `idx_pal_occurredAt` ON `pos_audit_log` (`occurredAt`);--> statement-breakpoint
CREATE INDEX `idx_posn_caseId` ON `pos_case_notes` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_posn_tenantId` ON `pos_case_notes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_psec_tenantId` ON `pos_sla_escalation_config` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tccr_capitalCallId` ON `tranche_capital_call_responses` (`capitalCallId`);--> statement-breakpoint
CREATE INDEX `idx_tccr_investorId` ON `tranche_capital_call_responses` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_tcc_tenantId` ON `tranche_capital_calls` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tcc_trancheId` ON `tranche_capital_calls` (`trancheId`);--> statement-breakpoint
CREATE INDEX `idx_tcc_status` ON `tranche_capital_calls` (`status`);--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_pos_assignedTo` ON `pos_cases` (`assignedTo`);