CREATE TABLE `deal_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`status` enum('pending','in_progress','completed','cancelled') NOT NULL DEFAULT 'pending',
	`priority` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`assignedTo` int,
	`createdBy` int,
	`dueDate` timestamp,
	`completedAt` timestamp,
	`source` enum('manual','automation','screening') NOT NULL DEFAULT 'manual',
	`screeningId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_screeningId_deal_screenings_id_fk` FOREIGN KEY (`screeningId`) REFERENCES `deal_screenings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_dt_dealId` ON `deal_tasks` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_dt_tenantId` ON `deal_tasks` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dt_assignedTo` ON `deal_tasks` (`assignedTo`);--> statement-breakpoint
CREATE INDEX `idx_dt_status` ON `deal_tasks` (`status`);--> statement-breakpoint
CREATE INDEX `idx_dt_dueDate` ON `deal_tasks` (`dueDate`);