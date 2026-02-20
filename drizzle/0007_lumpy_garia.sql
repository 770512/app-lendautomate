CREATE TABLE `borrower_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `borrower_sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `borrower_sessions` ADD CONSTRAINT `borrower_sessions_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `borrower_sessions` ADD CONSTRAINT `borrower_sessions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_borrower_sessions_token` ON `borrower_sessions` (`token`);--> statement-breakpoint
CREATE INDEX `idx_borrower_sessions_loanId` ON `borrower_sessions` (`loanId`);