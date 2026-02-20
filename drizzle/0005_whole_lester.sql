CREATE TABLE `capital_call_responses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`capitalCallId` int NOT NULL,
	`investorId` int NOT NULL,
	`subscriptionId` int NOT NULL,
	`amountDue` decimal(15,2) NOT NULL,
	`amountPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`paidDate` timestamp,
	`status` enum('pending','paid','partial','overdue','waived') NOT NULL DEFAULT 'pending',
	`paymentReference` varchar(100),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `capital_call_responses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `capital_calls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`callNumber` int NOT NULL,
	`totalAmount` decimal(15,2) NOT NULL,
	`dueDate` timestamp NOT NULL,
	`status` enum('draft','issued','partially_funded','fully_funded','cancelled') NOT NULL DEFAULT 'draft',
	`notes` text,
	`issuedAt` timestamp,
	`issuedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `capital_calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `distribution_allocations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`distributionId` int NOT NULL,
	`investorId` int NOT NULL,
	`subscriptionId` int NOT NULL,
	`ownershipPct` decimal(8,6) NOT NULL,
	`grossAmount` decimal(15,2) NOT NULL,
	`taxWithheld` decimal(15,2) NOT NULL DEFAULT '0.00',
	`netAmount` decimal(15,2) NOT NULL,
	`dripUnits` decimal(15,6) NOT NULL DEFAULT '0.000000',
	`dripAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`cashAmount` decimal(15,2) NOT NULL,
	`paymentMethod` enum('ach','wire','check','drip') NOT NULL DEFAULT 'ach',
	`status` enum('pending','processing','paid','failed','cancelled') NOT NULL DEFAULT 'pending',
	`paidDate` timestamp,
	`paymentReference` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `distribution_allocations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `distributions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`distributionType` enum('interest','principal_return','capital_gain','return_of_capital','special') NOT NULL DEFAULT 'interest',
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`totalAmount` decimal(15,2) NOT NULL,
	`totalDripAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalCashAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('draft','calculated','approved','processing','paid','cancelled') NOT NULL DEFAULT 'draft',
	`declaredDate` timestamp NOT NULL,
	`paymentDate` timestamp,
	`approvedBy` int,
	`approvedAt` timestamp,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `distributions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fund_loans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`loanId` int NOT NULL,
	`allocationPct` decimal(5,4) NOT NULL,
	`allocatedAmount` decimal(15,2) NOT NULL,
	`status` enum('active','paid_off','removed') NOT NULL DEFAULT 'active',
	`addedAt` timestamp NOT NULL DEFAULT (now()),
	`removedAt` timestamp,
	`addedBy` int,
	CONSTRAINT `fund_loans_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_fund_loans_unique` UNIQUE(`fundId`,`loanId`)
);
--> statement-breakpoint
CREATE TABLE `fund_nav_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`navPerUnit` decimal(15,6) NOT NULL,
	`totalNav` decimal(15,2) NOT NULL,
	`totalUnits` decimal(15,6) NOT NULL,
	`totalLoans` int NOT NULL DEFAULT 0,
	`totalLoanBalance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`accruedInterest` decimal(15,2) NOT NULL DEFAULT '0.00',
	`outstandingFees` decimal(15,2) NOT NULL DEFAULT '0.00',
	`calculatedAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	`calculatedBy` int,
	CONSTRAINT `fund_nav_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `funds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`fundType` enum('mortgage_fund','syndication','reit','private_credit') NOT NULL DEFAULT 'mortgage_fund',
	`status` enum('active','closed','winding_down','pending') NOT NULL DEFAULT 'pending',
	`currency` enum('USD','CAD') NOT NULL DEFAULT 'USD',
	`jurisdiction` enum('US','CA') NOT NULL DEFAULT 'US',
	`targetSize` decimal(15,2) NOT NULL,
	`committedCapital` decimal(15,2) NOT NULL DEFAULT '0.00',
	`calledCapital` decimal(15,2) NOT NULL DEFAULT '0.00',
	`navPerUnit` decimal(15,6) NOT NULL DEFAULT '1.000000',
	`totalUnits` decimal(15,6) NOT NULL DEFAULT '0.000000',
	`totalNav` decimal(15,2) NOT NULL DEFAULT '0.00',
	`managementFeeRate` decimal(5,4) DEFAULT '0.0200',
	`performanceFeeRate` decimal(5,4) DEFAULT '0.2000',
	`hurdleRate` decimal(5,4) DEFAULT '0.0800',
	`inceptionDate` timestamp NOT NULL,
	`closingDate` timestamp,
	`managedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `funds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`fundId` int NOT NULL,
	`committedAmount` decimal(15,2) NOT NULL,
	`fundedAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`unitsOwned` decimal(15,6) NOT NULL DEFAULT '0.000000',
	`ownershipPct` decimal(8,6) NOT NULL DEFAULT '0.000000',
	`status` enum('pending','active','redeemed','cancelled') NOT NULL DEFAULT 'pending',
	`subscriptionDate` timestamp NOT NULL,
	`fundedDate` timestamp,
	`redemptionDate` timestamp,
	`dripEnabled` boolean NOT NULL DEFAULT false,
	`preferredReturnRate` decimal(5,4),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`name` varchar(255) NOT NULL,
	`email` varchar(320) NOT NULL,
	`phone` varchar(30),
	`investorType` enum('individual','joint','corporate','trust','ira','pension') NOT NULL DEFAULT 'individual',
	`accreditedStatus` enum('accredited','non_accredited','pending_review','expired') NOT NULL DEFAULT 'pending_review',
	`kycStatus` enum('pending','approved','rejected','expired') NOT NULL DEFAULT 'pending',
	`kycApprovedAt` timestamp,
	`kycExpiresAt` timestamp,
	`taxId` varchar(20),
	`taxCountry` enum('US','CA','other') NOT NULL DEFAULT 'US',
	`withholdingRate` decimal(5,4) DEFAULT '0.0000',
	`bankName` varchar(255),
	`bankAccountNumber` varchar(50),
	`bankRoutingNumber` varchar(20),
	`address` text,
	`notes` text,
	`status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `capital_call_responses` ADD CONSTRAINT `capital_call_responses_capitalCallId_capital_calls_id_fk` FOREIGN KEY (`capitalCallId`) REFERENCES `capital_calls`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_responses` ADD CONSTRAINT `capital_call_responses_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_responses` ADD CONSTRAINT `capital_call_responses_subscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`subscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD CONSTRAINT `capital_calls_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD CONSTRAINT `capital_calls_issuedBy_users_id_fk` FOREIGN KEY (`issuedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distribution_allocations` ADD CONSTRAINT `distribution_allocations_distributionId_distributions_id_fk` FOREIGN KEY (`distributionId`) REFERENCES `distributions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distribution_allocations` ADD CONSTRAINT `distribution_allocations_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distribution_allocations` ADD CONSTRAINT `distribution_allocations_subscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`subscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distributions` ADD CONSTRAINT `distributions_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distributions` ADD CONSTRAINT `distributions_approvedBy_users_id_fk` FOREIGN KEY (`approvedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distributions` ADD CONSTRAINT `distributions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_loans` ADD CONSTRAINT `fund_loans_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_loans` ADD CONSTRAINT `fund_loans_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_loans` ADD CONSTRAINT `fund_loans_addedBy_users_id_fk` FOREIGN KEY (`addedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_nav_history` ADD CONSTRAINT `fund_nav_history_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_nav_history` ADD CONSTRAINT `fund_nav_history_calculatedBy_users_id_fk` FOREIGN KEY (`calculatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `funds` ADD CONSTRAINT `funds_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `funds` ADD CONSTRAINT `funds_managedBy_users_id_fk` FOREIGN KEY (`managedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_subscriptions` ADD CONSTRAINT `investor_subscriptions_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_subscriptions` ADD CONSTRAINT `investor_subscriptions_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investors` ADD CONSTRAINT `investors_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investors` ADD CONSTRAINT `investors_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investors` ADD CONSTRAINT `investors_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_cc_responses_capitalCallId` ON `capital_call_responses` (`capitalCallId`);--> statement-breakpoint
CREATE INDEX `idx_cc_responses_investorId` ON `capital_call_responses` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_capital_calls_fundId` ON `capital_calls` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_capital_calls_status` ON `capital_calls` (`status`);--> statement-breakpoint
CREATE INDEX `idx_dist_alloc_distributionId` ON `distribution_allocations` (`distributionId`);--> statement-breakpoint
CREATE INDEX `idx_dist_alloc_investorId` ON `distribution_allocations` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_distributions_fundId` ON `distributions` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_distributions_status` ON `distributions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_fund_loans_fundId` ON `fund_loans` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_fund_loans_loanId` ON `fund_loans` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_nav_history_fundId` ON `fund_nav_history` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_nav_history_calculatedAt` ON `fund_nav_history` (`calculatedAt`);--> statement-breakpoint
CREATE INDEX `idx_funds_tenantId` ON `funds` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_funds_status` ON `funds` (`status`);--> statement-breakpoint
CREATE INDEX `idx_subscriptions_investorId` ON `investor_subscriptions` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_subscriptions_fundId` ON `investor_subscriptions` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_investors_tenantId` ON `investors` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_investors_email` ON `investors` (`email`);--> statement-breakpoint
CREATE INDEX `idx_investors_kycStatus` ON `investors` (`kycStatus`);