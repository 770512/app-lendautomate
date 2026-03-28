CREATE TABLE `hmda_export_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`filingYear` int NOT NULL,
	`recordCount` int NOT NULL DEFAULT 0,
	`exportFormat` enum('csv','pipe') NOT NULL DEFAULT 'pipe',
	`exportedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hmda_export_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hmda_review_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`hmdaDataId` int NOT NULL,
	`reviewStatus` enum('pending','reviewed','needs_correction','approved') NOT NULL DEFAULT 'pending',
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `hmda_review_log_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_hrl_unique` UNIQUE(`tenantId`,`hmdaDataId`)
);
--> statement-breakpoint
ALTER TABLE `hmda_export_log` ADD CONSTRAINT `hmda_export_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_export_log` ADD CONSTRAINT `hmda_export_log_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_review_log` ADD CONSTRAINT `hmda_review_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_review_log` ADD CONSTRAINT `hmda_review_log_hmdaDataId_hmda_data_id_fk` FOREIGN KEY (`hmdaDataId`) REFERENCES `hmda_data`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_review_log` ADD CONSTRAINT `hmda_review_log_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_hel_tenantId_filingYear` ON `hmda_export_log` (`tenantId`,`filingYear`);--> statement-breakpoint
CREATE INDEX `idx_hel_exportedAt` ON `hmda_export_log` (`exportedAt`);--> statement-breakpoint
CREATE INDEX `idx_hrl_tenantId` ON `hmda_review_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_hrl_reviewStatus` ON `hmda_review_log` (`reviewStatus`);