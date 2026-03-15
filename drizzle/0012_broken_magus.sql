CREATE TABLE `scheduled_report_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scheduleId` int NOT NULL,
	`tenantId` int NOT NULL,
	`status` enum('success','failure') NOT NULL,
	`recipients` text NOT NULL,
	`rowCount` int DEFAULT 0,
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scheduled_report_deliveries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_srd_scheduleId` ON `scheduled_report_deliveries` (`scheduleId`);--> statement-breakpoint
CREATE INDEX `idx_srd_tenantId` ON `scheduled_report_deliveries` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_srd_sentAt` ON `scheduled_report_deliveries` (`sentAt`);