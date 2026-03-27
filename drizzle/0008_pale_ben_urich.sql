ALTER TABLE `tenant_settings` ADD `taskReminderHours` int DEFAULT 24 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `taskEscalationOverdueDays` int DEFAULT 2 NOT NULL;