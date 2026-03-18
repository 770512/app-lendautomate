ALTER TABLE `copilot_conversations` ADD `sharedUntil` timestamp;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD `isPinned` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `auditLogRetentionDays` int DEFAULT 90 NOT NULL;