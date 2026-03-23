CREATE TABLE `tutorial_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`tenantId` int,
	`pageRoute` varchar(255) NOT NULL,
	`videoTitle` varchar(255) NOT NULL,
	`requestedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tutorial_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tutorial_requests` ADD CONSTRAINT `tutorial_requests_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_userId` ON `tutorial_requests` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_tenantId` ON `tutorial_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_pageRoute` ON `tutorial_requests` (`pageRoute`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_requestedAt` ON `tutorial_requests` (`requestedAt`);