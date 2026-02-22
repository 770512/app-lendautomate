CREATE TABLE `integration_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`integrationKey` varchar(100) NOT NULL,
	`encryptedValue` text,
	`config` json,
	`isEnabled` boolean NOT NULL DEFAULT false,
	`lastTestedAt` timestamp,
	`testStatus` enum('untested','success','failed') NOT NULL DEFAULT 'untested',
	`testMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `integration_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_integration_tenant_key` UNIQUE(`tenantId`,`integrationKey`)
);
--> statement-breakpoint
ALTER TABLE `integration_settings` ADD CONSTRAINT `integration_settings_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_integration_tenantId` ON `integration_settings` (`tenantId`);