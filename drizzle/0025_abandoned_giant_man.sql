ALTER TABLE `payroll_webhook_log` MODIFY COLUMN `status` enum('received','processed','failed','pending') NOT NULL DEFAULT 'received';--> statement-breakpoint
ALTER TABLE `payroll_webhook_log` ADD `retryCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `payroll_webhook_log` ADD `lastRetriedAt` timestamp;