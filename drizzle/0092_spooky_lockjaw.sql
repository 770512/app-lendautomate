CREATE TABLE `copilot_export_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`conversationId` int NOT NULL,
	`contextId` int NOT NULL,
	`contextType` varchar(20) NOT NULL DEFAULT 'loan',
	`filename` varchar(255) NOT NULL,
	`turnCount` int NOT NULL DEFAULT 0,
	`exportedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_export_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `copilot_export_logs` ADD CONSTRAINT `copilot_export_logs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_export_logs` ADD CONSTRAINT `copilot_export_logs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_export_logs` ADD CONSTRAINT `copilot_export_logs_conversationId_copilot_conversations_id_fk` FOREIGN KEY (`conversationId`) REFERENCES `copilot_conversations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_copilot_export_tenantId` ON `copilot_export_logs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_userId` ON `copilot_export_logs` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_conversationId` ON `copilot_export_logs` (`conversationId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_exportedAt` ON `copilot_export_logs` (`exportedAt`);