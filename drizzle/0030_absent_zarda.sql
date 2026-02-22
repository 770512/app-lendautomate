CREATE TABLE `borrower_doc_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`dealId` int,
	`tenantId` int NOT NULL,
	`requestedBy` int NOT NULL,
	`documentName` varchar(300) NOT NULL,
	`description` text,
	`dueDate` timestamp,
	`status` enum('pending','uploaded','approved','rejected','waived') NOT NULL DEFAULT 'pending',
	`fileUrl` text,
	`fileKey` text,
	`fileName` varchar(300),
	`fileMimeType` varchar(100),
	`fileSize` int,
	`uploadedAt` timestamp,
	`reviewedAt` timestamp,
	`reviewNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `borrower_doc_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`senderType` enum('borrower','lender') NOT NULL,
	`senderUserId` int,
	`senderName` varchar(200) NOT NULL,
	`subject` varchar(300),
	`body` text NOT NULL,
	`isRead` boolean NOT NULL DEFAULT false,
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`type` enum('payment_due','payment_received','document_requested','document_approved','document_rejected','message_received','loan_status_change','maturity_reminder','general') NOT NULL,
	`title` varchar(300) NOT NULL,
	`body` text NOT NULL,
	`isRead` boolean NOT NULL DEFAULT false,
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_borrower_doc_requests_loanId` ON `borrower_doc_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_doc_requests_tenantId` ON `borrower_doc_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_messages_loanId` ON `borrower_messages` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_messages_tenantId` ON `borrower_messages` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_notifications_loanId` ON `borrower_notifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_notifications_tenantId` ON `borrower_notifications` (`tenantId`);