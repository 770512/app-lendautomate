CREATE TABLE `ai_decision_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`triggeredBy` int,
	`riskScore` int NOT NULL,
	`riskRating` varchar(20) NOT NULL,
	`approvalProbability` int NOT NULL,
	`topFactors` json,
	`recommendations` json,
	`suggestedConditions` json,
	`modelVersion` varchar(50) DEFAULT '1.0',
	`inputSnapshot` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_decision_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deals` ADD `aiRiskScore` int;--> statement-breakpoint
ALTER TABLE `deals` ADD `aiRiskRating` varchar(20);--> statement-breakpoint
ALTER TABLE `deals` ADD `aiApprovalProbability` int;--> statement-breakpoint
ALTER TABLE `deals` ADD `aiScoredAt` timestamp;--> statement-breakpoint
ALTER TABLE `ai_decision_log` ADD CONSTRAINT `ai_decision_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_decision_log` ADD CONSTRAINT `ai_decision_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_decision_log` ADD CONSTRAINT `ai_decision_log_triggeredBy_users_id_fk` FOREIGN KEY (`triggeredBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_adl_dealId` ON `ai_decision_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_adl_tenantId` ON `ai_decision_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_adl_createdAt` ON `ai_decision_log` (`createdAt`);