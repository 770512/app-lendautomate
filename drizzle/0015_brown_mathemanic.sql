CREATE TABLE `loan_products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(100) NOT NULL,
	`code` varchar(40) NOT NULL,
	`category` enum('bridge','construction','rehab','commercial','residential','mezzanine','other') NOT NULL DEFAULT 'other',
	`description` text,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`defaultRate` decimal(5,3),
	`minRate` decimal(5,3),
	`maxRate` decimal(5,3),
	`defaultTermMonths` int,
	`minTermMonths` int,
	`maxTermMonths` int,
	`defaultAmortizationMonths` int,
	`paymentType` enum('interest_only','amortizing','balloon') DEFAULT 'interest_only',
	`maxLtv` decimal(5,2),
	`minLoanAmount` decimal(15,2),
	`maxLoanAmount` decimal(15,2),
	`originationFeeDefault` decimal(5,3),
	`processingFeeDefault` decimal(10,2),
	`customFields` json,
	`notes` text,
	`sortOrder` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_products_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_loan_products_tenant_code` UNIQUE(`tenantId`,`code`)
);
--> statement-breakpoint
ALTER TABLE `loan_products` ADD CONSTRAINT `loan_products_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_loan_products_tenantId` ON `loan_products` (`tenantId`);