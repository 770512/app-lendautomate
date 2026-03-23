CREATE TABLE `pos_cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`caseType` varchar(30) NOT NULL DEFAULT 'power_of_sale',
	`stage` varchar(50) NOT NULL DEFAULT 'notice_of_default',
	`jurisdiction` varchar(10) NOT NULL DEFAULT 'CA',
	`province` varchar(50),
	`state` varchar(50),
	`assignedLawyerName` varchar(255),
	`assignedLawyerEmail` varchar(320),
	`assignedLawyerPhone` varchar(30),
	`lawFirm` varchar(255),
	`noticeOfDefaultDate` date,
	`redemptionPeriodDays` int DEFAULT 35,
	`redemptionDeadline` date,
	`saleDate` date,
	`salePrice` decimal(15,2),
	`estimatedRecovery` decimal(15,2),
	`totalOutstanding` decimal(15,2),
	`legalCosts` decimal(15,2) DEFAULT '0.00',
	`netRecovery` decimal(15,2),
	`outcome` varchar(30),
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pos_cases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`docType` varchar(50) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` varchar(500),
	`uploadedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_milestones` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`milestone` varchar(100) NOT NULL,
	`completedDate` date NOT NULL,
	`completedBy` int,
	`notes` text,
	`documentUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_milestones_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_documents` ADD CONSTRAINT `pos_documents_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_documents` ADD CONSTRAINT `pos_documents_caseId_pos_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `pos_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_documents` ADD CONSTRAINT `pos_documents_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_milestones` ADD CONSTRAINT `pos_milestones_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_milestones` ADD CONSTRAINT `pos_milestones_caseId_pos_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `pos_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_milestones` ADD CONSTRAINT `pos_milestones_completedBy_users_id_fk` FOREIGN KEY (`completedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_pos_tenantId` ON `pos_cases` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pos_loanId` ON `pos_cases` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_pos_stage` ON `pos_cases` (`stage`);--> statement-breakpoint
CREATE INDEX `idx_posd_caseId` ON `pos_documents` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_posd_tenantId` ON `pos_documents` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_posm_caseId` ON `pos_milestones` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_posm_tenantId` ON `pos_milestones` (`tenantId`);