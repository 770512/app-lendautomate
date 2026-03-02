CREATE TABLE `lender_notification_digest_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`digestFrequency` enum('daily','weekly','disabled') NOT NULL DEFAULT 'disabled',
	`lastDigestSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lender_notification_digest_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_digest_prefs_unique` UNIQUE(`userId`,`tenantId`)
);
--> statement-breakpoint
ALTER TABLE `lender_notification_digest_prefs` ADD CONSTRAINT `lender_notification_digest_prefs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notification_digest_prefs` ADD CONSTRAINT `lender_notification_digest_prefs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_digest_prefs_tenantId` ON `lender_notification_digest_prefs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_digest_prefs_frequency` ON `lender_notification_digest_prefs` (`digestFrequency`);