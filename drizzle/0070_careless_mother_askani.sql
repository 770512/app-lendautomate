CREATE TABLE `investor_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`docType` enum('government_id','accreditation','tax_id','void_cheque','bank_statement','other') NOT NULL,
	`fileName` varchar(500) NOT NULL,
	`fileUrl` varchar(1000) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`mimeType` varchar(100),
	`fileSizeBytes` int,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`reviewNotes` text,
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`loanId` int,
	`eventType` enum('loan_funded','loan_paid_off','loan_default','distribution_paid','capital_call_issued') NOT NULL,
	`subject` varchar(500) NOT NULL,
	`sentTo` varchar(320) NOT NULL,
	`status` enum('sent','failed','skipped') NOT NULL DEFAULT 'sent',
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `investor_documents` ADD CONSTRAINT `investor_documents_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_documents` ADD CONSTRAINT `investor_documents_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_documents` ADD CONSTRAINT `investor_documents_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_notifications` ADD CONSTRAINT `investor_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_notifications` ADD CONSTRAINT `investor_notifications_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_notifications` ADD CONSTRAINT `investor_notifications_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_inv_docs_tenantId` ON `investor_documents` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_docs_investorId` ON `investor_documents` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_inv_docs_status` ON `investor_documents` (`status`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_tenantId` ON `investor_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_investorId` ON `investor_notifications` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_loanId` ON `investor_notifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_eventType` ON `investor_notifications` (`eventType`);