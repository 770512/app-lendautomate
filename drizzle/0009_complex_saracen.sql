CREATE TABLE `envelope_template_fields` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fieldType` enum('signature','initials','date','text') NOT NULL,
	`signerRole` varchar(100) NOT NULL,
	`pageNumber` int NOT NULL DEFAULT 1,
	`xPos` decimal(8,4) NOT NULL,
	`yPos` decimal(8,4) NOT NULL,
	`width` decimal(8,4),
	`height` decimal(8,4),
	`documentIndex` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `envelope_template_fields_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `envelope_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`signerRoles` json,
	`sourceEnvelopeId` int,
	`createdBy` int,
	`usageCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `envelope_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `envelope_template_fields` ADD CONSTRAINT `envelope_template_fields_templateId_envelope_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `envelope_templates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_template_fields` ADD CONSTRAINT `envelope_template_fields_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_templates` ADD CONSTRAINT `envelope_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_templates` ADD CONSTRAINT `envelope_templates_sourceEnvelopeId_native_envelopes_id_fk` FOREIGN KEY (`sourceEnvelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_templates` ADD CONSTRAINT `envelope_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_field_templateId` ON `envelope_template_fields` (`templateId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_field_tenantId` ON `envelope_template_fields` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_tenantId` ON `envelope_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_createdBy` ON `envelope_templates` (`createdBy`);