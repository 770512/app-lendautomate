CREATE TABLE `audit_log_export_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`filterEntityType` varchar(64),
	`filterAction` varchar(128),
	`filterSearch` varchar(255),
	`rowCount` int NOT NULL DEFAULT 0,
	`status` enum('success','cancelled','error') NOT NULL DEFAULT 'success',
	`errorMessage` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `audit_log_export_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `audit_log_export_runs` ADD CONSTRAINT `audit_log_export_runs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_log_export_runs` ADD CONSTRAINT `audit_log_export_runs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_aler_tenantId` ON `audit_log_export_runs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_aler_userId` ON `audit_log_export_runs` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_aler_startedAt` ON `audit_log_export_runs` (`startedAt`);