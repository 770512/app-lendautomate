CREATE TABLE `fee_receipt_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`loanNumber` varchar(100),
	`recipientEmail` varchar(320) NOT NULL,
	`recipientName` varchar(300),
	`triggeredBy` enum('manual','bulk','reminder') NOT NULL DEFAULT 'manual',
	`actorId` int,
	`actorName` varchar(200),
	`sent` boolean NOT NULL DEFAULT false,
	`errorMessage` text,
	`pdfUrl` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `fee_receipt_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `feeReminderEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `feeReminderDays` int DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE `fee_receipt_log` ADD CONSTRAINT `fee_receipt_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fee_receipt_log` ADD CONSTRAINT `fee_receipt_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_frl_dealId` ON `fee_receipt_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_frl_tenantId` ON `fee_receipt_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_frl_sentAt` ON `fee_receipt_log` (`sentAt`);