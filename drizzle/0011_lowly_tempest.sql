CREATE TABLE `sms_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int,
	`dealId` int,
	`automationRuleId` int,
	`to` varchar(30) NOT NULL,
	`body` text NOT NULL,
	`status` enum('sent','failed','opted_out','skipped') NOT NULL DEFAULT 'sent',
	`twilioSid` varchar(64),
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sms_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `loans` ADD `smsOptedOut` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `loans` ADD `smsOptedOutAt` timestamp;--> statement-breakpoint
ALTER TABLE `sms_log` ADD CONSTRAINT `sms_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sms_log` ADD CONSTRAINT `sms_log_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sms_log` ADD CONSTRAINT `sms_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_sms_log_tenantId` ON `sms_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_loanId` ON `sms_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_dealId` ON `sms_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_sentAt` ON `sms_log` (`sentAt`);