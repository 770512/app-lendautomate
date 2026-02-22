CREATE TABLE `tax_forms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`taxYear` int NOT NULL,
	`formType` varchar(20) NOT NULL,
	`borrowerName` varchar(200) NOT NULL,
	`borrowerTin` varchar(20),
	`borrowerAddress` varchar(500),
	`lenderName` varchar(200) NOT NULL,
	`lenderTin` varchar(20),
	`lenderAddress` varchar(500),
	`mortgageInterestReceived` varchar(20),
	`outstandingPrincipal` varchar(20),
	`originationDate` varchar(20),
	`refundOfOverpaidInterest` varchar(20),
	`mortgageInsurancePremiums` varchar(20),
	`pointsPaid` varchar(20),
	`propertyAddress` varchar(500),
	`interestIncome` varchar(20),
	`earlyWithdrawalPenalty` varchar(20),
	`usSavingsBondInterest` varchar(20),
	`federalIncomeTaxWithheld` varchar(20),
	`status` varchar(20) NOT NULL DEFAULT 'draft',
	`filedAt` timestamp,
	`filedBy` int,
	`totalInterestPaid` varchar(20),
	`totalPrincipalPaid` varchar(20),
	`paymentCount` int,
	`generatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tax_forms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_filedBy_users_id_fk` FOREIGN KEY (`filedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_generatedBy_users_id_fk` FOREIGN KEY (`generatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_tax_forms_tenantId` ON `tax_forms` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_loanId` ON `tax_forms` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_taxYear` ON `tax_forms` (`taxYear`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_formType` ON `tax_forms` (`formType`);