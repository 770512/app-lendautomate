DROP TABLE `alert_logs`;--> statement-breakpoint
DROP TABLE `alert_notifications`;--> statement-breakpoint
DROP TABLE `alert_suppressions`;--> statement-breakpoint
DROP TABLE `copilot_usage_analytics`;--> statement-breakpoint
DROP TABLE `model_comparisons`;--> statement-breakpoint
DROP TABLE `model_configurations`;--> statement-breakpoint
DROP TABLE `model_metrics`;--> statement-breakpoint
DROP TABLE `model_scores`;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD `isRead` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD `isArchived` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD `priority` varchar(16) DEFAULT 'normal';--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD `snoozeUntil` bigint;