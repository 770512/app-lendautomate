ALTER TABLE `tenant_settings` ADD `borrowerPortalLogoUrl` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalPrimaryColor` varchar(7);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalAccentColor` varchar(7);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalCompanyName` varchar(200);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalWelcomeMessage` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalSupportEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalFooterText` text;