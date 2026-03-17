CREATE TABLE `payroll_webhook_secrets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`provider` enum('adp','guidepoint','bamboohr','rippling','manual') NOT NULL,
	`secret` varchar(512) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`description` varchar(255),
	`lastUsedAt` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payroll_webhook_secrets_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_pws_tenant_provider` UNIQUE(`tenantId`,`provider`)
);
--> statement-breakpoint
ALTER TABLE `payroll_webhook_secrets` ADD CONSTRAINT `payroll_webhook_secrets_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_webhook_secrets` ADD CONSTRAINT `payroll_webhook_secrets_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_pws_tenantId` ON `payroll_webhook_secrets` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pws_provider` ON `payroll_webhook_secrets` (`provider`);