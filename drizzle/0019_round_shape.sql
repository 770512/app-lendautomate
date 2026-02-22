CREATE TABLE `esign_envelopes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`provider` enum('dropbox_sign','docusign','adobe_sign') NOT NULL DEFAULT 'dropbox_sign',
	`externalEnvelopeId` varchar(255),
	`status` enum('draft','sent','delivered','completed','declined','voided') NOT NULL DEFAULT 'draft',
	`subject` varchar(500) NOT NULL,
	`message` text,
	`signers` json NOT NULL,
	`documentUrls` json NOT NULL,
	`completedAt` timestamp,
	`voidedAt` timestamp,
	`voidReason` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `esign_envelopes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_esign_tenantId` ON `esign_envelopes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_esign_dealId` ON `esign_envelopes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_esign_loanId` ON `esign_envelopes` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_esign_status` ON `esign_envelopes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_esign_externalId` ON `esign_envelopes` (`externalEnvelopeId`);