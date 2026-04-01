CREATE TABLE `access_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`requesterId` int NOT NULL,
	`targetStage` varchar(64) NOT NULL,
	`message` text,
	`status` enum('pending','approved','dismissed') NOT NULL DEFAULT 'pending',
	`resolvedById` int,
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `access_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `access_requests` ADD CONSTRAINT `access_requests_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `access_requests` ADD CONSTRAINT `access_requests_requesterId_users_id_fk` FOREIGN KEY (`requesterId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `access_requests` ADD CONSTRAINT `access_requests_resolvedById_users_id_fk` FOREIGN KEY (`resolvedById`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ar_tenantId_status` ON `access_requests` (`tenantId`,`status`);--> statement-breakpoint
CREATE INDEX `idx_ar_requesterId` ON `access_requests` (`requesterId`);