CREATE TABLE `plan_module_change_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planId` int NOT NULL,
	`changedByUserId` int NOT NULL,
	`moduleName` varchar(100) NOT NULL,
	`fromValue` tinyint NOT NULL,
	`toValue` tinyint NOT NULL,
	`changedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `plan_module_change_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `plan_module_change_log` ADD CONSTRAINT `plan_module_change_log_planId_subscription_plans_id_fk` FOREIGN KEY (`planId`) REFERENCES `subscription_plans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `plan_module_change_log` ADD CONSTRAINT `plan_module_change_log_changedByUserId_users_id_fk` FOREIGN KEY (`changedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_plan_module_log_planId` ON `plan_module_change_log` (`planId`);--> statement-breakpoint
CREATE INDEX `idx_plan_module_log_changedAt` ON `plan_module_change_log` (`changedAt`);--> statement-breakpoint
CREATE INDEX `idx_plan_module_log_userId` ON `plan_module_change_log` (`changedByUserId`);