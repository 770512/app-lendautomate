CREATE TABLE `impersonation_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`superAdminId` int NOT NULL,
	`targetTenantId` int NOT NULL,
	`targetUserId` int NOT NULL,
	`reason` text NOT NULL,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`endedAt` timestamp,
	`ipAddress` varchar(45),
	CONSTRAINT `impersonation_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `platform_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`configKey` varchar(100) NOT NULL,
	`configValue` text NOT NULL,
	`valueType` enum('string','number','boolean','json') NOT NULL DEFAULT 'string',
	`category` varchar(50) NOT NULL,
	`label` varchar(200) NOT NULL,
	`description` text,
	`isSecret` boolean NOT NULL DEFAULT false,
	`updatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `platform_config_id` PRIMARY KEY(`id`),
	CONSTRAINT `platform_config_configKey_unique` UNIQUE(`configKey`)
);
--> statement-breakpoint
CREATE TABLE `subscription_plans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`code` varchar(50) NOT NULL,
	`monthlyPrice` decimal(10,2) NOT NULL,
	`annualPrice` decimal(10,2) NOT NULL,
	`maxUsers` int NOT NULL,
	`maxLoans` int NOT NULL,
	`maxFunds` int NOT NULL,
	`maxStorageGb` int NOT NULL,
	`features` json NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subscription_plans_id` PRIMARY KEY(`id`),
	CONSTRAINT `subscription_plans_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `system_jobs_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobName` varchar(100) NOT NULL,
	`jobType` enum('scheduled','manual','triggered') NOT NULL DEFAULT 'scheduled',
	`status` enum('running','completed','failed','skipped') NOT NULL,
	`tenantId` int,
	`startedAt` timestamp NOT NULL,
	`completedAt` timestamp,
	`durationMs` int,
	`recordsProcessed` int DEFAULT 0,
	`errorMessage` text,
	`triggeredBy` int,
	`metadata` json,
	CONSTRAINT `system_jobs_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tenant_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`planId` int NOT NULL,
	`status` enum('active','trialing','past_due','cancelled','paused') NOT NULL DEFAULT 'trialing',
	`billingCycle` enum('monthly','annual') NOT NULL DEFAULT 'monthly',
	`currentPeriodStart` timestamp NOT NULL,
	`currentPeriodEnd` timestamp NOT NULL,
	`trialEndsAt` timestamp,
	`cancelledAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `impersonation_sessions` ADD CONSTRAINT `impersonation_sessions_superAdminId_users_id_fk` FOREIGN KEY (`superAdminId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `impersonation_sessions` ADD CONSTRAINT `impersonation_sessions_targetTenantId_tenants_id_fk` FOREIGN KEY (`targetTenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `impersonation_sessions` ADD CONSTRAINT `impersonation_sessions_targetUserId_users_id_fk` FOREIGN KEY (`targetUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_subscriptions` ADD CONSTRAINT `tenant_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_subscriptions` ADD CONSTRAINT `tenant_subscriptions_planId_subscription_plans_id_fk` FOREIGN KEY (`planId`) REFERENCES `subscription_plans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_impersonate_superAdminId` ON `impersonation_sessions` (`superAdminId`);--> statement-breakpoint
CREATE INDEX `idx_impersonate_targetTenantId` ON `impersonation_sessions` (`targetTenantId`);--> statement-breakpoint
CREATE INDEX `idx_sys_jobs_jobName` ON `system_jobs_log` (`jobName`);--> statement-breakpoint
CREATE INDEX `idx_sys_jobs_startedAt` ON `system_jobs_log` (`startedAt`);--> statement-breakpoint
CREATE INDEX `idx_sys_jobs_status` ON `system_jobs_log` (`status`);--> statement-breakpoint
CREATE INDEX `idx_tenant_subs_tenantId` ON `tenant_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tenant_subs_status` ON `tenant_subscriptions` (`status`);