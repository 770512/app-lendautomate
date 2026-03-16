ALTER TABLE `tenant_settings` ADD `modExpiryRateChange` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `modExpiryTermExtension` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `modExpiryPrincipalAdj` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `modExpiryForbearance` int DEFAULT 14 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `modExpiryOther` int DEFAULT 30 NOT NULL;