CREATE TABLE `delinquency_notices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`loanNumber` varchar(50) NOT NULL,
	`borrowerName` varchar(200) NOT NULL,
	`borrowerEmail` varchar(255),
	`outstanding` decimal(15,2) NOT NULL,
	`daysPastDue` int NOT NULL,
	`sentBy` varchar(255) NOT NULL,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	CONSTRAINT `delinquency_notices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_dn_loanId` ON `delinquency_notices` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_dn_tenantId` ON `delinquency_notices` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dn_sentAt` ON `delinquency_notices` (`sentAt`);