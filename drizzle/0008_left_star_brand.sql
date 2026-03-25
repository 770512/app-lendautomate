CREATE TABLE `note_sale_loans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`note_sale_id` int NOT NULL,
	`loan_id` int NOT NULL,
	`tenant_id` int NOT NULL,
	`current_upb` decimal(15,2),
	`allocated_price` decimal(15,2),
	`added_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `note_sale_loans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `note_sales` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` int NOT NULL,
	`reference_number` varchar(64) NOT NULL,
	`status` varchar(32) NOT NULL DEFAULT 'draft',
	`buyer_name` varchar(255),
	`buyer_email` varchar(255),
	`buyer_phone` varchar(64),
	`asking_price` decimal(15,2),
	`agreed_price` decimal(15,2),
	`closing_date` date,
	`loi_signed_at` timestamp,
	`purchase_agreement_signed_at` timestamp,
	`closed_at` timestamp,
	`notes` text,
	`created_by_user_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `note_sales_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_nsl_noteSaleId` ON `note_sale_loans` (`note_sale_id`);--> statement-breakpoint
CREATE INDEX `idx_nsl_loanId` ON `note_sale_loans` (`loan_id`);--> statement-breakpoint
CREATE INDEX `idx_ns_tenantId` ON `note_sales` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `idx_ns_status` ON `note_sales` (`status`);--> statement-breakpoint
CREATE INDEX `idx_ns_referenceNumber` ON `note_sales` (`reference_number`);