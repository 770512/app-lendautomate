CREATE TABLE `drip_campaign_steps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`tenantId` int NOT NULL,
	`stepOrder` int NOT NULL,
	`delayDays` int NOT NULL DEFAULT 0,
	`delayHours` int NOT NULL DEFAULT 0,
	`channelType` enum('email','sms','in_app') NOT NULL,
	`subjectA` varchar(255),
	`subjectB` varchar(255),
	`bodyA` text,
	`bodyB` text,
	`smsText` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drip_campaign_steps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`status` enum('draft','active','paused','archived') NOT NULL DEFAULT 'draft',
	`triggerType` enum('deal_stage_change','loan_funded','loan_maturity_alert','manual_enroll','contact_tag_added') NOT NULL,
	`triggerConfig` json,
	`stopOnReply` boolean NOT NULL DEFAULT true,
	`stopOnConversion` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drip_campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_enrollments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`tenantId` int NOT NULL,
	`entityType` enum('deal','loan','contact') NOT NULL,
	`entityId` int NOT NULL,
	`currentStep` int NOT NULL DEFAULT 1,
	`status` enum('active','completed','stopped','paused') NOT NULL DEFAULT 'active',
	`stopReason` varchar(100),
	`enrolledAt` timestamp NOT NULL DEFAULT (now()),
	`nextSendAt` timestamp,
	`completedAt` timestamp,
	CONSTRAINT `drip_enrollments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_send_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enrollmentId` int NOT NULL,
	`campaignId` int NOT NULL,
	`stepId` int NOT NULL,
	`tenantId` int NOT NULL,
	`channelType` enum('email','sms','in_app') NOT NULL,
	`subjectUsed` varchar(255),
	`variant` enum('A','B') NOT NULL DEFAULT 'A',
	`status` enum('sent','failed','skipped') NOT NULL DEFAULT 'sent',
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `drip_send_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `drip_campaign_steps` ADD CONSTRAINT `drip_campaign_steps_campaignId_drip_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `drip_campaigns`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaign_steps` ADD CONSTRAINT `drip_campaign_steps_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaigns` ADD CONSTRAINT `drip_campaigns_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaigns` ADD CONSTRAINT `drip_campaigns_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_enrollments` ADD CONSTRAINT `drip_enrollments_campaignId_drip_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `drip_campaigns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_enrollments` ADD CONSTRAINT `drip_enrollments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_enrollmentId_drip_enrollments_id_fk` FOREIGN KEY (`enrollmentId`) REFERENCES `drip_enrollments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_campaignId_drip_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `drip_campaigns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_stepId_drip_campaign_steps_id_fk` FOREIGN KEY (`stepId`) REFERENCES `drip_campaign_steps`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_drip_steps_campaignId` ON `drip_campaign_steps` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_drip_steps_tenantId` ON `drip_campaign_steps` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_campaigns_tenantId` ON `drip_campaigns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_campaigns_status` ON `drip_campaigns` (`status`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_campaignId` ON `drip_enrollments` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_tenantId` ON `drip_enrollments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_nextSendAt` ON `drip_enrollments` (`nextSendAt`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_status` ON `drip_enrollments` (`status`);--> statement-breakpoint
CREATE INDEX `idx_drip_send_log_enrollmentId` ON `drip_send_log` (`enrollmentId`);--> statement-breakpoint
CREATE INDEX `idx_drip_send_log_campaignId` ON `drip_send_log` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_drip_send_log_tenantId` ON `drip_send_log` (`tenantId`);