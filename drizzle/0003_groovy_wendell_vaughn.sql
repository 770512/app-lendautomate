ALTER TABLE `lender_notification_digest_prefs` ADD `quietHoursEnabled` tinyint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_notification_digest_prefs` ADD `quietHoursStart` int DEFAULT 22 NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_notification_digest_prefs` ADD `quietHoursEnd` int DEFAULT 8 NOT NULL;