ALTER TABLE `escrow_digest_log` ADD `deliveredAt` timestamp;--> statement-breakpoint
ALTER TABLE `escrow_digest_log` ADD `confirmedStatus` varchar(32);