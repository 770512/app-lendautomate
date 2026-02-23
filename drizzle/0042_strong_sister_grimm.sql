CREATE TABLE `broker_deal_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`brokerId` int NOT NULL,
	`dealId` int,
	`status` enum('draft','submitted','under_review','approved','declined','converted') NOT NULL DEFAULT 'draft',
	`borrowerFirstName` varchar(100) NOT NULL,
	`borrowerLastName` varchar(100) NOT NULL,
	`borrowerEmail` varchar(320),
	`borrowerPhone` varchar(30),
	`propertyAddress` varchar(500),
	`propertyCity` varchar(100),
	`propertyState` varchar(50),
	`propertyZip` varchar(20),
	`propertyType` varchar(100),
	`loanAmount` decimal(15,2),
	`loanPurpose` varchar(100),
	`productType` varchar(100),
	`ltv` decimal(5,2),
	`creditScore` int,
	`brokerNotes` text,
	`lenderNotes` text,
	`reviewedByUserId` int,
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `broker_deal_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `broker_portal_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brokerId` int NOT NULL,
	`tenantId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `broker_portal_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_bps_token` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_reviewedByUserId_users_id_fk` FOREIGN KEY (`reviewedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_sessions` ADD CONSTRAINT `broker_portal_sessions_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_sessions` ADD CONSTRAINT `broker_portal_sessions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_bds_tenantId` ON `broker_deal_submissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bds_brokerId` ON `broker_deal_submissions` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bds_status` ON `broker_deal_submissions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bps_brokerId` ON `broker_portal_sessions` (`brokerId`);