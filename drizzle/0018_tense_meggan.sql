ALTER TABLE `tax_forms` ADD `correctedFormId` int;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD `correctionReason` text;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD `exportedAt` timestamp;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD `exportFormat` varchar(20);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_correctedFormId` ON `tax_forms` (`correctedFormId`);