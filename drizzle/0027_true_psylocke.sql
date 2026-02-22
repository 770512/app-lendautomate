CREATE TABLE `kyc_verifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`subjectType` enum('borrower','co_borrower','guarantor','entity') NOT NULL DEFAULT 'borrower',
	`subjectName` varchar(200) NOT NULL,
	`subjectEmail` varchar(200),
	`subjectPhone` varchar(30),
	`subjectDob` varchar(20),
	`subjectSsnLast4` varchar(4),
	`subjectAddress` text,
	`provider` enum('persona','manual','jumio','onfido') NOT NULL DEFAULT 'persona',
	`providerInquiryId` varchar(200),
	`providerSessionToken` text,
	`providerReportUrl` text,
	`status` enum('pending','in_progress','approved','declined','needs_review','expired') NOT NULL DEFAULT 'pending',
	`riskLevel` enum('low','medium','high','unknown') DEFAULT 'unknown',
	`watchlistHit` boolean NOT NULL DEFAULT false,
	`idVerified` boolean NOT NULL DEFAULT false,
	`selfieVerified` boolean NOT NULL DEFAULT false,
	`addressVerified` boolean NOT NULL DEFAULT false,
	`checksDetail` text,
	`declineReasons` text,
	`initiatedBy` int NOT NULL,
	`reviewedBy` int,
	`reviewNotes` text,
	`expiresAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `kyc_verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_kyc_tenantId` ON `kyc_verifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_dealId` ON `kyc_verifications` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_loanId` ON `kyc_verifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_status` ON `kyc_verifications` (`status`);