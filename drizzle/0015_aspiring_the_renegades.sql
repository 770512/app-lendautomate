CREATE TABLE `tradeline_disputes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`creditReportId` int NOT NULL,
	`tradelineCreditor` varchar(255) NOT NULL,
	`tradelineAccountNumber` varchar(100),
	`tradelineBalance` varchar(50),
	`disputeReason` text NOT NULL,
	`status` enum('open','resolved','withdrawn') NOT NULL DEFAULT 'open',
	`disputeLetterUrl` varchar(1024),
	`flaggedBy` int,
	`flaggedByName` varchar(200),
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tradeline_disputes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_creditReportId_credit_reports_id_fk` FOREIGN KEY (`creditReportId`) REFERENCES `credit_reports`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_flaggedBy_users_id_fk` FOREIGN KEY (`flaggedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_td_tenantId` ON `tradeline_disputes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_td_dealId` ON `tradeline_disputes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_td_creditReportId` ON `tradeline_disputes` (`creditReportId`);--> statement-breakpoint
CREATE INDEX `idx_td_status` ON `tradeline_disputes` (`status`);