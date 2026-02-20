ALTER TABLE `funds` MODIFY COLUMN `fundType` enum('mortgage_fund','syndication','reit','private_credit','mortgage_investment_corporation') NOT NULL DEFAULT 'mortgage_fund';--> statement-breakpoint
ALTER TABLE `capital_calls` ADD `tenantId` int;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD `callDate` timestamp;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD `amountCalled` decimal(15,2);--> statement-breakpoint
ALTER TABLE `capital_calls` ADD `amountPaid` decimal(15,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD `description` varchar(500);--> statement-breakpoint
ALTER TABLE `capital_calls` ADD CONSTRAINT `capital_calls_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;