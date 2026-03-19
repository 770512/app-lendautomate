CREATE TABLE `intake_form_export_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`formId` int NOT NULL,
	`tenantId` int NOT NULL,
	`cadence` varchar(16) NOT NULL DEFAULT 'weekly',
	`lastRunAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intake_form_export_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `intake_form_export_schedules` ADD CONSTRAINT `intake_form_export_schedules_formId_lead_intake_forms_id_fk` FOREIGN KEY (`formId`) REFERENCES `lead_intake_forms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_export_schedules` ADD CONSTRAINT `intake_form_export_schedules_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ifes_formId` ON `intake_form_export_schedules` (`formId`);--> statement-breakpoint
CREATE INDEX `idx_ifes_tenantId` ON `intake_form_export_schedules` (`tenantId`);