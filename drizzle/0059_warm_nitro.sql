ALTER TABLE `tenant_settings` ADD `feePendingAlertDays` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `feePendingAlertEnabled` boolean DEFAULT true NOT NULL;