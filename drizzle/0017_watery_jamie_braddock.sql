CREATE TABLE `product_condition_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`conditionType` enum('ptd','ptc','ptp') NOT NULL DEFAULT 'ptd',
	`category` varchar(100),
	`title` varchar(200) NOT NULL,
	`description` text,
	`priority` enum('low','medium','high') DEFAULT 'medium',
	`sortOrder` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `product_condition_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_document_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`name` varchar(200) NOT NULL,
	`documentType` varchar(100) NOT NULL,
	`category` varchar(100),
	`isRequired` boolean NOT NULL DEFAULT true,
	`notes` text,
	`sortOrder` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `product_document_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_eligibility_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`maxLtv` decimal(5,2),
	`minCreditScore` int,
	`minLoanAmount` decimal(15,2),
	`maxLoanAmount` decimal(15,2),
	`minDscr` decimal(5,3),
	`minTermMonths` int,
	`maxTermMonths` int,
	`approvedStates` json,
	`approvedPropertyTypes` json,
	`requireAppraisal` boolean,
	`requireTitleInsurance` boolean,
	`requireHazardInsurance` boolean,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `product_eligibility_rules_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_product_elig_rules_unique` UNIQUE(`tenantId`,`productCode`)
);
--> statement-breakpoint
ALTER TABLE `product_condition_templates` ADD CONSTRAINT `product_condition_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_document_templates` ADD CONSTRAINT `product_document_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_eligibility_rules` ADD CONSTRAINT `product_eligibility_rules_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_product_cond_templates_tenant_code` ON `product_condition_templates` (`tenantId`,`productCode`);--> statement-breakpoint
CREATE INDEX `idx_product_doc_templates_tenant_code` ON `product_document_templates` (`tenantId`,`productCode`);--> statement-breakpoint
CREATE INDEX `idx_product_elig_rules_tenant_code` ON `product_eligibility_rules` (`tenantId`,`productCode`);