ALTER TABLE `tenant_settings` ADD `borrowerPortalCustomDomain` varchar(253);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalCustomDomainVerified` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalCustomDomainVerifiedAt` bigint;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalCustomDomainTxtRecord` varchar(100);