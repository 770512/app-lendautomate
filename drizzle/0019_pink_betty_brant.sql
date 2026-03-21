ALTER TABLE `escrow_digest_log` ADD `retryCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `escrow_digest_log` ADD `retriedFromId` int;