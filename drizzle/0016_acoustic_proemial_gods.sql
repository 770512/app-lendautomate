ALTER TABLE `drip_send_log` ADD `openedAt` timestamp;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD `clickedAt` timestamp;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD `unsubscribedAt` timestamp;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD `trackingToken` varchar(64);