CREATE TABLE `native_audit_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`envelopeId` int NOT NULL,
	`signerId` int,
	`tenantId` int NOT NULL,
	`eventType` enum('envelope_created','envelope_sent','signer_viewed','signer_signed','signer_declined','field_completed','envelope_completed','envelope_voided','certificate_generated') NOT NULL,
	`description` text,
	`ipAddress` varchar(64),
	`userAgent` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `native_audit_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_envelopes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`title` varchar(500) NOT NULL,
	`message` text,
	`status` enum('draft','sent','in_progress','completed','voided') NOT NULL DEFAULT 'draft',
	`signingToken` varchar(128) NOT NULL,
	`certificateUrl` text,
	`documentUrls` json NOT NULL,
	`completedAt` timestamp,
	`voidedAt` timestamp,
	`voidReason` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `native_envelopes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_signature_fields` (
	`id` int AUTO_INCREMENT NOT NULL,
	`envelopeId` int NOT NULL,
	`signerId` int,
	`tenantId` int NOT NULL,
	`fieldType` enum('signature','initials','date','text','checkbox') NOT NULL,
	`pageNumber` int NOT NULL DEFAULT 1,
	`xPos` decimal(7,4) NOT NULL,
	`yPos` decimal(7,4) NOT NULL,
	`width` decimal(7,4) NOT NULL,
	`height` decimal(7,4) NOT NULL,
	`value` text,
	`required` boolean NOT NULL DEFAULT true,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `native_signature_fields_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_signers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`envelopeId` int NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`role` varchar(100) NOT NULL DEFAULT 'signer',
	`signingOrder` int NOT NULL DEFAULT 1,
	`status` enum('pending','sent','viewed','signed','declined') NOT NULL DEFAULT 'pending',
	`signerToken` varchar(128) NOT NULL,
	`signatureDataUrl` text,
	`initialsDataUrl` text,
	`signedAt` timestamp,
	`declinedAt` timestamp,
	`declineReason` text,
	`ipAddress` varchar(64),
	`userAgent` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `native_signers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `native_audit_events` ADD CONSTRAINT `native_audit_events_envelopeId_native_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_audit_events` ADD CONSTRAINT `native_audit_events_signerId_native_signers_id_fk` FOREIGN KEY (`signerId`) REFERENCES `native_signers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_audit_events` ADD CONSTRAINT `native_audit_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signature_fields` ADD CONSTRAINT `native_signature_fields_envelopeId_native_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signature_fields` ADD CONSTRAINT `native_signature_fields_signerId_native_signers_id_fk` FOREIGN KEY (`signerId`) REFERENCES `native_signers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signature_fields` ADD CONSTRAINT `native_signature_fields_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signers` ADD CONSTRAINT `native_signers_envelopeId_native_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signers` ADD CONSTRAINT `native_signers_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_native_audit_envelopeId` ON `native_audit_events` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_native_audit_tenantId` ON `native_audit_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_audit_signerId` ON `native_audit_events` (`signerId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_tenantId` ON `native_envelopes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_dealId` ON `native_envelopes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_loanId` ON `native_envelopes` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_status` ON `native_envelopes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_native_env_token` ON `native_envelopes` (`signingToken`);--> statement-breakpoint
CREATE INDEX `idx_native_field_envelopeId` ON `native_signature_fields` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_native_field_signerId` ON `native_signature_fields` (`signerId`);--> statement-breakpoint
CREATE INDEX `idx_native_field_tenantId` ON `native_signature_fields` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_envelopeId` ON `native_signers` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_tenantId` ON `native_signers` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_token` ON `native_signers` (`signerToken`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_status` ON `native_signers` (`status`);