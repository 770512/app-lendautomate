CREATE TABLE `loan_fees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`feeType` enum('late_fee','nsf_fee','modification_fee','extension_fee','prepayment_penalty','other') NOT NULL,
	`description` varchar(255) NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`assessedDate` timestamp NOT NULL,
	`dueDate` timestamp,
	`status` enum('outstanding','paid','waived','partial') NOT NULL DEFAULT 'outstanding',
	`paidAmount` decimal(10,2) DEFAULT '0.00',
	`paidDate` timestamp,
	`waivedAmount` decimal(10,2) DEFAULT '0.00',
	`waivedDate` timestamp,
	`waivedBy` int,
	`waivedReason` text,
	`assessedBy` int,
	`transactionId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_fees_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loan_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`periodNumber` int NOT NULL,
	`dueDate` timestamp NOT NULL,
	`openingBalance` decimal(15,2) NOT NULL,
	`principalDue` decimal(15,2) NOT NULL,
	`interestDue` decimal(15,2) NOT NULL,
	`totalDue` decimal(15,2) NOT NULL,
	`closingBalance` decimal(15,2) NOT NULL,
	`status` enum('upcoming','due','paid','partial','late','missed') NOT NULL DEFAULT 'upcoming',
	`paidDate` timestamp,
	`paidAmount` decimal(15,2),
	`paidPrincipal` decimal(15,2),
	`paidInterest` decimal(15,2),
	`lateFeeAssessed` decimal(10,2),
	`lateFeeWaived` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_schedule_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`loanNumber` varchar(50) NOT NULL,
	`borrowerFirstName` varchar(100) NOT NULL,
	`borrowerLastName` varchar(100) NOT NULL,
	`borrowerEmail` varchar(320),
	`borrowerPhone` varchar(30),
	`productType` enum('bridge','construction','rehab','commercial') NOT NULL,
	`paymentType` enum('interest_only','amortizing','balloon') NOT NULL DEFAULT 'interest_only',
	`originalPrincipal` decimal(15,2) NOT NULL,
	`currentPrincipal` decimal(15,2) NOT NULL,
	`interestRate` decimal(6,4) NOT NULL,
	`termMonths` int NOT NULL,
	`amortizationMonths` int,
	`paymentFrequency` enum('monthly','quarterly','semi_annual','annual') NOT NULL DEFAULT 'monthly',
	`currency` enum('USD','CAD') NOT NULL DEFAULT 'USD',
	`jurisdiction` varchar(10),
	`fundedDate` timestamp NOT NULL,
	`firstPaymentDate` timestamp NOT NULL,
	`maturityDate` timestamp NOT NULL,
	`lastPaymentDate` timestamp,
	`paidOffDate` timestamp,
	`accruedInterest` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalInterestPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalPrincipalPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalFeesPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`reserveBalance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('active','delinquent','default','paid_off','foreclosure','charged_off') NOT NULL DEFAULT 'active',
	`daysDelinquent` int NOT NULL DEFAULT 0,
	`lastPaymentAmount` decimal(15,2),
	`nextPaymentDate` timestamp,
	`nextPaymentAmount` decimal(15,2),
	`prepaymentPenalty` boolean NOT NULL DEFAULT false,
	`prepaymentMonths` int,
	`assignedSV` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loans_id` PRIMARY KEY(`id`),
	CONSTRAINT `loans_dealId_unique` UNIQUE(`dealId`)
);
--> statement-breakpoint
CREATE TABLE `payment_ledger` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`transactionId` int,
	`entryType` enum('payment_received','interest_accrual','principal_reduction','fee_assessed','fee_paid','fee_waived','nsf_fee','late_fee','reversal','payoff','advance','adjustment') NOT NULL,
	`debit` decimal(15,2) NOT NULL DEFAULT '0.00',
	`credit` decimal(15,2) NOT NULL DEFAULT '0.00',
	`runningBalance` decimal(15,2) NOT NULL,
	`description` varchar(500) NOT NULL,
	`entryDate` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`transactionType` enum('payment','extra_principal','fee_payment','nsf_return','reversal','payoff','advance','adjustment') NOT NULL,
	`paymentMethod` enum('ach','check','wire','card','cash','internal') NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`paymentDate` timestamp NOT NULL,
	`effectiveDate` timestamp NOT NULL,
	`allocatedPrincipal` decimal(15,2) NOT NULL DEFAULT '0.00',
	`allocatedInterest` decimal(15,2) NOT NULL DEFAULT '0.00',
	`allocatedFees` decimal(15,2) NOT NULL DEFAULT '0.00',
	`allocatedEscrow` decimal(15,2) NOT NULL DEFAULT '0.00',
	`unallocated` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('pending','posted','reversed','returned','voided') NOT NULL DEFAULT 'pending',
	`referenceNumber` varchar(100),
	`checkNumber` varchar(50),
	`bankAccount` varchar(50),
	`reversedById` int,
	`reversalReason` text,
	`reversedAt` timestamp,
	`nsfFeeAssessed` decimal(10,2),
	`nsfReturnDate` timestamp,
	`notes` text,
	`postedBy` int,
	`scheduleId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payment_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_waivedBy_users_id_fk` FOREIGN KEY (`waivedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_assessedBy_users_id_fk` FOREIGN KEY (`assessedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_transactionId_payment_transactions_id_fk` FOREIGN KEY (`transactionId`) REFERENCES `payment_transactions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_schedule` ADD CONSTRAINT `loan_schedule_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_schedule` ADD CONSTRAINT `loan_schedule_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_assignedSV_users_id_fk` FOREIGN KEY (`assignedSV`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_ledger` ADD CONSTRAINT `payment_ledger_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_ledger` ADD CONSTRAINT `payment_ledger_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_ledger` ADD CONSTRAINT `payment_ledger_transactionId_payment_transactions_id_fk` FOREIGN KEY (`transactionId`) REFERENCES `payment_transactions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_postedBy_users_id_fk` FOREIGN KEY (`postedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_scheduleId_loan_schedule_id_fk` FOREIGN KEY (`scheduleId`) REFERENCES `loan_schedule`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_loan_fees_loanId` ON `loan_fees` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_loan_fees_status` ON `loan_fees` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_loanId` ON `loan_schedule` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_dueDate` ON `loan_schedule` (`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_status` ON `loan_schedule` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loans_tenantId` ON `loans` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_loans_dealId` ON `loans` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_loans_status` ON `loans` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loans_loanNumber` ON `loans` (`loanNumber`);--> statement-breakpoint
CREATE INDEX `idx_loans_nextPaymentDate` ON `loans` (`nextPaymentDate`);--> statement-breakpoint
CREATE INDEX `idx_ledger_loanId` ON `payment_ledger` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ledger_transactionId` ON `payment_ledger` (`transactionId`);--> statement-breakpoint
CREATE INDEX `idx_ledger_entryDate` ON `payment_ledger` (`entryDate`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_loanId` ON `payment_transactions` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_tenantId` ON `payment_transactions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_paymentDate` ON `payment_transactions` (`paymentDate`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_status` ON `payment_transactions` (`status`);