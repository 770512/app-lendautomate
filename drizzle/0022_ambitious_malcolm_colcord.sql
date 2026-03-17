CREATE TABLE `payroll_webhook_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`batchId` int,
	`provider` enum('adp','guidepoint','bamboohr','rippling','manual') NOT NULL,
	`externalTransactionId` varchar(255),
	`eventType` varchar(100) NOT NULL,
	`status` enum('received','processed','failed') NOT NULL DEFAULT 'received',
	`payload` text,
	`errorMessage` text,
	`processedAt` timestamp,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payroll_webhook_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `payroll_webhook_log` ADD CONSTRAINT `payroll_webhook_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_webhook_log` ADD CONSTRAINT `payroll_webhook_log_batchId_bonus_payroll_batches_id_fk` FOREIGN KEY (`batchId`) REFERENCES `bonus_payroll_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_pwl_tenantId` ON `payroll_webhook_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pwl_batchId` ON `payroll_webhook_log` (`batchId`);--> statement-breakpoint
CREATE INDEX `idx_pwl_provider` ON `payroll_webhook_log` (`provider`);--> statement-breakpoint
CREATE INDEX `idx_pwl_receivedAt` ON `payroll_webhook_log` (`receivedAt`);