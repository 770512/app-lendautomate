CREATE TABLE `notification_delivery_log` (
	`id` varchar(128) NOT NULL,
	`notificationId` varchar(128) NOT NULL,
	`channel` varchar(32) NOT NULL,
	`status` enum('pending','delivered','failed','bounced') NOT NULL DEFAULT 'pending',
	`attempt` int NOT NULL DEFAULT 1,
	`error` text,
	`nextRetryAt` bigint,
	`deliveredAt` bigint,
	`createdAt` bigint NOT NULL,
	`updatedAt` bigint NOT NULL,
	CONSTRAINT `notification_delivery_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_ndl_notificationId` ON `notification_delivery_log` (`notificationId`);--> statement-breakpoint
CREATE INDEX `idx_ndl_status` ON `notification_delivery_log` (`status`);--> statement-breakpoint
CREATE INDEX `idx_ndl_nextRetryAt` ON `notification_delivery_log` (`nextRetryAt`);