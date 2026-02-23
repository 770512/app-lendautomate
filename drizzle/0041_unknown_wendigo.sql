CREATE TABLE `broker_commissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`brokerId` int NOT NULL,
	`brokerageId` int,
	`commissionType` enum('FLAT','PERCENT','POINTS') NOT NULL,
	`commissionRateValue` decimal(10,4) NOT NULL,
	`commissionAmount` decimal(15,2) NOT NULL,
	`fundedPrincipalSnapshot` decimal(15,2),
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`status` enum('PENDING','PAID','REVERSED') NOT NULL DEFAULT 'PENDING',
	`paidAt` timestamp,
	`paidByUserId` int,
	`reversedAt` timestamp,
	`reversedByUserId` int,
	`reversalReason` text,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `broker_commissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_bc_tenantId_dealId` UNIQUE(`tenantId`,`dealId`)
);
--> statement-breakpoint
CREATE TABLE `brokerages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`parentBrokerageId` int,
	`country` varchar(10) DEFAULT 'US',
	`stateProvince` varchar(50),
	`city` varchar(100),
	`address` text,
	`phone` varchar(30),
	`email` varchar(320),
	`website` varchar(500),
	`bdmUserId` int,
	`defaultFeeType` enum('FLAT','PERCENT','POINTS') DEFAULT 'PERCENT',
	`defaultFeeValue` decimal(10,4),
	`notes` text,
	`status` enum('active','inactive') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `brokerages_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_brokerages_tenantId_name` UNIQUE(`tenantId`,`name`)
);
--> statement-breakpoint
CREATE TABLE `brokers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`brokerageId` int,
	`firstName` varchar(100) NOT NULL,
	`lastName` varchar(100) NOT NULL,
	`email` varchar(320) NOT NULL,
	`phone` varchar(30),
	`country` varchar(10) DEFAULT 'US',
	`stateProvince` varchar(50),
	`nmlsId` varchar(50),
	`licenseNumber` varchar(100),
	`licenseExpiryDate` date,
	`licenseDocumentUrl` varchar(1000),
	`defaultFeeType` enum('FLAT','PERCENT','POINTS'),
	`defaultFeeValue` decimal(10,4),
	`notes` text,
	`status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `brokers_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_brokers_tenantId_email` UNIQUE(`tenantId`,`email`)
);
--> statement-breakpoint
CREATE TABLE `deal_broker_assignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`brokerId` int NOT NULL,
	`brokerageId` int,
	`feeType` enum('FLAT','PERCENT','POINTS') NOT NULL DEFAULT 'PERCENT',
	`feeValue` decimal(10,4) NOT NULL,
	`feeCurrency` varchar(3) DEFAULT 'USD',
	`overrideFlag` boolean NOT NULL DEFAULT false,
	`notes` text,
	`createdByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_broker_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_dba_tenantId_dealId` UNIQUE(`tenantId`,`dealId`)
);
--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_brokerageId_brokerages_id_fk` FOREIGN KEY (`brokerageId`) REFERENCES `brokerages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_paidByUserId_users_id_fk` FOREIGN KEY (`paidByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_reversedByUserId_users_id_fk` FOREIGN KEY (`reversedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokerages` ADD CONSTRAINT `brokerages_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokerages` ADD CONSTRAINT `brokerages_bdmUserId_users_id_fk` FOREIGN KEY (`bdmUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokers` ADD CONSTRAINT `brokers_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokers` ADD CONSTRAINT `brokers_brokerageId_brokerages_id_fk` FOREIGN KEY (`brokerageId`) REFERENCES `brokerages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_brokerageId_brokerages_id_fk` FOREIGN KEY (`brokerageId`) REFERENCES `brokerages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_bc_tenantId` ON `broker_commissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bc_brokerId` ON `broker_commissions` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bc_brokerageId` ON `broker_commissions` (`brokerageId`);--> statement-breakpoint
CREATE INDEX `idx_bc_status` ON `broker_commissions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_brokerages_tenantId` ON `brokerages` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_brokerages_status` ON `brokerages` (`status`);--> statement-breakpoint
CREATE INDEX `idx_brokerages_parentBrokerageId` ON `brokerages` (`parentBrokerageId`);--> statement-breakpoint
CREATE INDEX `idx_brokers_tenantId` ON `brokers` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_brokers_brokerageId` ON `brokers` (`brokerageId`);--> statement-breakpoint
CREATE INDEX `idx_brokers_status` ON `brokers` (`status`);--> statement-breakpoint
CREATE INDEX `idx_dba_tenantId` ON `deal_broker_assignments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dba_brokerId` ON `deal_broker_assignments` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_dba_brokerageId` ON `deal_broker_assignments` (`brokerageId`);