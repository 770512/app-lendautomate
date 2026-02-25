CREATE TABLE `draw_comment_reactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`commentId` int NOT NULL,
	`drawId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`emoji` varchar(10) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `draw_comment_reactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `draw_comment_reactions` ADD CONSTRAINT `draw_comment_reactions_commentId_draw_comments_id_fk` FOREIGN KEY (`commentId`) REFERENCES `draw_comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comment_reactions` ADD CONSTRAINT `draw_comment_reactions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_dcr_commentId` ON `draw_comment_reactions` (`commentId`);--> statement-breakpoint
CREATE INDEX `idx_dcr_tenantId` ON `draw_comment_reactions` (`tenantId`);