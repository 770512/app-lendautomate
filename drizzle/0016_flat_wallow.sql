ALTER TABLE `webhook_events` ADD `dealId` int;--> statement-breakpoint
ALTER TABLE `webhook_events` ADD `scoreDelta` int;--> statement-breakpoint
ALTER TABLE `webhook_events` ADD `signatureStatus` enum('verified','missing','invalid','skipped') DEFAULT 'skipped';--> statement-breakpoint
ALTER TABLE `webhook_events` ADD `retryCount` int DEFAULT 0 NOT NULL;