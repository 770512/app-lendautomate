CREATE TABLE `payoff_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`requestedBy` int,
	`status` enum('pending','quoted','accepted','cancelled','completed') NOT NULL DEFAULT 'pending',
	`requestedPayoffDate` timestamp NOT NULL,
	`payoffAmount` decimal(15,2),
	`principalBalance` decimal(15,2),
	`accruedInterest` decimal(15,2),
	`outstandingFees` decimal(15,2),
	`perDiem` decimal(10,4),
	`notes` text,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payoff_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `payoff_requests` ADD CONSTRAINT `payoff_requests_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payoff_requests` ADD CONSTRAINT `payoff_requests_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payoff_requests` ADD CONSTRAINT `payoff_requests_requestedBy_users_id_fk` FOREIGN KEY (`requestedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_payoff_requests_tenantId` ON `payoff_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_payoff_requests_loanId` ON `payoff_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_payoff_requests_status` ON `payoff_requests` (`status`);