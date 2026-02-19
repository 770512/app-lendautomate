CREATE TABLE `deal_conditions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`conditionType` enum('ptd','ptc','ptp') NOT NULL DEFAULT 'ptd',
	`category` varchar(100),
	`title` varchar(255) NOT NULL,
	`description` text,
	`status` enum('outstanding','received','waived','satisfied') NOT NULL DEFAULT 'outstanding',
	`priority` enum('low','medium','high') DEFAULT 'medium',
	`dueDate` timestamp,
	`assignedTo` int,
	`satisfiedAt` timestamp,
	`satisfiedBy` int,
	`waivedAt` timestamp,
	`waivedBy` int,
	`waivedReason` text,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_conditions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`documentType` varchar(100) NOT NULL,
	`category` varchar(100),
	`status` enum('required','pending','received','approved','rejected','waived') NOT NULL DEFAULT 'required',
	`isRequired` boolean NOT NULL DEFAULT true,
	`fileUrl` text,
	`fileKey` varchar(500),
	`fileName` varchar(255),
	`fileSize` int,
	`mimeType` varchar(100),
	`uploadedBy` int,
	`uploadedAt` timestamp,
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`rejectionReason` text,
	`expiresAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userEmail` varchar(320),
	`userName` varchar(200),
	`content` text NOT NULL,
	`isPinned` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_timeline` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userEmail` varchar(320),
	`userName` varchar(200),
	`eventType` enum('stage_change','condition_added','condition_satisfied','condition_waived','document_uploaded','document_approved','document_rejected','note_added','assigned','call','email_sent','email_received','meeting','approval','decline','funded','system') NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deal_timeline_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`leadId` int,
	`loanNumber` varchar(50) NOT NULL,
	`borrowerFirstName` varchar(100) NOT NULL,
	`borrowerLastName` varchar(100) NOT NULL,
	`borrowerEmail` varchar(320),
	`borrowerPhone` varchar(30),
	`borrowerCompany` varchar(200),
	`coBorrowerName` varchar(200),
	`propertyAddress` text,
	`propertyCity` varchar(100),
	`propertyState` varchar(50),
	`propertyZip` varchar(20),
	`propertyType` varchar(100),
	`propertyValue` decimal(15,2),
	`productType` enum('bridge','construction','rehab','commercial') NOT NULL,
	`loanPurpose` varchar(100),
	`loanAmount` decimal(15,2) NOT NULL,
	`interestRate` decimal(6,4),
	`termMonths` int,
	`amortizationMonths` int,
	`ltv` decimal(5,2),
	`arv` decimal(15,2),
	`arvLtv` decimal(5,2),
	`originationFee` decimal(10,2),
	`originationFeePercent` decimal(5,3),
	`processingFee` decimal(10,2),
	`otherFees` json,
	`paymentType` enum('interest_only','amortizing','balloon') DEFAULT 'interest_only',
	`prepaymentPenalty` boolean DEFAULT false,
	`prepaymentMonths` int,
	`jurisdiction` varchar(10),
	`currency` enum('USD','CAD') DEFAULT 'USD',
	`constructionBudget` decimal(15,2),
	`numberOfDraws` int,
	`rehabBudget` decimal(15,2),
	`stage` enum('application','processing','underwriting','approved','conditional_approval','clear_to_close','closing','funded','withdrawn','declined') NOT NULL DEFAULT 'application',
	`assignedLO` int,
	`assignedUW` int,
	`assignedCL` int,
	`applicationDate` timestamp DEFAULT (now()),
	`targetCloseDate` timestamp,
	`approvalDate` timestamp,
	`fundedDate` timestamp,
	`withdrawnDate` timestamp,
	`creditScore` int,
	`dscr` decimal(5,2),
	`uwNotes` text,
	`declineReason` text,
	`compliancePack` varchar(50),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_satisfiedBy_users_id_fk` FOREIGN KEY (`satisfiedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_waivedBy_users_id_fk` FOREIGN KEY (`waivedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_notes` ADD CONSTRAINT `deal_notes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_notes` ADD CONSTRAINT `deal_notes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_notes` ADD CONSTRAINT `deal_notes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_timeline` ADD CONSTRAINT `deal_timeline_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_timeline` ADD CONSTRAINT `deal_timeline_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_timeline` ADD CONSTRAINT `deal_timeline_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_leadId_leads_id_fk` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_assignedLO_users_id_fk` FOREIGN KEY (`assignedLO`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_assignedUW_users_id_fk` FOREIGN KEY (`assignedUW`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_assignedCL_users_id_fk` FOREIGN KEY (`assignedCL`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_deal_conditions_dealId` ON `deal_conditions` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_conditions_status` ON `deal_conditions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_deal_documents_dealId` ON `deal_documents` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_documents_status` ON `deal_documents` (`status`);--> statement-breakpoint
CREATE INDEX `idx_deal_notes_dealId` ON `deal_notes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_timeline_dealId` ON `deal_timeline` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_timeline_createdAt` ON `deal_timeline` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_deals_tenantId` ON `deals` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_deals_leadId` ON `deals` (`leadId`);--> statement-breakpoint
CREATE INDEX `idx_deals_stage` ON `deals` (`stage`);--> statement-breakpoint
CREATE INDEX `idx_deals_assignedLO` ON `deals` (`assignedLO`);--> statement-breakpoint
CREATE INDEX `idx_deals_assignedUW` ON `deals` (`assignedUW`);--> statement-breakpoint
CREATE INDEX `idx_deals_loanNumber` ON `deals` (`loanNumber`);