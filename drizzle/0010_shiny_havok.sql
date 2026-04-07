CREATE TABLE `alert_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`alertType` varchar(100) NOT NULL,
	`title` varchar(255) NOT NULL,
	`messageTemplate` longtext NOT NULL,
	`severity` enum('low','medium','high','critical') NOT NULL,
	`description` text,
	`variables` longtext,
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`createdBy` int NOT NULL,
	`updatedBy` int NOT NULL,
	CONSTRAINT `alert_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_alertTemplates_unique` UNIQUE(`tenantId`,`alertType`)
);
--> statement-breakpoint
ALTER TABLE `alert_templates` ADD CONSTRAINT `alert_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_templates` ADD CONSTRAINT `alert_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_templates` ADD CONSTRAINT `alert_templates_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_alertTemplates_tenantId_alertType` ON `alert_templates` (`tenantId`,`alertType`);--> statement-breakpoint
CREATE INDEX `idx_alertTemplates_tenantId_enabled` ON `alert_templates` (`tenantId`,`enabled`);