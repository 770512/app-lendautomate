CREATE TABLE `borrower_submitted_docs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`documentType` varchar(100) NOT NULL,
	`documentName` varchar(300) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`fileName` varchar(300) NOT NULL,
	`fileMimeType` varchar(100) NOT NULL,
	`fileSize` int NOT NULL,
	`status` enum('submitted','under_review','accepted','rejected') NOT NULL DEFAULT 'submitted',
	`reviewNote` text,
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `borrower_submitted_docs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_borrower_submitted_docs_loanId` ON `borrower_submitted_docs` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_submitted_docs_tenantId` ON `borrower_submitted_docs` (`tenantId`);