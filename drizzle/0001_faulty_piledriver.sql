ALTER TABLE `filter_presets` ADD `isShared` boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_fp_tenantId_page_shared` ON `filter_presets` (`tenantId`,`page`,`isShared`);