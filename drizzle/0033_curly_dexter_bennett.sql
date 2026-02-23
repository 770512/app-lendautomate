CREATE TABLE `scheduled_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`createdBy` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`reportType` enum('portfolio_summary','origination_trend','pipeline_funnel','lo_performance','fund_performance','delinquency_report') NOT NULL,
	`frequency` enum('daily','weekly','monthly','quarterly') NOT NULL,
	`dayOfWeek` int,
	`dayOfMonth` int,
	`recipients` text NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`lastRunAt` timestamp,
	`nextRunAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `scheduled_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_scheduled_reports_tenantId` ON `scheduled_reports` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_scheduled_reports_nextRunAt` ON `scheduled_reports` (`nextRunAt`);