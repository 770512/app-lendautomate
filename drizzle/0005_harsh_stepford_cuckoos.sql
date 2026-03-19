CREATE TABLE `lead_intake_form_fields` (
	`id` int AUTO_INCREMENT NOT NULL,
	`formId` int NOT NULL,
	`fieldType` enum('text','email','phone','number','select','textarea','checkbox','date') NOT NULL,
	`label` varchar(255) NOT NULL,
	`placeholder` varchar(255),
	`helpText` varchar(500),
	`required` boolean NOT NULL DEFAULT false,
	`options` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lead_intake_form_fields_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lead_intake_forms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`description` text,
	`isPublished` boolean NOT NULL DEFAULT false,
	`submitButtonLabel` varchar(100) DEFAULT 'Submit Application',
	`successMessage` text,
	`publicToken` varchar(64),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lead_intake_forms_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_lif_tenant_slug` UNIQUE(`tenantId`,`slug`),
	CONSTRAINT `uq_lif_publicToken` UNIQUE(`publicToken`)
);
--> statement-breakpoint
ALTER TABLE `lead_intake_form_fields` ADD CONSTRAINT `lead_intake_form_fields_formId_lead_intake_forms_id_fk` FOREIGN KEY (`formId`) REFERENCES `lead_intake_forms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_intake_forms` ADD CONSTRAINT `lead_intake_forms_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_intake_forms` ADD CONSTRAINT `lead_intake_forms_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_liff_formId` ON `lead_intake_form_fields` (`formId`);--> statement-breakpoint
CREATE INDEX `idx_liff_sortOrder` ON `lead_intake_form_fields` (`sortOrder`);--> statement-breakpoint
CREATE INDEX `idx_lif_tenantId` ON `lead_intake_forms` (`tenantId`);