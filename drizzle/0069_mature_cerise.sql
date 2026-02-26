CREATE TABLE `investor_access_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`investorEmail` varchar(320) NOT NULL,
	`investorName` varchar(300),
	`ipAddress` varchar(45),
	`userAgent` varchar(500),
	`sessionToken` varchar(120),
	`loggedInAt` bigint NOT NULL,
	CONSTRAINT `investor_access_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_otp_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`email` varchar(255) NOT NULL,
	`code` varchar(10) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`attempts` int NOT NULL DEFAULT 0,
	`lockedUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_otp_codes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `investor_sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalLogoUrl` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalPrimaryColor` varchar(7);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalAccentColor` varchar(7);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalCompanyName` varchar(200);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalWelcomeMessage` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalSupportEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalFooterText` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalCustomDomain` varchar(253);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalCustomDomainVerified` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalCustomDomainVerifiedAt` bigint;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalCustomDomainTxtRecord` varchar(100);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `investorPortalCustomDomainStaleAt` bigint;--> statement-breakpoint
ALTER TABLE `investor_otp_codes` ADD CONSTRAINT `investor_otp_codes_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_otp_codes` ADD CONSTRAINT `investor_otp_codes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_sessions` ADD CONSTRAINT `investor_sessions_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_sessions` ADD CONSTRAINT `investor_sessions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ial_tenantId` ON `investor_access_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ial_investorId` ON `investor_access_log` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_ial_loggedInAt` ON `investor_access_log` (`loggedInAt`);--> statement-breakpoint
CREATE INDEX `idx_ial_investorEmail` ON `investor_access_log` (`investorEmail`);--> statement-breakpoint
CREATE INDEX `idx_investor_otp_investorId` ON `investor_otp_codes` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_investor_otp_email` ON `investor_otp_codes` (`email`);--> statement-breakpoint
CREATE INDEX `idx_investor_sessions_token` ON `investor_sessions` (`token`);--> statement-breakpoint
CREATE INDEX `idx_investor_sessions_investorId` ON `investor_sessions` (`investorId`);