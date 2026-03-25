ALTER TABLE `tenant_settings` ADD `costReportEmailOptOut` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `costReportUnsubscribeToken` varchar(128);