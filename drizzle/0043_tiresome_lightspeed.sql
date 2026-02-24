CREATE TABLE `broker_activity_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`brokerId` int NOT NULL,
	`eventType` enum('portal_login','portal_logout','submission_created','submission_updated','status_changed','broker_created','broker_updated','portal_access_revoked','magic_link_sent','onboarding_email_sent','commission_dispute') NOT NULL,
	`description` varchar(500) NOT NULL,
	`metadata` json,
	`actorType` enum('broker','lender','system') NOT NULL DEFAULT 'system',
	`actorId` int,
	`actorName` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `broker_activity_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `broker_portal_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brokerId` int NOT NULL,
	`tenantId` int NOT NULL,
	`submissionId` int,
	`type` enum('status_update','lender_note','general') NOT NULL DEFAULT 'status_update',
	`title` varchar(200) NOT NULL,
	`body` text,
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `broker_portal_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `broker_submission_attachments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`submissionId` int NOT NULL,
	`tenantId` int NOT NULL,
	`brokerId` int NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileUrl` varchar(1000) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`fileSize` int NOT NULL,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`viewedAt` timestamp,
	`viewedByUserId` int,
	CONSTRAINT `broker_submission_attachments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `commission_disputes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`commissionId` int NOT NULL,
	`brokerId` int NOT NULL,
	`tenantId` int NOT NULL,
	`reason` text NOT NULL,
	`status` enum('open','under_review','resolved','rejected') NOT NULL DEFAULT 'open',
	`brokerNotes` text,
	`adminNotes` text,
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `commission_disputes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`toAddress` varchar(255) NOT NULL,
	`subject` varchar(500) NOT NULL,
	`provider` varchar(50) NOT NULL,
	`status` enum('sent','failed','skipped') NOT NULL,
	`messageId` varchar(255),
	`errorMessage` text,
	`tenantId` int,
	`category` varchar(100),
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `scheduled_reports` MODIFY COLUMN `reportType` enum('portfolio_summary','origination_trend','pipeline_funnel','lo_performance','fund_performance','delinquency_report','broker_report') NOT NULL;--> statement-breakpoint
ALTER TABLE `broker_portal_sessions` ADD `reminderSentAt` timestamp;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalEnabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalLogoUrl` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalPrimaryColor` varchar(7);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalAccentColor` varchar(7);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalCompanyName` varchar(200);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalWelcomeMessage` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalSupportEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `brokerPortalCustomDomain` varchar(255);--> statement-breakpoint
ALTER TABLE `broker_activity_log` ADD CONSTRAINT `broker_activity_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_activity_log` ADD CONSTRAINT `broker_activity_log_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_notifications` ADD CONSTRAINT `broker_portal_notifications_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_notifications` ADD CONSTRAINT `broker_portal_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_notifications` ADD CONSTRAINT `broker_portal_notifications_submissionId_broker_deal_submissions_id_fk` FOREIGN KEY (`submissionId`) REFERENCES `broker_deal_submissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_submission_attachments` ADD CONSTRAINT `broker_submission_attachments_submissionId_broker_deal_submissions_id_fk` FOREIGN KEY (`submissionId`) REFERENCES `broker_deal_submissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_submission_attachments` ADD CONSTRAINT `broker_submission_attachments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_submission_attachments` ADD CONSTRAINT `broker_submission_attachments_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `commission_disputes` ADD CONSTRAINT `commission_disputes_commissionId_broker_commissions_id_fk` FOREIGN KEY (`commissionId`) REFERENCES `broker_commissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `commission_disputes` ADD CONSTRAINT `commission_disputes_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `commission_disputes` ADD CONSTRAINT `commission_disputes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_bal_tenantId` ON `broker_activity_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bal_brokerId` ON `broker_activity_log` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bal_eventType` ON `broker_activity_log` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_bal_createdAt` ON `broker_activity_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_bpn_brokerId` ON `broker_portal_notifications` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bpn_tenantId` ON `broker_portal_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bpn_isRead` ON `broker_portal_notifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `idx_bsa_submissionId` ON `broker_submission_attachments` (`submissionId`);--> statement-breakpoint
CREATE INDEX `idx_bsa_tenantId` ON `broker_submission_attachments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cd_commissionId` ON `commission_disputes` (`commissionId`);--> statement-breakpoint
CREATE INDEX `idx_cd_brokerId` ON `commission_disputes` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_cd_tenantId` ON `commission_disputes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cd_status` ON `commission_disputes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_el_toAddress` ON `email_log` (`toAddress`);--> statement-breakpoint
CREATE INDEX `idx_el_status` ON `email_log` (`status`);--> statement-breakpoint
CREATE INDEX `idx_el_sentAt` ON `email_log` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_el_tenantId` ON `email_log` (`tenantId`);