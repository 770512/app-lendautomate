CREATE TABLE `draw_attachments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawId` int NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`uploadedBy` int,
	`fileName` varchar(255) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileUrl` varchar(1000) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`fileSize` int NOT NULL,
	`category` enum('inspection_report','draw_request','invoice','photo','other') NOT NULL DEFAULT 'other',
	`notes` text,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `draw_attachments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `draw_schedule_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanProductId` int NOT NULL,
	`drawNumber` int NOT NULL,
	`label` varchar(100),
	`percentageOfBudget` decimal(5,2) NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `draw_schedule_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_drawId_construction_draws_id_fk` FOREIGN KEY (`drawId`) REFERENCES `construction_draws`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_schedule_templates` ADD CONSTRAINT `draw_schedule_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_schedule_templates` ADD CONSTRAINT `draw_schedule_templates_loanProductId_loan_products_id_fk` FOREIGN KEY (`loanProductId`) REFERENCES `loan_products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_da_drawId` ON `draw_attachments` (`drawId`);--> statement-breakpoint
CREATE INDEX `idx_da_loanId` ON `draw_attachments` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_da_tenantId` ON `draw_attachments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dst_tenantId` ON `draw_schedule_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dst_productId` ON `draw_schedule_templates` (`loanProductId`);