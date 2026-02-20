CREATE TABLE `automation_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`ruleId` int NOT NULL,
	`entityType` enum('loan','deal','capital_call') NOT NULL,
	`entityId` int NOT NULL,
	`status` enum('success','failed','skipped') NOT NULL DEFAULT 'success',
	`message` text,
	`executedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `automation_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `automation_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`trigger` enum('loan_overdue','loan_maturity_alert','deal_stage_change','capital_call_due') NOT NULL,
	`triggerConfig` json,
	`action` enum('notify_owner','assess_late_fee','send_borrower_alert') NOT NULL,
	`actionConfig` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `automation_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `automation_logs` ADD CONSTRAINT `automation_logs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_logs` ADD CONSTRAINT `automation_logs_ruleId_automation_rules_id_fk` FOREIGN KEY (`ruleId`) REFERENCES `automation_rules`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_rules` ADD CONSTRAINT `automation_rules_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_rules` ADD CONSTRAINT `automation_rules_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_automation_logs_tenantId` ON `automation_logs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_automation_logs_ruleId` ON `automation_logs` (`ruleId`);--> statement-breakpoint
CREATE INDEX `idx_automation_logs_executedAt` ON `automation_logs` (`executedAt`);--> statement-breakpoint
CREATE INDEX `idx_automation_rules_tenantId` ON `automation_rules` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_automation_rules_trigger` ON `automation_rules` (`trigger`);