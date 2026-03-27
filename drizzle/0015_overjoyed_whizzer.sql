CREATE TABLE `vault_charge_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`vaultId` int NOT NULL,
	`dealId` int,
	`stripePaymentIntentId` varchar(64) NOT NULL,
	`amountCents` int NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'usd',
	`status` enum('pending','succeeded','failed','cancelled') NOT NULL DEFAULT 'pending',
	`failureCode` varchar(128),
	`failureMessage` varchar(512),
	`description` varchar(512),
	`webhookReceivedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vault_charge_log_id` PRIMARY KEY(`id`),
	CONSTRAINT `vault_charge_log_stripePaymentIntentId_unique` UNIQUE(`stripePaymentIntentId`)
);
--> statement-breakpoint
ALTER TABLE `vault_charge_log` ADD CONSTRAINT `vault_charge_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_log` ADD CONSTRAINT `vault_charge_log_vaultId_payment_vault_id_fk` FOREIGN KEY (`vaultId`) REFERENCES `payment_vault`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_log` ADD CONSTRAINT `vault_charge_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_vcl_tenantId` ON `vault_charge_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_vcl_vaultId` ON `vault_charge_log` (`vaultId`);--> statement-breakpoint
CREATE INDEX `idx_vcl_stripePaymentIntentId` ON `vault_charge_log` (`stripePaymentIntentId`);