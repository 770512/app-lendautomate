ALTER TABLE `investor_push_subscriptions` ADD `quietHoursEnabled` tinyint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `investor_push_subscriptions` ADD `quietHoursStart` int DEFAULT 22 NOT NULL;--> statement-breakpoint
ALTER TABLE `investor_push_subscriptions` ADD `quietHoursEnd` int DEFAULT 8 NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD `quietHoursEnabled` tinyint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD `quietHoursStart` int DEFAULT 22 NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD `quietHoursEnd` int DEFAULT 8 NOT NULL;