CREATE TABLE `loan_tranches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`trancheLabel` varchar(10) NOT NULL,
	`priority` int NOT NULL DEFAULT 1,
	`principalAmount` decimal(15,2) NOT NULL,
	`interestRate` decimal(7,4) NOT NULL,
	`paymentType` varchar(20) NOT NULL DEFAULT 'interest_only',
	`ltvCap` decimal(7,4),
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_tranches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tranche_investors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`trancheId` int NOT NULL,
	`investorId` int,
	`investorName` varchar(255) NOT NULL,
	`investorEmail` varchar(320),
	`allocationAmount` decimal(15,2) NOT NULL,
	`allocationPct` decimal(7,4) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tranche_investors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tranche_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`trancheId` int NOT NULL,
	`paymentDate` date NOT NULL,
	`totalPaymentAmount` decimal(15,2) NOT NULL,
	`trancheAmount` decimal(15,2) NOT NULL,
	`interestPortion` decimal(15,2) NOT NULL DEFAULT '0.00',
	`principalPortion` decimal(15,2) NOT NULL DEFAULT '0.00',
	`paymentType` varchar(30) DEFAULT 'regular',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tranche_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `loan_tranches` ADD CONSTRAINT `loan_tranches_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_tranches` ADD CONSTRAINT `loan_tranches_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_tranches` ADD CONSTRAINT `loan_tranches_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD CONSTRAINT `tranche_investors_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD CONSTRAINT `tranche_investors_trancheId_loan_tranches_id_fk` FOREIGN KEY (`trancheId`) REFERENCES `loan_tranches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD CONSTRAINT `tranche_investors_investorId_users_id_fk` FOREIGN KEY (`investorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_payments` ADD CONSTRAINT `tranche_payments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_payments` ADD CONSTRAINT `tranche_payments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_payments` ADD CONSTRAINT `tranche_payments_trancheId_loan_tranches_id_fk` FOREIGN KEY (`trancheId`) REFERENCES `loan_tranches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_lt_tenantId` ON `loan_tranches` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lt_loanId` ON `loan_tranches` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_lt_priority` ON `loan_tranches` (`priority`);--> statement-breakpoint
CREATE INDEX `idx_ti_trancheId` ON `tranche_investors` (`trancheId`);--> statement-breakpoint
CREATE INDEX `idx_ti_tenantId` ON `tranche_investors` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ti_investorId` ON `tranche_investors` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_tp_loanId` ON `tranche_payments` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_tp_trancheId` ON `tranche_payments` (`trancheId`);--> statement-breakpoint
CREATE INDEX `idx_tp_tenantId` ON `tranche_payments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tp_paymentDate` ON `tranche_payments` (`paymentDate`);