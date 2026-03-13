CREATE TABLE `webhook_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int,
	`provider` varchar(50) NOT NULL DEFAULT 'dropbox_sign',
	`eventType` varchar(100) NOT NULL,
	`envelopeId` varchar(255),
	`payload` json,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `webhook_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `webhook_events` ADD CONSTRAINT `webhook_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_webhook_events_tenantId` ON `webhook_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_webhook_events_provider` ON `webhook_events` (`provider`);--> statement-breakpoint
CREATE INDEX `idx_webhook_events_receivedAt` ON `webhook_events` (`receivedAt`);