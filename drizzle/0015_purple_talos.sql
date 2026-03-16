CREATE TABLE `loan_modifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`modType` enum('rate_change','term_extension','principal_adjustment','forbearance','other') NOT NULL,
	`status` enum('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
	`fieldName` varchar(100) NOT NULL,
	`oldValue` text NOT NULL,
	`newValue` text NOT NULL,
	`effectiveDate` timestamp,
	`forbearanceEndDate` timestamp,
	`reason` text,
	`requestedBy` varchar(255) NOT NULL,
	`approvedBy` varchar(255),
	`approvedAt` timestamp,
	`rejectionReason` text,
	`pdfUrl` text,
	`pdfGeneratedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_modifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `modification_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`modificationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fieldName` varchar(100) NOT NULL,
	`oldValue` text NOT NULL,
	`newValue` text NOT NULL,
	`changedBy` varchar(255) NOT NULL,
	`changedAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	CONSTRAINT `modification_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_loan_modifications_loanId` ON `loan_modifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_loan_modifications_tenantId` ON `loan_modifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_loan_modifications_status` ON `loan_modifications` (`status`);--> statement-breakpoint
CREATE INDEX `idx_mod_history_loanId` ON `modification_history` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_mod_history_modificationId` ON `modification_history` (`modificationId`);--> statement-breakpoint
CREATE INDEX `idx_mod_history_tenantId` ON `modification_history` (`tenantId`);