CREATE TABLE `intake_form_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`formId` int NOT NULL,
	`leadId` int,
	`tenantId` int NOT NULL,
	`answers` json NOT NULL,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intake_form_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `intake_form_submissions` ADD CONSTRAINT `intake_form_submissions_formId_lead_intake_forms_id_fk` FOREIGN KEY (`formId`) REFERENCES `lead_intake_forms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_submissions` ADD CONSTRAINT `intake_form_submissions_leadId_leads_id_fk` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_submissions` ADD CONSTRAINT `intake_form_submissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ifs_formId` ON `intake_form_submissions` (`formId`);--> statement-breakpoint
CREATE INDEX `idx_ifs_leadId` ON `intake_form_submissions` (`leadId`);--> statement-breakpoint
CREATE INDEX `idx_ifs_tenantId` ON `intake_form_submissions` (`tenantId`);