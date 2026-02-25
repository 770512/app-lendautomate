ALTER TABLE `esign_envelopes` ADD `reminderCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD `escalationSentAt` timestamp;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignEscalationEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignEscalationAfterReminders` int DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignEscalationSubject` varchar(500);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `esignEscalationBody` text;