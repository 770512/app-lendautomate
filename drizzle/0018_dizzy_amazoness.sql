CREATE TABLE `product_fee_defaults` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`feeName` varchar(200) NOT NULL,
	`feeType` enum('percent','flat') NOT NULL DEFAULT 'percent',
	`feeValue` decimal(10,4) NOT NULL,
	`feeCategory` enum('origination','processing','doc_prep','underwriting','appraisal','title','other') NOT NULL DEFAULT 'other',
	`isRequired` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `product_fee_defaults_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `product_fee_defaults` ADD CONSTRAINT `product_fee_defaults_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_product_fee_defaults_tenant_code` ON `product_fee_defaults` (`tenantId`,`productCode`);