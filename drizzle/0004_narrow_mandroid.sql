CREATE TABLE `deal_screenings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`status` enum('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
	`extractedData` json,
	`aiMemo` text,
	`riskFlags` json,
	`documentsAnalysed` int DEFAULT 0,
	`modelUsed` varchar(100),
	`processingTimeMs` int,
	`errorMessage` text,
	`triggeredBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_screenings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deal_screenings` ADD CONSTRAINT `deal_screenings_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_screenings` ADD CONSTRAINT `deal_screenings_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_screenings` ADD CONSTRAINT `deal_screenings_triggeredBy_users_id_fk` FOREIGN KEY (`triggeredBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ds_dealId` ON `deal_screenings` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_ds_tenantId` ON `deal_screenings` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ds_status` ON `deal_screenings` (`status`);--> statement-breakpoint
CREATE INDEX `idx_ds_createdAt` ON `deal_screenings` (`createdAt`);