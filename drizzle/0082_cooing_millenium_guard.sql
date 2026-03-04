CREATE TABLE `bonus_payroll_batches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`batchDate` timestamp NOT NULL,
	`totalAmount` decimal(15,2) NOT NULL,
	`totalTaxWithholding` decimal(15,2) NOT NULL,
	`totalNetAmount` decimal(15,2) NOT NULL,
	`status` enum('draft','pending_approval','approved','processing','completed','failed') DEFAULT 'draft',
	`payrollIntegrationId` varchar(255),
	`payrollProvider` enum('adp','guidepoint','bamboohr','rippling','manual') DEFAULT 'manual',
	`processedAt` timestamp,
	`notes` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bonus_payroll_batches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bonus_payroll_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`batchId` int NOT NULL,
	`officerId` int NOT NULL,
	`bonusAmount` decimal(15,2) NOT NULL,
	`federalTaxWithholding` decimal(15,2) DEFAULT 0,
	`stateTaxWithholding` decimal(15,2) DEFAULT 0,
	`ficaWithholding` decimal(15,2) DEFAULT 0,
	`totalTaxWithholding` decimal(15,2) NOT NULL,
	`netAmount` decimal(15,2) NOT NULL,
	`status` enum('pending','approved','processing','completed','failed','reversed') DEFAULT 'pending',
	`paymentMethod` enum('direct_deposit','check','wire_transfer') DEFAULT 'direct_deposit',
	`processedAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bonus_payroll_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `coaching_interventions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`officerId` int NOT NULL,
	`coachId` int,
	`interventionType` enum('training','mentorship','coaching','process_review') NOT NULL,
	`recommendedTraining` varchar(255),
	`expectedImprovement` decimal(5,2),
	`status` enum('recommended','accepted','in_progress','completed','declined') DEFAULT 'recommended',
	`startDate` timestamp,
	`completionDate` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `coaching_interventions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mentorship_feedback` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`feedbackType` enum('mentor_to_mentee','mentee_to_mentor','manager_review') NOT NULL,
	`rating` int NOT NULL,
	`comments` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mentorship_feedback_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mentorship_programs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`mentorId` int NOT NULL,
	`menteeId` int NOT NULL,
	`status` enum('active','completed','paused','cancelled') DEFAULT 'active',
	`focusArea` varchar(255),
	`startDate` timestamp NOT NULL DEFAULT (now()),
	`endDate` timestamp,
	`expectedDuration` int,
	`knowledgeTransferScore` decimal(5,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `mentorship_programs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_mentorship_unique` UNIQUE(`tenantId`,`mentorId`,`menteeId`)
);
--> statement-breakpoint
CREATE TABLE `mentorship_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`programId` int NOT NULL,
	`sessionDate` timestamp NOT NULL,
	`duration` int NOT NULL,
	`topic` varchar(255) NOT NULL,
	`notes` text,
	`knowledgeTransferScore` decimal(5,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `mentorship_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `performance_analytics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`officerId` int NOT NULL,
	`metricType` enum('approval_speed','quality_score','bonus_earned','error_rate','rework_count') NOT NULL,
	`baseline` decimal(10,2) NOT NULL,
	`current` decimal(10,2) NOT NULL,
	`trend` decimal(5,2),
	`interventionType` enum('training','mentorship','coaching','process_review','none') DEFAULT 'none',
	`interventionStatus` enum('recommended','active','completed','declined') DEFAULT 'recommended',
	`predictedImprovement` decimal(5,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `performance_analytics_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_analytics_unique` UNIQUE(`tenantId`,`officerId`,`metricType`)
);
--> statement-breakpoint
CREATE TABLE `w2_tax_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`officerId` int NOT NULL,
	`taxYear` int NOT NULL,
	`grossBonusAmount` decimal(15,2) NOT NULL,
	`federalTaxWithheld` decimal(15,2) NOT NULL,
	`stateTaxWithheld` decimal(15,2) NOT NULL,
	`ficaWithheld` decimal(15,2) NOT NULL,
	`totalTaxWithheld` decimal(15,2) NOT NULL,
	`w2FormGenerated` boolean DEFAULT false,
	`w2FiledDate` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `w2_tax_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_w2_unique` UNIQUE(`tenantId`,`officerId`,`taxYear`)
);
--> statement-breakpoint
ALTER TABLE `bonus_payroll_batches` ADD CONSTRAINT `bonus_payroll_batches_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_batches` ADD CONSTRAINT `bonus_payroll_batches_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_items` ADD CONSTRAINT `bonus_payroll_items_batchId_bonus_payroll_batches_id_fk` FOREIGN KEY (`batchId`) REFERENCES `bonus_payroll_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_items` ADD CONSTRAINT `bonus_payroll_items_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `coaching_interventions` ADD CONSTRAINT `coaching_interventions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `coaching_interventions` ADD CONSTRAINT `coaching_interventions_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `coaching_interventions` ADD CONSTRAINT `coaching_interventions_coachId_users_id_fk` FOREIGN KEY (`coachId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_feedback` ADD CONSTRAINT `mentorship_feedback_sessionId_mentorship_sessions_id_fk` FOREIGN KEY (`sessionId`) REFERENCES `mentorship_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_feedback` ADD CONSTRAINT `mentorship_feedback_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_programs` ADD CONSTRAINT `mentorship_programs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_programs` ADD CONSTRAINT `mentorship_programs_mentorId_users_id_fk` FOREIGN KEY (`mentorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_programs` ADD CONSTRAINT `mentorship_programs_menteeId_users_id_fk` FOREIGN KEY (`menteeId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_sessions` ADD CONSTRAINT `mentorship_sessions_programId_mentorship_programs_id_fk` FOREIGN KEY (`programId`) REFERENCES `mentorship_programs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `performance_analytics` ADD CONSTRAINT `performance_analytics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `performance_analytics` ADD CONSTRAINT `performance_analytics_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `w2_tax_records` ADD CONSTRAINT `w2_tax_records_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `w2_tax_records` ADD CONSTRAINT `w2_tax_records_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_batches_tenantId` ON `bonus_payroll_batches` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_batches_batchDate` ON `bonus_payroll_batches` (`batchDate`);--> statement-breakpoint
CREATE INDEX `idx_batches_status` ON `bonus_payroll_batches` (`status`);--> statement-breakpoint
CREATE INDEX `idx_batches_payrollProvider` ON `bonus_payroll_batches` (`payrollProvider`);--> statement-breakpoint
CREATE INDEX `idx_items_batchId` ON `bonus_payroll_items` (`batchId`);--> statement-breakpoint
CREATE INDEX `idx_items_officerId` ON `bonus_payroll_items` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_items_status` ON `bonus_payroll_items` (`status`);--> statement-breakpoint
CREATE INDEX `idx_interventions_tenantId` ON `coaching_interventions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_interventions_officerId` ON `coaching_interventions` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_interventions_coachId` ON `coaching_interventions` (`coachId`);--> statement-breakpoint
CREATE INDEX `idx_interventions_status` ON `coaching_interventions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_feedback_sessionId` ON `mentorship_feedback` (`sessionId`);--> statement-breakpoint
CREATE INDEX `idx_feedback_feedbackType` ON `mentorship_feedback` (`feedbackType`);--> statement-breakpoint
CREATE INDEX `idx_feedback_createdBy` ON `mentorship_feedback` (`createdBy`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_tenantId` ON `mentorship_programs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_mentorId` ON `mentorship_programs` (`mentorId`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_menteeId` ON `mentorship_programs` (`menteeId`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_status` ON `mentorship_programs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_sessions_programId` ON `mentorship_sessions` (`programId`);--> statement-breakpoint
CREATE INDEX `idx_sessions_sessionDate` ON `mentorship_sessions` (`sessionDate`);--> statement-breakpoint
CREATE INDEX `idx_analytics_tenantId` ON `performance_analytics` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_analytics_officerId` ON `performance_analytics` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_analytics_metricType` ON `performance_analytics` (`metricType`);--> statement-breakpoint
CREATE INDEX `idx_analytics_interventionStatus` ON `performance_analytics` (`interventionStatus`);--> statement-breakpoint
CREATE INDEX `idx_w2_tenantId` ON `w2_tax_records` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_w2_officerId` ON `w2_tax_records` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_w2_taxYear` ON `w2_tax_records` (`taxYear`);