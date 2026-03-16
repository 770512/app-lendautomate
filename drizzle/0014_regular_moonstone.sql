ALTER TABLE `scheduled_reports` ADD `mutedUntil` timestamp;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `consecutiveFailureThreshold` int DEFAULT 3 NOT NULL;