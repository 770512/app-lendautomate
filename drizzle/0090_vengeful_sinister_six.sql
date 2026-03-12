ALTER TABLE `copilot_conversations` ADD `sharedWithTenant` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD `sharedByUserId` int;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD `sharedAt` timestamp;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD CONSTRAINT `copilot_conversations_sharedByUserId_users_id_fk` FOREIGN KEY (`sharedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;