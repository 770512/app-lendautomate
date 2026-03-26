CREATE TABLE `borrower_notification_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`borrowerEmail` varchar(320) NOT NULL,
	`paymentReminders` tinyint NOT NULL DEFAULT 1,
	`docExpiryAlerts` tinyint NOT NULL DEFAULT 1,
	`supportReplies` tinyint NOT NULL DEFAULT 1,
	`updatedAt` bigint NOT NULL,
	CONSTRAINT `borrower_notification_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_bnp_unique` UNIQUE(`loanId`,`borrowerEmail`)
);
--> statement-breakpoint
CREATE TABLE `borrower_payment_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`borrowerEmail` varchar(320) NOT NULL,
	`requestType` varchar(64) NOT NULL,
	`requestedAmount` int,
	`preferredDate` varchar(32),
	`notes` text,
	`status` varchar(32) NOT NULL DEFAULT 'pending',
	`lenderNote` text,
	`linkedSupportRequestId` int,
	`createdAt` bigint NOT NULL,
	`updatedAt` bigint NOT NULL,
	`resolvedAt` bigint,
	CONSTRAINT `borrower_payment_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_reengagement_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`borrowerEmail` varchar(320) NOT NULL,
	`sentByUserId` int NOT NULL,
	`sentAt` bigint NOT NULL,
	`emailDelivered` tinyint NOT NULL DEFAULT 0,
	CONSTRAINT `borrower_reengagement_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scheduled_reengagement_campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`scheduledForMs` bigint NOT NULL,
	`rangeDays` int NOT NULL DEFAULT 30,
	`status` enum('pending','sent','cancelled') NOT NULL DEFAULT 'pending',
	`totalRecipients` int NOT NULL DEFAULT 0,
	`sentCount` int NOT NULL DEFAULT 0,
	`createdByUserId` int,
	`createdAt` bigint NOT NULL,
	`sentAt` bigint,
	`cancelledAt` bigint,
	CONSTRAINT `scheduled_reengagement_campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `borrower_access_log` MODIFY COLUMN `method` enum('email_otp','sms_otp','last_name','session_renewal') NOT NULL DEFAULT 'email_otp';--> statement-breakpoint
ALTER TABLE `borrower_notifications` MODIFY COLUMN `type` enum('payment_due','payment_received','document_requested','document_approved','document_rejected','message_received','loan_status_change','maturity_reminder','general','payment_request_reviewed') NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `paymentRequestSlaDays` int DEFAULT 3 NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_bnp_loanId` ON `borrower_notification_prefs` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bnp_tenantId` ON `borrower_notification_prefs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bpr_loanId` ON `borrower_payment_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bpr_tenantId` ON `borrower_payment_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bpr_status` ON `borrower_payment_requests` (`status`);--> statement-breakpoint
CREATE INDEX `idx_brl_loanId` ON `borrower_reengagement_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_brl_tenantId` ON `borrower_reengagement_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_src_tenantId` ON `scheduled_reengagement_campaigns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_src_status` ON `scheduled_reengagement_campaigns` (`status`);--> statement-breakpoint
CREATE INDEX `idx_src_scheduledFor` ON `scheduled_reengagement_campaigns` (`scheduledForMs`);