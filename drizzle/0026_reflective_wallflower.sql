CREATE TABLE `ach_mandates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`borrowerName` varchar(200) NOT NULL,
	`borrowerEmail` varchar(200),
	`stripeCustomerId` varchar(100),
	`stripePaymentMethodId` varchar(100),
	`bankName` varchar(100),
	`accountLast4` varchar(4),
	`routingNumber` varchar(9),
	`accountType` enum('checking','savings') DEFAULT 'checking',
	`status` enum('pending_verification','verified','active','suspended','cancelled') NOT NULL DEFAULT 'pending_verification',
	`mandateReference` varchar(100),
	`consentGivenAt` timestamp,
	`consentIpAddress` varchar(45),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ach_mandates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ach_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`mandateId` int NOT NULL,
	`loanId` int NOT NULL,
	`stripePaymentIntentId` varchar(100),
	`amount` decimal(12,2) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`paymentType` enum('scheduled','manual','retry') NOT NULL DEFAULT 'scheduled',
	`status` enum('pending','processing','succeeded','failed','cancelled','refunded') NOT NULL DEFAULT 'pending',
	`scheduledDate` date,
	`processedAt` timestamp,
	`failureReason` text,
	`retryCount` int NOT NULL DEFAULT 0,
	`principalAmount` decimal(12,2) DEFAULT '0',
	`interestAmount` decimal(12,2) DEFAULT '0',
	`feesAmount` decimal(12,2) DEFAULT '0',
	`description` varchar(300),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ach_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `ach_mandates` ADD CONSTRAINT `ach_mandates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_mandates` ADD CONSTRAINT `ach_mandates_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_payments` ADD CONSTRAINT `ach_payments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_payments` ADD CONSTRAINT `ach_payments_mandateId_ach_mandates_id_fk` FOREIGN KEY (`mandateId`) REFERENCES `ach_mandates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_payments` ADD CONSTRAINT `ach_payments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ach_mandates_tenantId` ON `ach_mandates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ach_mandates_loanId` ON `ach_mandates` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_tenantId` ON `ach_payments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_mandateId` ON `ach_payments` (`mandateId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_loanId` ON `ach_payments` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_scheduledDate` ON `ach_payments` (`scheduledDate`);