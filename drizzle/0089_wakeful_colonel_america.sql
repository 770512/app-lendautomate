CREATE TABLE `copilot_conversations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`contextType` varchar(20) NOT NULL DEFAULT 'loan',
	`contextId` int NOT NULL,
	`messages` json NOT NULL,
	`turnCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `copilot_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD CONSTRAINT `copilot_conversations_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD CONSTRAINT `copilot_conversations_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_tenantId` ON `copilot_conversations` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_userId` ON `copilot_conversations` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_contextType_contextId` ON `copilot_conversations` (`contextType`,`contextId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_updatedAt` ON `copilot_conversations` (`updatedAt`);