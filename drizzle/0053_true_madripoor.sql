CREATE TABLE `esign_reminder_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`envelopeId` int NOT NULL,
	`triggeredBy` enum('manual','auto') NOT NULL DEFAULT 'manual',
	`actorId` int,
	`actorName` varchar(200),
	`success` boolean NOT NULL DEFAULT true,
	`errorMessage` text,
	`envelopeSubject` varchar(500),
	`recipientCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `esign_reminder_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `broker_activity_log` MODIFY COLUMN `eventType` enum('portal_login','portal_logout','submission_created','submission_updated','status_changed','broker_created','broker_updated','portal_access_revoked','magic_link_sent','onboarding_email_sent','commission_dispute','email_pref_changed','esign_completed_cc') NOT NULL;--> statement-breakpoint
ALTER TABLE `brokers` ADD `statusEmailsOptOut` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignOverdueDays` int DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignAutoReminderEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignAutoReminderHour` int DEFAULT 9 NOT NULL;--> statement-breakpoint
ALTER TABLE `esign_reminder_log` ADD CONSTRAINT `esign_reminder_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_reminder_log` ADD CONSTRAINT `esign_reminder_log_envelopeId_esign_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `esign_envelopes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_erl_envelopeId` ON `esign_reminder_log` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_erl_tenantId` ON `esign_reminder_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_erl_createdAt` ON `esign_reminder_log` (`createdAt`);