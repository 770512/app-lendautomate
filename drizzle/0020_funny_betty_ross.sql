CREATE TABLE `kyc_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`verificationId` int NOT NULL,
	`documentType` enum('id_front','id_back','passport','drivers_license','selfie','liveness_video','proof_of_address','other') NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileName` varchar(300),
	`mimeType` varchar(100),
	`fileSizeBytes` int,
	`status` enum('pending','processing','passed','failed','review') NOT NULL DEFAULT 'pending',
	`confidenceScore` int,
	`extractedData` text,
	`failureReason` text,
	`livenessScore` int,
	`livenessCheckId` varchar(200),
	`uploadedBy` int NOT NULL,
	`reviewedBy` int,
	`reviewNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `kyc_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_tenantId` ON `kyc_documents` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_verificationId` ON `kyc_documents` (`verificationId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_type` ON `kyc_documents` (`documentType`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_status` ON `kyc_documents` (`status`);