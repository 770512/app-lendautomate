CREATE TABLE `payment_vault` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`stripeCustomerId` varchar(64) NOT NULL,
	`stripePaymentMethodId` varchar(64) NOT NULL,
	`label` varchar(128),
	`methodType` enum('card','us_bank_account') NOT NULL DEFAULT 'card',
	`isDefault` boolean NOT NULL DEFAULT false,
	`borrowerEmail` varchar(255),
	`borrowerName` varchar(255),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payment_vault_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `payment_vault` ADD CONSTRAINT `payment_vault_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_vault` ADD CONSTRAINT `payment_vault_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_vault` ADD CONSTRAINT `payment_vault_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_payment_vault_tenantId` ON `payment_vault` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_payment_vault_dealId` ON `payment_vault` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_payment_vault_stripeCustomerId` ON `payment_vault` (`stripeCustomerId`);