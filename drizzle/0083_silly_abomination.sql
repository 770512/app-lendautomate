CREATE TABLE `model_comparisons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`comparisonName` varchar(255) NOT NULL,
	`modelIds` json NOT NULL,
	`comparisonType` enum('metrics','head_to_head','historical','custom') NOT NULL DEFAULT 'metrics',
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`sampleSize` int DEFAULT 0,
	`winnerModelId` int,
	`results` json,
	`recommendations` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `model_comparisons_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `model_configurations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`modelType` enum('credit_scoring','document_analysis','risk_assessment','fraud_detection') NOT NULL,
	`version` varchar(50) NOT NULL,
	`description` text,
	`status` enum('active','inactive','archived','testing') NOT NULL DEFAULT 'testing',
	`isProduction` boolean NOT NULL DEFAULT false,
	`llmModel` varchar(100) NOT NULL DEFAULT 'claude-3-5-sonnet',
	`parameters` json,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `model_configurations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `model_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`modelId` int NOT NULL,
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`totalScores` int NOT NULL DEFAULT 0,
	`accuracy` decimal(5,2),
	`precision` decimal(5,2),
	`recall` decimal(5,2),
	`f1Score` decimal(5,2),
	`avgExecutionTimeMs` decimal(10,2),
	`minExecutionTimeMs` int,
	`maxExecutionTimeMs` int,
	`approvalRate` decimal(5,2),
	`declineRate` decimal(5,2),
	`avgConfidence` decimal(5,2),
	`truePositives` int DEFAULT 0,
	`trueNegatives` int DEFAULT 0,
	`falsePositives` int DEFAULT 0,
	`falseNegatives` int DEFAULT 0,
	`confusionMatrix` json,
	`notes` text,
	`calculatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `model_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `model_scores` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`modelId` int NOT NULL,
	`borrowerId` int,
	`dealId` int,
	`score` decimal(5,2) NOT NULL,
	`confidence` decimal(5,2) NOT NULL,
	`riskRating` enum('low','medium','high','critical') NOT NULL,
	`recommendedAction` enum('approve','approve_with_conditions','decline','review') NOT NULL,
	`factors` json,
	`metadata` json,
	`executionTimeMs` int,
	`scoredAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `model_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `model_comparisons` ADD CONSTRAINT `model_comparisons_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_comparisons` ADD CONSTRAINT `model_comparisons_winnerModelId_model_configurations_id_fk` FOREIGN KEY (`winnerModelId`) REFERENCES `model_configurations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_comparisons` ADD CONSTRAINT `model_comparisons_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_configurations` ADD CONSTRAINT `model_configurations_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_configurations` ADD CONSTRAINT `model_configurations_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_metrics` ADD CONSTRAINT `model_metrics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_metrics` ADD CONSTRAINT `model_metrics_modelId_model_configurations_id_fk` FOREIGN KEY (`modelId`) REFERENCES `model_configurations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_scores` ADD CONSTRAINT `model_scores_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_scores` ADD CONSTRAINT `model_scores_modelId_model_configurations_id_fk` FOREIGN KEY (`modelId`) REFERENCES `model_configurations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_scores` ADD CONSTRAINT `model_scores_borrowerId_users_id_fk` FOREIGN KEY (`borrowerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_scores` ADD CONSTRAINT `model_scores_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_comparisons_tenantId` ON `model_comparisons` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_comparisons_createdAt` ON `model_comparisons` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_model_config_tenantId` ON `model_configurations` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_model_config_modelType` ON `model_configurations` (`modelType`);--> statement-breakpoint
CREATE INDEX `idx_model_config_status` ON `model_configurations` (`status`);--> statement-breakpoint
CREATE INDEX `idx_model_config_isProduction` ON `model_configurations` (`isProduction`);--> statement-breakpoint
CREATE INDEX `idx_model_metrics_tenantId` ON `model_metrics` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_model_metrics_modelId` ON `model_metrics` (`modelId`);--> statement-breakpoint
CREATE INDEX `idx_model_metrics_periodStart` ON `model_metrics` (`periodStart`);--> statement-breakpoint
CREATE INDEX `idx_model_scores_tenantId` ON `model_scores` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_model_scores_modelId` ON `model_scores` (`modelId`);--> statement-breakpoint
CREATE INDEX `idx_model_scores_borrowerId` ON `model_scores` (`borrowerId`);--> statement-breakpoint
CREATE INDEX `idx_model_scores_dealId` ON `model_scores` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_model_scores_scoredAt` ON `model_scores` (`scoredAt`);