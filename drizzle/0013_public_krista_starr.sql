ALTER TABLE `scheduled_report_deliveries` ADD `acknowledgedAt` timestamp;--> statement-breakpoint
CREATE INDEX `idx_srd_scheduleId_sentAt` ON `scheduled_report_deliveries` (`scheduleId`,`sentAt`);