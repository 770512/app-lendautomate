CREATE TABLE `partial_paydown_distributions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`paydownId` int NOT NULL,
	`investorName` varchar(255) NOT NULL,
	`investorId` int,
	`syndicationParticipantId` int,
	`investorSubscriptionId` int,
	`participationPct` decimal(8,4) NOT NULL,
	`distributionAmount` decimal(15,2) NOT NULL,
	`principalReturn` decimal(15,2) NOT NULL,
	`interestReturn` decimal(15,2) NOT NULL DEFAULT '0.00',
	`newPositionBalance` decimal(15,2) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`paidAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `partial_paydown_distributions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `partial_paydowns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`paydownAmount` decimal(15,2) NOT NULL,
	`principalReduction` decimal(15,2) NOT NULL,
	`interestApplied` decimal(15,2) NOT NULL DEFAULT '0.00',
	`feesApplied` decimal(15,2) NOT NULL DEFAULT '0.00',
	`newPrincipalBalance` decimal(15,2) NOT NULL,
	`paydownDate` date NOT NULL,
	`source` varchar(50) NOT NULL DEFAULT 'manual',
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`distributionMethod` varchar(30) NOT NULL DEFAULT 'pro_rata',
	`distributedAt` timestamp,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `partial_paydowns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_paydownId_partial_paydowns_id_fk` FOREIGN KEY (`paydownId`) REFERENCES `partial_paydowns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_investorId_users_id_fk` FOREIGN KEY (`investorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_syndicationParticipantId_syndication_participants_id_fk` FOREIGN KEY (`syndicationParticipantId`) REFERENCES `syndication_participants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_investorSubscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`investorSubscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydowns` ADD CONSTRAINT `partial_paydowns_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydowns` ADD CONSTRAINT `partial_paydowns_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydowns` ADD CONSTRAINT `partial_paydowns_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ppd_paydownId` ON `partial_paydown_distributions` (`paydownId`);--> statement-breakpoint
CREATE INDEX `idx_ppd_tenantId` ON `partial_paydown_distributions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ppd_investorId` ON `partial_paydown_distributions` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_pp_tenantId` ON `partial_paydowns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pp_loanId` ON `partial_paydowns` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_pp_status` ON `partial_paydowns` (`status`);--> statement-breakpoint
CREATE INDEX `idx_pp_paydownDate` ON `partial_paydowns` (`paydownDate`);