ALTER TABLE `esign_envelopes` ADD `snoozeReason` text;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignMinReminderIntervalHours` int DEFAULT 24 NOT NULL;