CREATE TABLE `collections_agent_run_summary` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`triggeredBy` enum('cron','manual','manual_bulk') NOT NULL DEFAULT 'cron',
	`triggeredByUserId` int,
	`playbookId` int,
	`casesEvaluated` int NOT NULL DEFAULT 0,
	`casesSkippedCooldown` int NOT NULL DEFAULT 0,
	`casesSkippedOverride` int NOT NULL DEFAULT 0,
	`casesSkippedNoDpd` int NOT NULL DEFAULT 0,
	`actionsSuccess` int NOT NULL DEFAULT 0,
	`actionsFailed` int NOT NULL DEFAULT 0,
	`smsSent` int NOT NULL DEFAULT 0,
	`emailsSent` int NOT NULL DEFAULT 0,
	`durationMs` int,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `collections_agent_run_summary_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `collection_cases` ADD `agentSkipUntil` timestamp;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD `agentSkipReason` varchar(255);--> statement-breakpoint
ALTER TABLE `collections_agent_playbooks` ADD `splitPercent` int DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD CONSTRAINT `collections_agent_run_summary_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD CONSTRAINT `collections_agent_run_summary_triggeredByUserId_users_id_fk` FOREIGN KEY (`triggeredByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD CONSTRAINT `collections_agent_run_summary_playbookId_collections_agent_playbooks_id_fk` FOREIGN KEY (`playbookId`) REFERENCES `collections_agent_playbooks`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_cars_tenantId` ON `collections_agent_run_summary` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cars_startedAt` ON `collections_agent_run_summary` (`startedAt`);--> statement-breakpoint
CREATE INDEX `idx_cars_triggeredBy` ON `collections_agent_run_summary` (`triggeredBy`);