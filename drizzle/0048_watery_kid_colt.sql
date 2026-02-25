CREATE TABLE `draw_status_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawId` int NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fromStatus` varchar(50),
	`toStatus` varchar(50) NOT NULL,
	`changedBy` int,
	`changedByName` varchar(200),
	`notes` text,
	`changedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `draw_status_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `drawAgingThresholdDays` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `drawBudgetVarianceThreshold` decimal(5,2) DEFAULT '90.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `drawEmailNotificationsEnabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_drawId_construction_draws_id_fk` FOREIGN KEY (`drawId`) REFERENCES `construction_draws`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_changedBy_users_id_fk` FOREIGN KEY (`changedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_dsh_drawId` ON `draw_status_history` (`drawId`);--> statement-breakpoint
CREATE INDEX `idx_dsh_tenantId` ON `draw_status_history` (`tenantId`);