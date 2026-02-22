CREATE TABLE `doc_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`category` enum('commitment_letter','loan_agreement','promissory_note','deed_of_trust','closing_disclosure','payoff_letter','extension_agreement','modification_agreement','forbearance_agreement','other') NOT NULL DEFAULT 'other',
	`bodyHtml` text NOT NULL,
	`mergeFields` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`createdBy` int,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `doc_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `generated_docs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`templateId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`name` varchar(300) NOT NULL,
	`renderedHtml` text NOT NULL,
	`mergeContext` json,
	`generatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `generated_docs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `doc_templates` ADD CONSTRAINT `doc_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_templates` ADD CONSTRAINT `doc_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_templates` ADD CONSTRAINT `doc_templates_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_templateId_doc_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `doc_templates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_generatedBy_users_id_fk` FOREIGN KEY (`generatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_doc_templates_tenantId` ON `doc_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_templates_category` ON `doc_templates` (`category`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_tenantId` ON `generated_docs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_dealId` ON `generated_docs` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_loanId` ON `generated_docs` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_templateId` ON `generated_docs` (`templateId`);