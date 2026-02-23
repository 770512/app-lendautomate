CREATE TABLE `tenantProducts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`deals` boolean NOT NULL DEFAULT true,
	`loans` boolean NOT NULL DEFAULT true,
	`leads` boolean NOT NULL DEFAULT true,
	`funds` boolean NOT NULL DEFAULT true,
	`investors` boolean NOT NULL DEFAULT true,
	`syndication` boolean NOT NULL DEFAULT true,
	`collections` boolean NOT NULL DEFAULT true,
	`documents` boolean NOT NULL DEFAULT true,
	`reports` boolean NOT NULL DEFAULT true,
	`automation` boolean NOT NULL DEFAULT true,
	`workflowBuilder` boolean NOT NULL DEFAULT true,
	`integrations` boolean NOT NULL DEFAULT true,
	`taxForms` boolean NOT NULL DEFAULT true,
	`investorPortal` boolean NOT NULL DEFAULT true,
	`creditDecisioning` boolean NOT NULL DEFAULT true,
	`userManagement` boolean NOT NULL DEFAULT true,
	`rolesPermissions` boolean NOT NULL DEFAULT true,
	`auditLog` boolean NOT NULL DEFAULT true,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenantProducts_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenantProducts_tenantId_unique` UNIQUE(`tenantId`)
);
--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD CONSTRAINT `tenantProducts_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;