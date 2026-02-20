ALTER TABLE `tenant_settings` ADD `digestEnabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `digestHour` int DEFAULT 8 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `digestStages` json;