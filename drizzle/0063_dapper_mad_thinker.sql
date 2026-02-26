CREATE TABLE `fee_reminder_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`loanNumber` varchar(50),
	`recipientEmail` varchar(320) NOT NULL,
	`recipientName` varchar(300),
	`triggeredBy` enum('cron','manual') NOT NULL DEFAULT 'cron',
	`sent` boolean NOT NULL DEFAULT false,
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `fee_reminder_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_frml_dealId` ON `fee_reminder_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_frml_tenantId` ON `fee_reminder_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_frml_sentAt` ON `fee_reminder_log` (`sentAt`);