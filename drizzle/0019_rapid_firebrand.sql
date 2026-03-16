CREATE TABLE `fire_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`taxYear` int NOT NULL,
	`formType` enum('1098','1099-INT') NOT NULL,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`status` enum('pending','accepted','rejected','acknowledged') NOT NULL DEFAULT 'pending',
	`confirmationNumber` varchar(50),
	`rejectionReason` text,
	`acknowledgedAt` timestamp,
	`recordCount` int NOT NULL,
	`isTest` boolean NOT NULL DEFAULT false,
	`transmitterTin` varchar(9) NOT NULL,
	`transmitterName` varchar(255) NOT NULL,
	`filename` varchar(255) NOT NULL,
	`exportedBy` int,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `fire_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `fire_submissions` ADD CONSTRAINT `fire_submissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fire_submissions` ADD CONSTRAINT `fire_submissions_exportedBy_users_id_fk` FOREIGN KEY (`exportedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_fire_sub_tenantId` ON `fire_submissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_taxYear` ON `fire_submissions` (`taxYear`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_formType` ON `fire_submissions` (`formType`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_status` ON `fire_submissions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_exportedBy` ON `fire_submissions` (`exportedBy`);