CREATE TABLE `document_annotation` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobId` int NOT NULL,
	`tenantId` int NOT NULL,
	`createdBy` int NOT NULL,
	`annotationType` enum('highlight','comment') NOT NULL DEFAULT 'highlight',
	`page` int NOT NULL DEFAULT 1,
	`position` json NOT NULL,
	`selectedText` text,
	`comment` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `document_annotation_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `document_annotation` ADD CONSTRAINT `document_annotation_jobId_doc_ingestion_job_id_fk` FOREIGN KEY (`jobId`) REFERENCES `doc_ingestion_job`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_annotation` ADD CONSTRAINT `document_annotation_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_annotation` ADD CONSTRAINT `document_annotation_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_doc_annotation_jobId` ON `document_annotation` (`jobId`);--> statement-breakpoint
CREATE INDEX `idx_doc_annotation_tenantId` ON `document_annotation` (`tenantId`);