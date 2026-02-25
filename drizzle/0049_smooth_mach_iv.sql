CREATE TABLE `draw_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawId` int NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userName` varchar(200),
	`body` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `draw_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_drawId_construction_draws_id_fk` FOREIGN KEY (`drawId`) REFERENCES `construction_draws`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_dc_drawId` ON `draw_comments` (`drawId`);--> statement-breakpoint
CREATE INDEX `idx_dc_tenantId` ON `draw_comments` (`tenantId`);