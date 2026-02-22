CREATE TABLE `collection_activities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`activityType` enum('note','call','email','sms','letter','legal_action','payment_received','promise_created','stage_change','case_opened','case_closed') NOT NULL,
	`description` text NOT NULL,
	`outcome` varchar(200),
	`performedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `collection_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collection_cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`strategyId` int,
	`assignedTo` int,
	`status` enum('open','in_progress','promise_to_pay','legal','charge_off','resolved','closed') NOT NULL DEFAULT 'open',
	`currentDpd` int NOT NULL DEFAULT 0,
	`currentStage` enum('soft_reminder','formal_notice','legal_referral','charge_off') NOT NULL DEFAULT 'soft_reminder',
	`totalOwed` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalCollected` decimal(15,2) NOT NULL DEFAULT '0.00',
	`notes` text,
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collection_cases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collection_strategies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`triggerDpd` int NOT NULL DEFAULT 1,
	`isActive` boolean NOT NULL DEFAULT true,
	`softReminderDpd` int DEFAULT 1,
	`formalNoticeDpd` int DEFAULT 15,
	`legalReferralDpd` int DEFAULT 60,
	`chargeOffDpd` int DEFAULT 120,
	`autoSendReminder` boolean NOT NULL DEFAULT false,
	`autoSuspendPortalAccess` boolean NOT NULL DEFAULT false,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collection_strategies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `promise_to_pay` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`loanId` int NOT NULL,
	`promisedAmount` decimal(15,2) NOT NULL,
	`promisedDate` date NOT NULL,
	`status` enum('pending','kept','broken','partial') NOT NULL DEFAULT 'pending',
	`actualAmount` decimal(15,2),
	`actualDate` date,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `promise_to_pay_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `collection_activities` ADD CONSTRAINT `collection_activities_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_activities` ADD CONSTRAINT `collection_activities_caseId_collection_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `collection_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_activities` ADD CONSTRAINT `collection_activities_performedBy_users_id_fk` FOREIGN KEY (`performedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_strategyId_collection_strategies_id_fk` FOREIGN KEY (`strategyId`) REFERENCES `collection_strategies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD CONSTRAINT `collection_strategies_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD CONSTRAINT `collection_strategies_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_caseId_collection_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `collection_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_coll_activities_caseId` ON `collection_activities` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_coll_activities_tenantId` ON `collection_activities` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_tenantId` ON `collection_cases` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_loanId` ON `collection_cases` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_status` ON `collection_cases` (`status`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_assignedTo` ON `collection_cases` (`assignedTo`);--> statement-breakpoint
CREATE INDEX `idx_coll_strategies_tenantId` ON `collection_strategies` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_tenantId` ON `promise_to_pay` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_caseId` ON `promise_to_pay` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_loanId` ON `promise_to_pay` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_status` ON `promise_to_pay` (`status`);