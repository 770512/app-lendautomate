ALTER TABLE `deals` MODIFY COLUMN `stage` enum('application','review','processing','underwriting','approved','conditional_approval','clear_to_close','closing','funded','withdrawn','declined') NOT NULL DEFAULT 'application';--> statement-breakpoint
ALTER TABLE `deals` ADD `firstOpenedAt` timestamp;--> statement-breakpoint
ALTER TABLE `intake_form_export_schedules` ADD `pauseUntil` timestamp;