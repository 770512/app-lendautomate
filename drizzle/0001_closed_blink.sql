CREATE TABLE `investor_replacement_audit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`replacementId` int NOT NULL,
	`fromStatus` varchar(50),
	`toStatus` varchar(50) NOT NULL,
	`performedBy` int,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_replacement_audit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_replacements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`sourceType` enum('syndication_participant','fund_subscription') NOT NULL,
	`syndicationParticipantId` int,
	`investorSubscriptionId` int,
	`exitingInvestorId` int,
	`exitingInvestorName` varchar(300) NOT NULL,
	`incomingInvestorId` int,
	`incomingInvestorName` varchar(300) NOT NULL,
	`transferAmount` decimal(15,2) NOT NULL,
	`transferPct` decimal(8,4),
	`effectiveDate` date NOT NULL,
	`status` enum('pending_approval','approved','docs_sent','docs_signed','completed','rejected','cancelled') NOT NULL DEFAULT 'pending_approval',
	`approvedBy` int,
	`approvedAt` timestamp,
	`rejectionReason` text,
	`assignmentAgreementUrl` varchar(1000),
	`assignmentAgreementSignedAt` timestamp,
	`notes` text,
	`requestedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_replacements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `investor_replacement_audit` ADD CONSTRAINT `investor_replacement_audit_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacement_audit` ADD CONSTRAINT `investor_replacement_audit_replacementId_investor_replacements_id_fk` FOREIGN KEY (`replacementId`) REFERENCES `investor_replacements`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacement_audit` ADD CONSTRAINT `investor_replacement_audit_performedBy_users_id_fk` FOREIGN KEY (`performedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_syndicationParticipantId_syndication_participants_id_fk` FOREIGN KEY (`syndicationParticipantId`) REFERENCES `syndication_participants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_investorSubscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`investorSubscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_exitingInvestorId_investors_id_fk` FOREIGN KEY (`exitingInvestorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_incomingInvestorId_investors_id_fk` FOREIGN KEY (`incomingInvestorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_approvedBy_users_id_fk` FOREIGN KEY (`approvedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_replacements` ADD CONSTRAINT `investor_replacements_requestedBy_users_id_fk` FOREIGN KEY (`requestedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_inv_repl_audit_replacementId` ON `investor_replacement_audit` (`replacementId`);--> statement-breakpoint
CREATE INDEX `idx_inv_repl_audit_tenantId` ON `investor_replacement_audit` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_tenantId` ON `investor_replacements` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_status` ON `investor_replacements` (`status`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_syndicationParticipantId` ON `investor_replacements` (`syndicationParticipantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_investorSubscriptionId` ON `investor_replacements` (`investorSubscriptionId`);