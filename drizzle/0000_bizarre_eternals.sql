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
CREATE TABLE `agent_workflow` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`triggerType` enum('manual','deal_created','loan_funded','payment_received','document_uploaded','custom') NOT NULL DEFAULT 'manual',
	`triggerConfig` json,
	`steps` json NOT NULL,
	`status` enum('active','paused','archived') NOT NULL DEFAULT 'active',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_workflow_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_workflow_run` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workflowId` int NOT NULL,
	`tenantId` int NOT NULL,
	`triggeredBy` int,
	`contextDealId` int,
	`triggerPayload` json,
	`status` enum('pending','running','completed','failed') NOT NULL DEFAULT 'pending',
	`startedAt` timestamp,
	`completedAt` timestamp,
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_workflow_run_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_workflow_step_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`runId` int NOT NULL,
	`tenantId` int NOT NULL,
	`stepIndex` int NOT NULL,
	`stepType` varchar(100) NOT NULL,
	`input` json,
	`output` json,
	`status` enum('pending','running','completed','failed','skipped') NOT NULL DEFAULT 'pending',
	`startedAt` timestamp,
	`completedAt` timestamp,
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_workflow_step_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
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
CREATE TABLE `alert_thresholds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`cacheHitRateMin` decimal(5,2) DEFAULT '80',
	`cacheHitRateEnabled` boolean DEFAULT true,
	`responseTimeP95Max` int DEFAULT 500,
	`responseTimeP99Max` int DEFAULT 1000,
	`responseTimeEnabled` boolean DEFAULT true,
	`slowRequestsMax` int DEFAULT 10,
	`slowRequestsEnabled` boolean DEFAULT true,
	`alertCooldownMinutes` int DEFAULT 60,
	`emailRecipients` text NOT NULL,
	`enableEmailNotifications` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alert_thresholds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `app_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`updatedBy` varchar(255),
	CONSTRAINT `app_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `app_settings_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int,
	`userId` int,
	`userEmail` varchar(320),
	`entityType` varchar(50) NOT NULL,
	`entityId` varchar(100),
	`action` varchar(50) NOT NULL,
	`before` json,
	`after` json,
	`ipAddress` varchar(45),
	`userAgent` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `automation_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`ruleId` int NOT NULL,
	`entityType` enum('loan','deal','capital_call') NOT NULL,
	`entityId` int NOT NULL,
	`status` enum('success','failed','skipped') NOT NULL DEFAULT 'success',
	`message` text,
	`executedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `automation_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `automation_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`trigger` enum('loan_overdue','loan_maturity_alert','deal_stage_change','capital_call_due','payment_due','screening_completed_with_critical_flag') NOT NULL,
	`triggerConfig` json,
	`action` enum('notify_owner','assess_late_fee','send_borrower_alert','send_borrower_reminder','send_borrower_portal_invite','create_loan_from_deal','send_sms','create_task','notify_loan_officer') NOT NULL,
	`smsTemplate` text,
	`actionConfig` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `automation_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bonus_payroll_batches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`batchDate` timestamp NOT NULL,
	`totalAmount` decimal(15,2) NOT NULL,
	`totalTaxWithholding` decimal(15,2) NOT NULL,
	`totalNetAmount` decimal(15,2) NOT NULL,
	`status` enum('draft','pending_approval','approved','processing','completed','failed') DEFAULT 'draft',
	`payrollIntegrationId` varchar(255),
	`payrollProvider` enum('adp','guidepoint','bamboohr','rippling','manual') DEFAULT 'manual',
	`processedAt` timestamp,
	`notes` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bonus_payroll_batches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bonus_payroll_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`batchId` int NOT NULL,
	`officerId` int NOT NULL,
	`bonusAmount` decimal(15,2) NOT NULL,
	`federalTaxWithholding` decimal(15,2) DEFAULT 0,
	`stateTaxWithholding` decimal(15,2) DEFAULT 0,
	`ficaWithholding` decimal(15,2) DEFAULT 0,
	`totalTaxWithholding` decimal(15,2) NOT NULL,
	`netAmount` decimal(15,2) NOT NULL,
	`status` enum('pending','approved','processing','completed','failed','reversed') DEFAULT 'pending',
	`paymentMethod` enum('direct_deposit','check','wire_transfer') DEFAULT 'direct_deposit',
	`processedAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bonus_payroll_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_access_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`loanNumber` varchar(50),
	`borrowerEmail` varchar(320) NOT NULL,
	`borrowerName` varchar(300),
	`method` enum('email_otp','sms_otp','last_name','session_renewal') NOT NULL DEFAULT 'email_otp',
	`ipAddress` varchar(45),
	`userAgent` varchar(500),
	`sessionToken` varchar(120),
	`loggedInAt` bigint NOT NULL,
	CONSTRAINT `borrower_access_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_activity_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`eventType` varchar(64) NOT NULL,
	`description` varchar(500) NOT NULL,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `borrower_activity_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_doc_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`dealId` int,
	`tenantId` int NOT NULL,
	`requestedBy` int NOT NULL,
	`documentName` varchar(300) NOT NULL,
	`description` text,
	`dueDate` timestamp,
	`status` enum('pending','uploaded','approved','rejected','waived') NOT NULL DEFAULT 'pending',
	`fileUrl` text,
	`fileKey` text,
	`fileName` varchar(300),
	`fileMimeType` varchar(100),
	`fileSize` int,
	`uploadedAt` timestamp,
	`reviewedAt` timestamp,
	`reviewNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `borrower_doc_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`senderType` enum('borrower','lender') NOT NULL,
	`senderUserId` int,
	`senderName` varchar(200) NOT NULL,
	`subject` varchar(300),
	`body` text NOT NULL,
	`isRead` boolean NOT NULL DEFAULT false,
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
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
CREATE TABLE `borrower_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`type` enum('payment_due','payment_received','document_requested','document_approved','document_rejected','message_received','loan_status_change','maturity_reminder','general','payment_request_reviewed','document_request_created','payment_due_reminder','task_assigned','task_due_reminder') NOT NULL,
	`title` varchar(300) NOT NULL,
	`body` text NOT NULL,
	`isRead` boolean NOT NULL DEFAULT false,
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_otp_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`email` varchar(255) NOT NULL,
	`code` varchar(10) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`attempts` int NOT NULL DEFAULT 0,
	`lockedUntil` timestamp,
	`resendAfter` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_otp_codes_id` PRIMARY KEY(`id`)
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
CREATE TABLE `borrower_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `borrower_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `borrower_sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `borrower_statements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`s3Url` text NOT NULL,
	`s3Key` text NOT NULL,
	`generatedAt` bigint NOT NULL,
	CONSTRAINT `borrower_statements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_submitted_docs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`documentType` varchar(100) NOT NULL,
	`documentName` varchar(300) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`fileName` varchar(300) NOT NULL,
	`fileMimeType` varchar(100) NOT NULL,
	`fileSize` int NOT NULL,
	`status` enum('submitted','under_review','accepted','rejected') NOT NULL DEFAULT 'submitted',
	`reviewNote` text,
	`reviewedAt` timestamp,
	`expiresAt` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `borrower_submitted_docs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_support_replies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`requestId` int NOT NULL,
	`tenantId` int NOT NULL,
	`authorRole` varchar(32) NOT NULL DEFAULT 'lender',
	`authorName` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`emailDelivered` boolean NOT NULL DEFAULT false,
	`seenAt` bigint,
	`sentAt` bigint NOT NULL,
	CONSTRAINT `borrower_support_replies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `borrower_support_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`requestType` varchar(32) NOT NULL DEFAULT 'general',
	`subject` varchar(255) NOT NULL,
	`message` text NOT NULL,
	`status` varchar(32) NOT NULL DEFAULT 'open',
	`preferredCallbackTime` varchar(100),
	`preferredCallbackPhone` varchar(50),
	`resolvedAt` bigint,
	`resolvedBy` varchar(255),
	`resolutionNote` text,
	`priority` varchar(16) NOT NULL DEFAULT 'normal',
	`internalNotes` text,
	`createdAt` bigint NOT NULL,
	`updatedAt` bigint NOT NULL,
	CONSTRAINT `borrower_support_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `broker_activity_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`brokerId` int NOT NULL,
	`eventType` enum('portal_login','portal_logout','submission_created','submission_updated','status_changed','broker_created','broker_updated','portal_access_revoked','magic_link_sent','onboarding_email_sent','commission_dispute','email_pref_changed','esign_completed_cc') NOT NULL,
	`description` varchar(500) NOT NULL,
	`metadata` json,
	`actorType` enum('broker','lender','system') NOT NULL DEFAULT 'system',
	`actorId` int,
	`actorName` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `broker_activity_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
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
CREATE TABLE `broker_portal_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brokerId` int NOT NULL,
	`tenantId` int NOT NULL,
	`submissionId` int,
	`type` enum('status_update','lender_note','general','document_viewed') NOT NULL DEFAULT 'status_update',
	`title` varchar(200) NOT NULL,
	`body` text,
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `broker_portal_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `broker_portal_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brokerId` int NOT NULL,
	`tenantId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`reminderSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `broker_portal_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_bps_token` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `broker_submission_attachments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`submissionId` int NOT NULL,
	`tenantId` int NOT NULL,
	`brokerId` int NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileUrl` varchar(1000) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`fileSize` int NOT NULL,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`viewedAt` timestamp,
	`viewedByUserId` int,
	CONSTRAINT `broker_submission_attachments_id` PRIMARY KEY(`id`)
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
	`profilePictureUrl` varchar(1000),
	`statusEmailsOptOut` boolean NOT NULL DEFAULT false,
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
CREATE TABLE `bulk_statement_jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`fromDate` varchar(32) NOT NULL,
	`toDate` varchar(32) NOT NULL,
	`total` int NOT NULL DEFAULT 0,
	`succeeded` int NOT NULL DEFAULT 0,
	`failed` int NOT NULL DEFAULT 0,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`errors` json,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `bulk_statement_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `capital_call_responses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`capitalCallId` int NOT NULL,
	`investorId` int NOT NULL,
	`subscriptionId` int NOT NULL,
	`amountDue` decimal(15,2) NOT NULL,
	`amountPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`paidDate` timestamp,
	`status` enum('pending','paid','partial','overdue','waived') NOT NULL DEFAULT 'pending',
	`paymentReference` varchar(100),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `capital_call_responses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `capital_call_revoked_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`capitalCallId` int NOT NULL,
	`investorId` int NOT NULL,
	`tokenFingerprint` varchar(64) NOT NULL,
	`revokedAt` bigint NOT NULL,
	`revokedReason` varchar(100) NOT NULL DEFAULT 'investor_responded',
	CONSTRAINT `capital_call_revoked_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_ccrt_fingerprint` UNIQUE(`tokenFingerprint`)
);
--> statement-breakpoint
CREATE TABLE `capital_calls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`tenantId` int,
	`callNumber` int NOT NULL,
	`callDate` timestamp,
	`dueDate` timestamp NOT NULL,
	`amountCalled` decimal(15,2),
	`amountPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`description` varchar(500),
	`totalAmount` decimal(15,2) NOT NULL,
	`status` enum('draft','issued','partially_funded','fully_funded','cancelled') NOT NULL DEFAULT 'draft',
	`notes` text,
	`issuedAt` timestamp,
	`issuedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `capital_calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `coaching_interventions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`officerId` int NOT NULL,
	`coachId` int,
	`interventionType` enum('training','mentorship','coaching','process_review') NOT NULL,
	`recommendedTraining` varchar(255),
	`expectedImprovement` decimal(5,2),
	`status` enum('recommended','accepted','in_progress','completed','declined') DEFAULT 'recommended',
	`startDate` timestamp,
	`completionDate` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `coaching_interventions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collection_activities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`activityType` enum('note','call','email','sms','letter','legal_action','payment_received','promise_created','stage_change','case_opened','case_closed') NOT NULL,
	`description` text NOT NULL,
	`outcome` varchar(200),
	`performedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `collection_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collection_cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`strategyId` int,
	`assignedTo` int,
	`status` enum('open','in_progress','promise_to_pay','legal','charge_off','resolved','closed') NOT NULL DEFAULT 'open',
	`currentDpd` int NOT NULL DEFAULT 0,
	`currentStage` enum('soft_reminder','formal_notice','legal_referral','charge_off') NOT NULL DEFAULT 'soft_reminder',
	`totalOwed` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalCollected` decimal(15,2) NOT NULL DEFAULT '0.00',
	`notes` text,
	`agentSkipUntil` timestamp,
	`agentSkipReason` varchar(255),
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	`lastEscalatedAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collection_cases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collection_strategies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`triggerDpd` int NOT NULL DEFAULT 1,
	`isActive` boolean NOT NULL DEFAULT true,
	`softReminderDpd` int DEFAULT 1,
	`formalNoticeDpd` int DEFAULT 15,
	`legalReferralDpd` int DEFAULT 60,
	`chargeOffDpd` int DEFAULT 120,
	`autoSendReminder` boolean NOT NULL DEFAULT false,
	`autoSuspendPortalAccess` boolean NOT NULL DEFAULT false,
	`posEscalationEnabled` boolean NOT NULL DEFAULT false,
	`posEscalationDpd` int DEFAULT 90,
	`requireNoActivePtp` boolean NOT NULL DEFAULT false,
	`requireLegalStage` boolean NOT NULL DEFAULT false,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collection_strategies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collections_agent_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`loanId` int NOT NULL,
	`playbookId` int,
	`stepIndex` int,
	`action` varchar(60) NOT NULL,
	`outcome` enum('success','skipped','failed') NOT NULL DEFAULT 'success',
	`detail` text,
	`dpdAtExecution` int,
	`messageBody` text,
	`escalatedTo` varchar(120),
	`triggeredBy` enum('cron','manual') NOT NULL DEFAULT 'cron',
	`executedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `collections_agent_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collections_agent_playbooks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`steps` json NOT NULL,
	`cooldownHours` int NOT NULL DEFAULT 24,
	`splitPercent` int NOT NULL DEFAULT 100,
	`minCasesForDecision` int NOT NULL DEFAULT 50,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collections_agent_playbooks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collections_agent_run_summary` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`triggeredBy` enum('cron','manual','manual_bulk') NOT NULL DEFAULT 'cron',
	`triggeredByUserId` int,
	`playbookId` int,
	`casesEvaluated` int NOT NULL DEFAULT 0,
	`casesSkippedCooldown` int NOT NULL DEFAULT 0,
	`casesSkippedOverride` int NOT NULL DEFAULT 0,
	`casesSkippedNoDpd` int NOT NULL DEFAULT 0,
	`actionsSuccess` int NOT NULL DEFAULT 0,
	`actionsFailed` int NOT NULL DEFAULT 0,
	`smsSent` int NOT NULL DEFAULT 0,
	`emailsSent` int NOT NULL DEFAULT 0,
	`durationMs` int,
	`estimatedCostCents` decimal(12,4),
	`smsRateCentsSnapshot` decimal(10,4),
	`emailRateCentsSnapshot` decimal(10,4),
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `collections_agent_run_summary_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `collections_rebalance_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`fromAssigneeId` int,
	`fromAssigneeName` varchar(255),
	`toAssigneeId` int,
	`toAssigneeName` varchar(255),
	`loanIdsJson` text NOT NULL,
	`caseCount` int NOT NULL DEFAULT 0,
	`rationale` text,
	`appliedBy` int,
	`appliedAt` bigint NOT NULL,
	CONSTRAINT `collections_rebalance_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `commission_disputes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`commissionId` int NOT NULL,
	`brokerId` int NOT NULL,
	`tenantId` int NOT NULL,
	`reason` text NOT NULL,
	`status` enum('open','under_review','resolved','rejected') NOT NULL DEFAULT 'open',
	`brokerNotes` text,
	`adminNotes` text,
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `commission_disputes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `construction_draws` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`drawNumber` int NOT NULL,
	`requestedAmount` decimal(15,2) NOT NULL,
	`approvedAmount` decimal(15,2),
	`disbursedAmount` decimal(15,2),
	`status` enum('draft','submitted','under_review','approved','disbursed','rejected') NOT NULL DEFAULT 'draft',
	`requestedDate` timestamp NOT NULL,
	`inspectionDate` timestamp,
	`inspectorName` varchar(200),
	`inspectorReport` text,
	`approvedBy` int,
	`approvedDate` timestamp,
	`disbursedDate` timestamp,
	`disbursementMethod` enum('wire','check','ach','internal'),
	`referenceNumber` varchar(100),
	`notes` text,
	`rejectionReason` text,
	`transactionId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `construction_draws_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `copilot_click_event` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`queryLogId` int,
	`query` varchar(500) NOT NULL,
	`resultType` varchar(50) NOT NULL,
	`resultId` int NOT NULL,
	`resultTitle` varchar(255) NOT NULL,
	`resultUrl` varchar(500) NOT NULL,
	`clickedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_click_event_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `copilot_conversations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`contextType` varchar(20) NOT NULL DEFAULT 'loan',
	`contextId` int NOT NULL,
	`messages` json NOT NULL,
	`turnCount` int NOT NULL DEFAULT 0,
	`sharedWithTenant` boolean NOT NULL DEFAULT false,
	`sharedByUserId` int,
	`sharedAt` timestamp,
	`tags` json DEFAULT ('[]'),
	`title` varchar(120) DEFAULT 'Untitled Conversation',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`sharedUntil` timestamp,
	`isPinned` boolean NOT NULL DEFAULT false,
	CONSTRAINT `copilot_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `copilot_export_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`conversationId` int NOT NULL,
	`contextId` int NOT NULL,
	`contextType` varchar(20) NOT NULL DEFAULT 'loan',
	`filename` varchar(255) NOT NULL,
	`turnCount` int NOT NULL DEFAULT 0,
	`exportedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_export_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `copilot_search_query_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`query` text NOT NULL,
	`resultCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `copilot_search_query_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `credit_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`borrowerName` varchar(255) NOT NULL,
	`borrowerSsn` varchar(11),
	`borrowerDob` varchar(10),
	`borrowerAddress` text,
	`bureauProvider` enum('soft_pull_solutions','experian','equifax','transunion','simulation') NOT NULL,
	`pullType` enum('soft','hard') NOT NULL DEFAULT 'soft',
	`bureaus` json NOT NULL,
	`status` enum('pending','completed','failed','error') NOT NULL DEFAULT 'pending',
	`experianScore` int,
	`equifaxScore` int,
	`transunionScore` int,
	`recommendedScore` int,
	`totalAccounts` int,
	`openAccounts` int,
	`derogAccounts` int,
	`publicRecords` int,
	`inquiries` int,
	`totalDebt` int,
	`monthlyObligations` int,
	`reportJson` json,
	`errorMessage` text,
	`requestedBy` int,
	`hardPullConsentAt` timestamp,
	`hardPullConsentIp` varchar(45),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `credit_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `credit_scorecards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`productType` varchar(100),
	`isActive` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`rules` text NOT NULL DEFAULT ('[]'),
	`thresholds` text NOT NULL DEFAULT ('{"approve":80,"conditional":60}'),
	`alertThresholdPercent` decimal(5,2),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `credit_scorecards_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `custom_prompt_library` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`createdBy` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`promptText` text NOT NULL,
	`category` varchar(100) NOT NULL,
	`contextType` enum('loan','deal','lead','collection','bulk') NOT NULL,
	`isPublic` boolean NOT NULL DEFAULT false,
	`usageCount` int NOT NULL DEFAULT 0,
	`averageRating` decimal(3,2) DEFAULT 0,
	`tags` json DEFAULT ('[]'),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `custom_prompt_library_id` PRIMARY KEY(`id`)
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
CREATE TABLE `deal_conditions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`conditionType` enum('ptd','ptc','ptp') NOT NULL DEFAULT 'ptd',
	`category` varchar(100),
	`title` varchar(255) NOT NULL,
	`description` text,
	`status` enum('outstanding','received','waived','satisfied') NOT NULL DEFAULT 'outstanding',
	`priority` enum('low','medium','high') DEFAULT 'medium',
	`dueDate` timestamp,
	`assignedTo` int,
	`satisfiedAt` timestamp,
	`satisfiedBy` int,
	`waivedAt` timestamp,
	`waivedBy` int,
	`waivedReason` text,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_conditions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_disclosures` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`templateId` int NOT NULL,
	`generatedHtml` text NOT NULL,
	`status` enum('pending','sent','acknowledged','expired') NOT NULL DEFAULT 'pending',
	`ackToken` varchar(128),
	`acknowledgedAt` timestamp,
	`sentAt` timestamp,
	`sentTo` varchar(255),
	`resendCount` int NOT NULL DEFAULT 0,
	`generatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_disclosures_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`documentType` varchar(100) NOT NULL,
	`category` varchar(100),
	`status` enum('required','pending','received','approved','rejected','waived') NOT NULL DEFAULT 'required',
	`isRequired` boolean NOT NULL DEFAULT true,
	`fileUrl` text,
	`fileKey` varchar(500),
	`fileName` varchar(255),
	`fileSize` int,
	`mimeType` varchar(100),
	`uploadedBy` int,
	`uploadedAt` timestamp,
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`rejectionReason` text,
	`expiresAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_memos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deal_id` int NOT NULL,
	`tenant_id` int NOT NULL,
	`generated_by` int NOT NULL,
	`memo_url` text NOT NULL,
	`deal_stage` varchar(50),
	`loan_amount` decimal(15,2),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deal_memos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userEmail` varchar(320),
	`userName` varchar(200),
	`content` text NOT NULL,
	`isPinned` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_screenings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`status` enum('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
	`extractedData` json,
	`aiMemo` text,
	`riskFlags` json,
	`documentsAnalysed` int DEFAULT 0,
	`modelUsed` varchar(100),
	`processingTimeMs` int,
	`errorMessage` text,
	`triggeredBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_screenings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_structuring_audit_trail` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`userId` int NOT NULL,
	`changeType` enum('principal_modified','rate_modified','term_modified','structure_applied','recommendation_viewed') NOT NULL,
	`previousValue` json,
	`newValue` json,
	`recommendationType` varchar(100),
	`approvalOddsImprovement` decimal(5,2),
	`reason` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deal_structuring_audit_trail_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_syndications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`roomName` varchar(300) NOT NULL,
	`description` text,
	`status` enum('open','soft_closed','closed','cancelled') NOT NULL DEFAULT 'open',
	`totalDealSize` int,
	`totalLoanAmount` int NOT NULL,
	`leadLenderAmount` int NOT NULL,
	`syndicatedAmount` int NOT NULL DEFAULT 0,
	`targetSyndicatedAmount` int NOT NULL,
	`closingDeadline` timestamp,
	`closedAt` timestamp,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_syndications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`status` enum('pending','in_progress','completed','cancelled') NOT NULL DEFAULT 'pending',
	`priority` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`assignedTo` int,
	`createdBy` int,
	`dueDate` timestamp,
	`completedAt` timestamp,
	`source` enum('manual','automation','screening') NOT NULL DEFAULT 'manual',
	`screeningId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deal_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_timeline` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userEmail` varchar(320),
	`userName` varchar(200),
	`eventType` enum('stage_change','condition_added','condition_satisfied','condition_waived','document_uploaded','document_approved','document_rejected','note_added','assigned','call','email_sent','email_received','meeting','approval','decline','funded','system') NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deal_timeline_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`leadId` int,
	`loanNumber` varchar(50) NOT NULL,
	`borrowerFirstName` varchar(100) NOT NULL,
	`borrowerLastName` varchar(100) NOT NULL,
	`borrowerEmail` varchar(320),
	`borrowerPhone` varchar(30),
	`borrowerCompany` varchar(200),
	`coBorrowerName` varchar(200),
	`propertyAddress` text,
	`propertyCity` varchar(100),
	`propertyState` varchar(50),
	`propertyZip` varchar(20),
	`propertyType` varchar(100),
	`propertyValue` decimal(15,2),
	`productType` varchar(100) NOT NULL DEFAULT 'bridge',
	`loanPurpose` varchar(100),
	`loanAmount` decimal(15,2) NOT NULL,
	`interestRate` decimal(6,4),
	`termMonths` int,
	`amortizationMonths` int,
	`ltv` decimal(5,2),
	`arv` decimal(15,2),
	`arvLtv` decimal(5,2),
	`originationFee` decimal(10,2),
	`originationFeePercent` decimal(5,3),
	`processingFee` decimal(10,2),
	`otherFees` json,
	`dealFeeStatuses` json,
	`feeReminderOptOut` boolean DEFAULT false,
	`paymentType` enum('interest_only','amortizing','balloon') DEFAULT 'interest_only',
	`prepaymentPenalty` boolean DEFAULT false,
	`prepaymentMonths` int,
	`jurisdiction` varchar(10),
	`currency` enum('USD','CAD') DEFAULT 'USD',
	`constructionBudget` decimal(15,2),
	`numberOfDraws` int,
	`rehabBudget` decimal(15,2),
	`firstOpenedAt` timestamp,
	`stage` enum('application','review','processing','underwriting','approved','conditional_approval','clear_to_close','closing','funded','withdrawn','declined') NOT NULL DEFAULT 'application',
	`assignedLO` int,
	`assignedUW` int,
	`assignedCL` int,
	`applicationDate` timestamp DEFAULT (now()),
	`targetCloseDate` timestamp,
	`approvalDate` timestamp,
	`fundedDate` timestamp,
	`withdrawnDate` timestamp,
	`creditScore` int,
	`dscr` decimal(5,2),
	`uwNotes` text,
	`declineReason` text,
	`eligibilityStatus` enum('pending','eligible','ineligible','overridden') DEFAULT 'pending',
	`eligibilityCheckedAt` timestamp,
	`eligibilityFailures` json,
	`compliancePack` varchar(50),
	`smsConsentAt` timestamp,
	`aiRiskScore` int,
	`aiRiskRating` varchar(20),
	`aiApprovalProbability` int,
	`aiScoredAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delinquency_notices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`loanNumber` varchar(50) NOT NULL,
	`borrowerName` varchar(200) NOT NULL,
	`borrowerEmail` varchar(255),
	`outstanding` decimal(15,2) NOT NULL,
	`daysPastDue` int NOT NULL,
	`sentBy` varchar(255) NOT NULL,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	`workoutPlan` text,
	CONSTRAINT `delinquency_notices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `digest_send_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`status` enum('sent','failed','skipped') NOT NULL,
	`errorMessage` text,
	CONSTRAINT `digest_send_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `disclosure_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`bodyHtml` text NOT NULL,
	`disclosureType` varchar(100) DEFAULT 'custom',
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `disclosure_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `distribution_allocations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`distributionId` int NOT NULL,
	`investorId` int NOT NULL,
	`subscriptionId` int NOT NULL,
	`ownershipPct` decimal(8,6) NOT NULL,
	`grossAmount` decimal(15,2) NOT NULL,
	`taxWithheld` decimal(15,2) NOT NULL DEFAULT '0.00',
	`netAmount` decimal(15,2) NOT NULL,
	`dripUnits` decimal(15,6) NOT NULL DEFAULT '0.000000',
	`dripAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`cashAmount` decimal(15,2) NOT NULL,
	`paymentMethod` enum('ach','wire','check','drip') NOT NULL DEFAULT 'ach',
	`status` enum('pending','processing','paid','failed','cancelled') NOT NULL DEFAULT 'pending',
	`paidDate` timestamp,
	`paymentReference` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `distribution_allocations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `distributions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`distributionType` enum('interest','principal_return','capital_gain','return_of_capital','special') NOT NULL DEFAULT 'interest',
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`totalAmount` decimal(15,2) NOT NULL,
	`totalDripAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalCashAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('draft','calculated','approved','processing','paid','cancelled') NOT NULL DEFAULT 'draft',
	`declaredDate` timestamp NOT NULL,
	`paymentDate` timestamp,
	`approvedBy` int,
	`approvedAt` timestamp,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `distributions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doc_ingestion_field` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fieldName` varchar(255) NOT NULL,
	`fieldValue` text,
	`confidence` decimal(5,4),
	`pageNumber` int,
	`boundingBox` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doc_ingestion_field_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doc_ingestion_job` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int,
	`dealId` int,
	`fileUrl` text NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`status` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
	`extractedData` json,
	`confidence` decimal(5,4),
	`errorMessage` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doc_ingestion_job_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doc_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`category` enum('commitment_letter','loan_agreement','promissory_note','deed_of_trust','closing_disclosure','payoff_letter','extension_agreement','modification_agreement','forbearance_agreement','other') NOT NULL DEFAULT 'other',
	`bodyHtml` text NOT NULL,
	`mergeFields` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`createdBy` int,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `doc_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `document_annotation` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobId` int NOT NULL,
	`tenantId` int NOT NULL,
	`createdBy` int NOT NULL,
	`annotationType` enum('highlight','comment') NOT NULL DEFAULT 'highlight',
	`page` int NOT NULL DEFAULT 1,
	`position` json NOT NULL,
	`selectedText` text,
	`comment` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `document_annotation_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `draw_attachments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawId` int NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`uploadedBy` int,
	`fileName` varchar(255) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileUrl` varchar(1000) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`fileSize` int NOT NULL,
	`category` enum('inspection_report','draw_request','invoice','photo','other') NOT NULL DEFAULT 'other',
	`notes` text,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `draw_attachments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `draw_comment_reactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`commentId` int NOT NULL,
	`drawId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`emoji` varchar(10) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `draw_comment_reactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `draw_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawId` int NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userName` varchar(200),
	`body` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `draw_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `draw_schedule_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanProductId` int NOT NULL,
	`drawNumber` int NOT NULL,
	`label` varchar(100),
	`percentageOfBudget` decimal(5,2) NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `draw_schedule_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `draw_status_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawId` int NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fromStatus` varchar(50),
	`toStatus` varchar(50) NOT NULL,
	`changedBy` int,
	`changedByName` varchar(200),
	`notes` text,
	`changedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `draw_status_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_campaign_steps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`tenantId` int NOT NULL,
	`stepOrder` int NOT NULL,
	`delayDays` int NOT NULL DEFAULT 0,
	`delayHours` int NOT NULL DEFAULT 0,
	`channelType` enum('email','sms','in_app') NOT NULL,
	`subjectA` varchar(255),
	`subjectB` varchar(255),
	`bodyA` text,
	`bodyB` text,
	`smsText` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drip_campaign_steps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`status` enum('draft','active','paused','archived') NOT NULL DEFAULT 'draft',
	`triggerType` enum('deal_stage_change','loan_funded','loan_maturity_alert','manual_enroll','contact_tag_added') NOT NULL,
	`triggerConfig` json,
	`stopOnReply` boolean NOT NULL DEFAULT true,
	`stopOnConversion` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drip_campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_enrollments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`tenantId` int NOT NULL,
	`entityType` enum('deal','loan','contact') NOT NULL,
	`entityId` int NOT NULL,
	`currentStep` int NOT NULL DEFAULT 1,
	`status` enum('active','completed','stopped','paused') NOT NULL DEFAULT 'active',
	`stopReason` varchar(100),
	`enrolledAt` timestamp NOT NULL DEFAULT (now()),
	`nextSendAt` timestamp,
	`completedAt` timestamp,
	CONSTRAINT `drip_enrollments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drip_send_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enrollmentId` int NOT NULL,
	`campaignId` int NOT NULL,
	`stepId` int NOT NULL,
	`tenantId` int NOT NULL,
	`channelType` enum('email','sms','in_app') NOT NULL,
	`subjectUsed` varchar(255),
	`variant` enum('A','B') NOT NULL DEFAULT 'A',
	`status` enum('sent','failed','skipped') NOT NULL DEFAULT 'sent',
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`openedAt` timestamp,
	`clickedAt` timestamp,
	`unsubscribedAt` timestamp,
	`trackingToken` varchar(64),
	CONSTRAINT `drip_send_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `esign_envelopes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`provider` enum('dropbox_sign','docusign','adobe_sign') NOT NULL DEFAULT 'dropbox_sign',
	`externalEnvelopeId` varchar(255),
	`status` enum('draft','sent','delivered','completed','declined','voided') NOT NULL DEFAULT 'draft',
	`subject` varchar(500) NOT NULL,
	`message` text,
	`signers` json NOT NULL,
	`documentUrls` json NOT NULL,
	`sentAt` timestamp,
	`expiresAt` timestamp,
	`completedAt` timestamp,
	`voidedAt` timestamp,
	`voidReason` text,
	`snoozedUntil` timestamp,
	`snoozeReason` text,
	`reminderCount` int NOT NULL DEFAULT 0,
	`escalationSentAt` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `esign_envelopes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `eligibility_overrides` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`overriddenBy` int NOT NULL,
	`justification` text NOT NULL,
	`failuresSummary` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `eligibility_overrides_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`campaignType` enum('digest','notification','reminder','alert','marketing') NOT NULL,
	`subject` varchar(255) NOT NULL,
	`sentCount` int NOT NULL DEFAULT 0,
	`deliveredCount` int NOT NULL DEFAULT 0,
	`bounceCount` int NOT NULL DEFAULT 0,
	`openCount` int NOT NULL DEFAULT 0,
	`clickCount` int NOT NULL DEFAULT 0,
	`complaintCount` int NOT NULL DEFAULT 0,
	`unsubscribeCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `email_campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_delivery_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`campaignId` int,
	`emailId` varchar(255) NOT NULL,
	`recipientEmail` varchar(255) NOT NULL,
	`eventType` enum('sent','delivered','opened','clicked','bounced','complained','unsubscribed') NOT NULL,
	`timestamp` timestamp NOT NULL,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_delivery_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`toAddress` varchar(255) NOT NULL,
	`subject` varchar(500) NOT NULL,
	`provider` varchar(50) NOT NULL,
	`status` enum('sent','failed','skipped') NOT NULL,
	`messageId` varchar(255),
	`errorMessage` text,
	`tenantId` int,
	`category` varchar(100),
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `envelope_template_fields` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fieldType` enum('signature','initials','date','text') NOT NULL,
	`signerRole` varchar(100) NOT NULL,
	`pageNumber` int NOT NULL DEFAULT 1,
	`xPos` decimal(8,4) NOT NULL,
	`yPos` decimal(8,4) NOT NULL,
	`width` decimal(8,4),
	`height` decimal(8,4),
	`documentIndex` int NOT NULL DEFAULT 0,
	`label` varchar(255),
	`required` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `envelope_template_fields_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `envelope_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`signerRoles` json,
	`sourceEnvelopeId` int,
	`createdBy` int,
	`usageCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `envelope_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_account` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`type` enum('taxes','insurance','hoa','other') NOT NULL DEFAULT 'taxes',
	`balance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`targetBalance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('active','closed') NOT NULL DEFAULT 'active',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_account_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_digest_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`resendMessageId` varchar(255),
	`status` varchar(32) NOT NULL DEFAULT 'sent',
	`errorMessage` text,
	`deliveredAt` timestamp,
	`confirmedStatus` varchar(32),
	`retryCount` int NOT NULL DEFAULT 0,
	`retriedFromId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_digest_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_digest_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`recipientEmail` varchar(320) NOT NULL,
	`digestDays` int NOT NULL DEFAULT 7,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`lastSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `escrow_digest_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `escrow_digest_prefs_tenantId_unique` UNIQUE(`tenantId`)
);
--> statement-breakpoint
CREATE TABLE `escrow_disbursement` (
	`id` int AUTO_INCREMENT NOT NULL,
	`escrowAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`payee` varchar(255) NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`dueDate` timestamp NOT NULL,
	`status` enum('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
	`paidAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_disbursement_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`escrowAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`disbursementType` enum('taxes','insurance','hoa','other') NOT NULL DEFAULT 'taxes',
	`payee` varchar(255) NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`cronExpression` varchar(100) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`nextRunAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_schedule_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_schedule_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scheduleId` int NOT NULL,
	`tenantId` int NOT NULL,
	`disbursementId` int,
	`status` enum('success','error','skipped') NOT NULL DEFAULT 'success',
	`errorMessage` text,
	`ranAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_schedule_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `escrow_transaction` (
	`id` int AUTO_INCREMENT NOT NULL,
	`escrowAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`type` enum('deposit','disbursement','adjustment') NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`description` text,
	`transactionDate` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `escrow_transaction_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `esign_reminder_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`envelopeId` int NOT NULL,
	`triggeredBy` enum('manual','auto') NOT NULL DEFAULT 'manual',
	`actorId` int,
	`actorName` varchar(200),
	`success` boolean NOT NULL DEFAULT true,
	`errorMessage` text,
	`envelopeSubject` varchar(500),
	`recipientCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `esign_reminder_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fee_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`feeType` varchar(50) NOT NULL,
	`name` varchar(150) NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`isPercentage` boolean NOT NULL DEFAULT false,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`appliesTo` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `fee_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fee_receipt_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`loanNumber` varchar(100),
	`recipientEmail` varchar(320) NOT NULL,
	`recipientName` varchar(300),
	`triggeredBy` enum('manual','bulk','reminder') NOT NULL DEFAULT 'manual',
	`actorId` int,
	`actorName` varchar(200),
	`sent` boolean NOT NULL DEFAULT false,
	`errorMessage` text,
	`pdfUrl` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `fee_receipt_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fee_reminder_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`loanNumber` varchar(50),
	`recipientEmail` varchar(320) NOT NULL,
	`recipientName` varchar(300),
	`triggeredBy` enum('cron','manual') NOT NULL DEFAULT 'cron',
	`sent` boolean NOT NULL DEFAULT false,
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `fee_reminder_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `filter_preset_uses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`presetId` int NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL,
	`usedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `filter_preset_uses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `filter_presets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`page` varchar(64) NOT NULL,
	`name` varchar(128) NOT NULL,
	`filters` text NOT NULL,
	`isShared` boolean NOT NULL DEFAULT false,
	`sharedWithTeamIds` text DEFAULT (null),
	`expiresAt` timestamp DEFAULT null,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `filter_presets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fire_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`taxYear` int NOT NULL,
	`formType` enum('1098','1099-INT') NOT NULL,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`status` enum('pending','accepted','rejected','acknowledged') NOT NULL DEFAULT 'pending',
	`confirmationNumber` varchar(50),
	`rejectionReason` text,
	`acknowledgedAt` timestamp,
	`recordCount` int NOT NULL,
	`isTest` boolean NOT NULL DEFAULT false,
	`transmitterTin` varchar(9) NOT NULL,
	`transmitterName` varchar(255) NOT NULL,
	`filename` varchar(255) NOT NULL,
	`exportedBy` int,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `fire_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fund_loans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`loanId` int NOT NULL,
	`allocationPct` decimal(5,4) NOT NULL,
	`allocatedAmount` decimal(15,2) NOT NULL,
	`status` enum('active','paid_off','removed') NOT NULL DEFAULT 'active',
	`addedAt` timestamp NOT NULL DEFAULT (now()),
	`removedAt` timestamp,
	`addedBy` int,
	CONSTRAINT `fund_loans_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_fund_loans_unique` UNIQUE(`fundId`,`loanId`)
);
--> statement-breakpoint
CREATE TABLE `fund_nav_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fundId` int NOT NULL,
	`navPerUnit` decimal(15,6) NOT NULL,
	`totalNav` decimal(15,2) NOT NULL,
	`totalUnits` decimal(15,6) NOT NULL,
	`totalLoans` int NOT NULL DEFAULT 0,
	`totalLoanBalance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`accruedInterest` decimal(15,2) NOT NULL DEFAULT '0.00',
	`outstandingFees` decimal(15,2) NOT NULL DEFAULT '0.00',
	`calculatedAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	`calculatedBy` int,
	CONSTRAINT `fund_nav_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `funds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`fundType` enum('mortgage_fund','syndication','reit','private_credit','mortgage_investment_corporation') NOT NULL DEFAULT 'mortgage_fund',
	`status` enum('active','closed','winding_down','pending') NOT NULL DEFAULT 'pending',
	`currency` enum('USD','CAD') NOT NULL DEFAULT 'USD',
	`jurisdiction` enum('US','CA') NOT NULL DEFAULT 'US',
	`targetSize` decimal(15,2) NOT NULL,
	`committedCapital` decimal(15,2) NOT NULL DEFAULT '0.00',
	`calledCapital` decimal(15,2) NOT NULL DEFAULT '0.00',
	`navPerUnit` decimal(15,6) NOT NULL DEFAULT '1.000000',
	`totalUnits` decimal(15,6) NOT NULL DEFAULT '0.000000',
	`totalNav` decimal(15,2) NOT NULL DEFAULT '0.00',
	`managementFeeRate` decimal(5,4) DEFAULT '0.0200',
	`performanceFeeRate` decimal(5,4) DEFAULT '0.2000',
	`hurdleRate` decimal(5,4) DEFAULT '0.0800',
	`inceptionDate` timestamp NOT NULL,
	`closingDate` timestamp,
	`managedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `funds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `generated_docs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`templateId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`name` varchar(300) NOT NULL,
	`renderedHtml` text NOT NULL,
	`mergeContext` json,
	`generatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `generated_docs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `help_analytics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`pageId` varchar(100) NOT NULL,
	`helpSectionId` varchar(100) NOT NULL,
	`eventType` enum('view','expand','click','close','search') NOT NULL,
	`timeSpent` int DEFAULT 0,
	`searchQuery` varchar(255),
	`ipAddress` varchar(45),
	`userAgent` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `help_analytics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `help_content_management` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`templateId` varchar(100) NOT NULL,
	`pageId` varchar(100) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`tips` json DEFAULT ('[]'),
	`shortcuts` json DEFAULT ('[]'),
	`relatedResources` json DEFAULT ('[]'),
	`videoUrl` varchar(500),
	`videoTitle` varchar(255),
	`documentationUrl` varchar(500),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `help_content_management_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hmda_data` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int,
	`dealId` int,
	`filingYear` int NOT NULL,
	`status` enum('draft','submitted','exported') NOT NULL DEFAULT 'draft',
	`lei` varchar(40),
	`uli` varchar(45),
	`applicationDate` date,
	`loanType` enum('conventional','fha','va','usda_rhs'),
	`loanPurpose` enum('home_purchase','home_improvement','refinancing','cash_out_refinancing','other'),
	`preapproval` enum('requested','not_requested'),
	`constructionMethod` enum('site_built','manufactured_home'),
	`occupancyType` enum('principal_residence','second_residence','investment_property'),
	`loanAmount` decimal(15,2),
	`actionTaken` enum('originated','approved_not_accepted','denied','withdrawn','closed_for_incompleteness','purchased_loan','preapproval_denied','preapproval_approved_not_accepted'),
	`actionTakenDate` date,
	`propertyStreet` varchar(200),
	`propertyCity` varchar(100),
	`propertyState` varchar(2),
	`propertyZip` varchar(10),
	`propertyCounty` varchar(100),
	`censusTract` varchar(20),
	`propertyValue` decimal(15,2),
	`totalUnits` int,
	`multifamilyAffordableUnits` int,
	`applicantEthnicity` json,
	`coapplicantEthnicity` json,
	`applicantRace` json,
	`coapplicantRace` json,
	`applicantSex` enum('male','female','not_provided','not_applicable','no_coapplicant'),
	`coapplicantSex` enum('male','female','not_provided','not_applicable','no_coapplicant'),
	`applicantAge` int,
	`coapplicantAge` int,
	`applicantAgeAbove62` boolean,
	`coapplicantAgeAbove62` boolean,
	`applicantIncome` int,
	`purchaserType` enum('not_sold','fannie_mae','ginnie_mae','freddie_mac','farmer_mac','private_securitization','commercial_bank','life_insurance','affiliate','other'),
	`rateSpread` decimal(5,3),
	`hoepaStatus` enum('high_cost','not_high_cost','not_applicable'),
	`lienStatus` enum('first_lien','second_lien'),
	`creditScoreApplicant` int,
	`creditScoreCoapplicant` int,
	`creditScoreModel` enum('equifax_beacon_5','experian_fair_isaac','fico_classic_04','fico_classic_98','vantagescore_2','vantagescore_3','more_than_one_model','other','not_applicable'),
	`denialReasons` json,
	`totalLoanCosts` decimal(15,2),
	`totalPointsFees` decimal(15,2),
	`originationCharges` decimal(15,2),
	`discountPoints` decimal(5,3),
	`lenderCredits` decimal(15,2),
	`interestRate` decimal(6,4),
	`prepaymentPenaltyTerm` int,
	`dtiRatio` decimal(5,2),
	`cltvRatio` decimal(5,2),
	`loanTerm` int,
	`introductoryRatePeriod` int,
	`balloonPayment` boolean,
	`interestOnly` boolean,
	`negativeAmortization` boolean,
	`otherNonAmortizing` boolean,
	`submissionOfApplication` enum('directly_to_institution','not_directly','not_applicable'),
	`initiallyPayableToInstitution` boolean,
	`nmlsId` varchar(20),
	`ausSystem` json,
	`reverseMortgage` boolean,
	`openEndLoc` boolean,
	`businessOrCommercialPurpose` boolean,
	`manufacturedHomeSecuredPropertyType` enum('manufactured_home_and_land','manufactured_home_only','not_applicable'),
	`manufacturedHomeLandPropertyInterest` enum('direct_ownership','indirect_ownership','paid_leasehold','unpaid_leasehold','not_applicable'),
	`internalNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `hmda_data_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hmda_export_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`filingYear` int NOT NULL,
	`recordCount` int NOT NULL DEFAULT 0,
	`exportFormat` enum('csv','pipe') NOT NULL DEFAULT 'pipe',
	`exportedAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	CONSTRAINT `hmda_export_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hmda_review_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`hmdaDataId` int NOT NULL,
	`reviewStatus` enum('pending','reviewed','needs_correction','approved') NOT NULL DEFAULT 'pending',
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `hmda_review_log_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_hrl_unique` UNIQUE(`tenantId`,`hmdaDataId`)
);
--> statement-breakpoint
CREATE TABLE `hmda_validation_snapshots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`filingYear` int NOT NULL,
	`snapshotDate` timestamp NOT NULL,
	`totalRecords` int NOT NULL DEFAULT 0,
	`validRecords` int NOT NULL DEFAULT 0,
	`invalidRecords` int NOT NULL DEFAULT 0,
	`avgCompleteness` decimal(5,2) NOT NULL DEFAULT '0',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hmda_validation_snapshots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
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
CREATE TABLE `intake_form_export_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`formId` int NOT NULL,
	`tenantId` int NOT NULL,
	`cadence` varchar(16) NOT NULL DEFAULT 'weekly',
	`lastRunAt` timestamp,
	`paused` boolean NOT NULL DEFAULT false,
	`pauseUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intake_form_export_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intake_form_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`formId` int NOT NULL,
	`leadId` int,
	`tenantId` int NOT NULL,
	`answers` json NOT NULL,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	CONSTRAINT `intake_form_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integration_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`integrationKey` varchar(100) NOT NULL,
	`encryptedValue` text,
	`config` json,
	`isEnabled` boolean NOT NULL DEFAULT false,
	`lastTestedAt` timestamp,
	`testStatus` enum('untested','success','failed') NOT NULL DEFAULT 'untested',
	`testMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `integration_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_integration_tenant_key` UNIQUE(`tenantId`,`integrationKey`)
);
--> statement-breakpoint
CREATE TABLE `investor_access_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`investorEmail` varchar(320) NOT NULL,
	`investorName` varchar(300),
	`ipAddress` varchar(45),
	`userAgent` varchar(500),
	`sessionToken` varchar(120),
	`loggedInAt` bigint NOT NULL,
	CONSTRAINT `investor_access_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`docType` enum('government_id','accreditation','tax_id','void_cheque','bank_statement','other') NOT NULL,
	`fileName` varchar(500) NOT NULL,
	`fileUrl` varchar(1000) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`mimeType` varchar(100),
	`fileSizeBytes` int,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`reviewNotes` text,
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_fund_notification_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`fundId` int NOT NULL,
	`notifyDistributions` boolean NOT NULL DEFAULT true,
	`notifyCapitalCalls` boolean NOT NULL DEFAULT true,
	`notifyNavUpdates` boolean NOT NULL DEFAULT false,
	`snoozedUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_fund_notification_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_fund_notif_prefs_unique` UNIQUE(`investorId`,`fundId`)
);
--> statement-breakpoint
CREATE TABLE `investor_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`loanId` int,
	`eventType` enum('loan_funded','loan_paid_off','loan_default','distribution_paid','capital_call_issued') NOT NULL,
	`subject` varchar(500) NOT NULL,
	`sentTo` varchar(320) NOT NULL,
	`status` enum('sent','failed','skipped') NOT NULL DEFAULT 'sent',
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`readAt` timestamp,
	CONSTRAINT `investor_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_otp_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`email` varchar(255) NOT NULL,
	`code` varchar(10) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`attempts` int NOT NULL DEFAULT 0,
	`lockedUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_otp_codes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_passkeys` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`credentialId` varchar(512) NOT NULL,
	`publicKey` text NOT NULL,
	`counter` int NOT NULL DEFAULT 0,
	`deviceLabel` varchar(128) NOT NULL DEFAULT 'Passkey',
	`aaguid` varchar(64),
	`transports` varchar(128),
	`lastUsedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_passkeys_id` PRIMARY KEY(`id`),
	CONSTRAINT `investor_passkeys_credentialId_unique` UNIQUE(`credentialId`)
);
--> statement-breakpoint
CREATE TABLE `investor_push_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`investorId` int NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` text NOT NULL,
	`notifyDistributions` boolean NOT NULL DEFAULT true,
	`notifyCapitalCalls` boolean NOT NULL DEFAULT true,
	`notifyNavUpdates` boolean NOT NULL DEFAULT false,
	`quietHoursEnabled` tinyint NOT NULL DEFAULT 0,
	`quietHoursStart` int NOT NULL DEFAULT 22,
	`quietHoursEnd` int NOT NULL DEFAULT 8,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_push_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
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
CREATE TABLE `investor_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `investor_sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `investor_statement_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`fromDate` varchar(32) NOT NULL,
	`toDate` varchar(32) NOT NULL,
	`s3Url` text NOT NULL,
	`s3Key` varchar(512) NOT NULL,
	`filename` varchar(255) NOT NULL,
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_statement_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`fundId` int NOT NULL,
	`committedAmount` decimal(15,2) NOT NULL,
	`fundedAmount` decimal(15,2) NOT NULL DEFAULT '0.00',
	`unitsOwned` decimal(15,6) NOT NULL DEFAULT '0.000000',
	`ownershipPct` decimal(8,6) NOT NULL DEFAULT '0.000000',
	`status` enum('pending','active','redeemed','cancelled') NOT NULL DEFAULT 'pending',
	`subscriptionDate` timestamp NOT NULL,
	`fundedDate` timestamp,
	`redemptionDate` timestamp,
	`dripEnabled` boolean NOT NULL DEFAULT false,
	`preferredReturnRate` decimal(5,4),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investor_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investor_webauthn_challenges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`challenge` varchar(256) NOT NULL,
	`type` varchar(16) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_webauthn_challenges_id` PRIMARY KEY(`id`),
	CONSTRAINT `investor_webauthn_challenges_challenge_unique` UNIQUE(`challenge`)
);
--> statement-breakpoint
CREATE TABLE `investors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`name` varchar(255) NOT NULL,
	`email` varchar(320) NOT NULL,
	`phone` varchar(30),
	`investorType` enum('individual','joint','corporate','trust','ira','pension') NOT NULL DEFAULT 'individual',
	`accreditedStatus` enum('accredited','non_accredited','pending_review','expired') NOT NULL DEFAULT 'pending_review',
	`kycStatus` enum('pending','approved','rejected','expired') NOT NULL DEFAULT 'pending',
	`kycApprovedAt` timestamp,
	`kycExpiresAt` timestamp,
	`taxId` varchar(20),
	`taxCountry` enum('US','CA','other') NOT NULL DEFAULT 'US',
	`withholdingRate` decimal(5,4) DEFAULT '0.0000',
	`bankName` varchar(255),
	`bankAccountNumber` varchar(50),
	`bankRoutingNumber` varchar(20),
	`address` text,
	`notes` text,
	`statusEmailsOptOut` boolean NOT NULL DEFAULT false,
	`notifLoanFunded` boolean NOT NULL DEFAULT true,
	`notifLoanPaidOff` boolean NOT NULL DEFAULT true,
	`notifLoanDefault` boolean NOT NULL DEFAULT true,
	`notificationSoundEnabled` boolean NOT NULL DEFAULT true,
	`notificationSoundType` varchar(50) NOT NULL DEFAULT 'default',
	`status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `investors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kyc_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`verificationId` int NOT NULL,
	`documentType` enum('id_front','id_back','passport','drivers_license','selfie','liveness_video','proof_of_address','other') NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileName` varchar(300),
	`mimeType` varchar(100),
	`fileSizeBytes` int,
	`status` enum('pending','processing','passed','failed','review') NOT NULL DEFAULT 'pending',
	`confidenceScore` int,
	`extractedData` text,
	`failureReason` text,
	`livenessScore` int,
	`livenessCheckId` varchar(200),
	`uploadedBy` int NOT NULL,
	`reviewedBy` int,
	`reviewNotes` text,
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `kyc_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kyc_verifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`subjectType` enum('borrower','co_borrower','guarantor','entity') NOT NULL DEFAULT 'borrower',
	`subjectName` varchar(200) NOT NULL,
	`subjectEmail` varchar(200),
	`subjectPhone` varchar(30),
	`subjectDob` varchar(20),
	`subjectSsnLast4` varchar(4),
	`subjectAddress` text,
	`provider` enum('persona','manual','jumio','onfido') NOT NULL DEFAULT 'persona',
	`providerInquiryId` varchar(200),
	`providerSessionToken` text,
	`providerReportUrl` text,
	`status` enum('pending','in_progress','approved','declined','needs_review','expired') NOT NULL DEFAULT 'pending',
	`riskLevel` enum('low','medium','high','unknown') DEFAULT 'unknown',
	`watchlistHit` boolean NOT NULL DEFAULT false,
	`idVerified` boolean NOT NULL DEFAULT false,
	`selfieVerified` boolean NOT NULL DEFAULT false,
	`addressVerified` boolean NOT NULL DEFAULT false,
	`checksDetail` text,
	`declineReasons` text,
	`initiatedBy` int NOT NULL,
	`reviewedBy` int,
	`reviewNotes` text,
	`expiresAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `kyc_verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lead_activities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`leadId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userEmail` varchar(320),
	`userName` varchar(200),
	`activityType` enum('status_change','note_added','call','email_sent','email_received','meeting','assigned','converted','document_uploaded','system') NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lead_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lead_import_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`filename` varchar(255) NOT NULL DEFAULT '',
	`importedCount` int NOT NULL DEFAULT 0,
	`failedCount` int NOT NULL DEFAULT 0,
	`errors` text,
	`rawRows` longtext,
	`failedRows` longtext,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lead_import_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lead_intake_form_fields` (
	`id` int AUTO_INCREMENT NOT NULL,
	`formId` int NOT NULL,
	`fieldType` enum('text','email','phone','number','select','textarea','checkbox','date') NOT NULL,
	`label` varchar(255) NOT NULL,
	`placeholder` varchar(255),
	`helpText` varchar(500),
	`required` boolean NOT NULL DEFAULT false,
	`options` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lead_intake_form_fields_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lead_intake_forms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`description` text,
	`isPublished` boolean NOT NULL DEFAULT false,
	`submitButtonLabel` varchar(100) DEFAULT 'Submit Application',
	`successMessage` text,
	`publicToken` varchar(64),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lead_intake_forms_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_lif_tenant_slug` UNIQUE(`tenantId`,`slug`),
	CONSTRAINT `uq_lif_publicToken` UNIQUE(`publicToken`)
);
--> statement-breakpoint
CREATE TABLE `lead_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`leadId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`userEmail` varchar(320),
	`userName` varchar(200),
	`content` text NOT NULL,
	`isPinned` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lead_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`assignedTo` int,
	`firstName` varchar(100) NOT NULL,
	`lastName` varchar(100) NOT NULL,
	`email` varchar(320),
	`phone` varchar(30),
	`companyName` varchar(200),
	`loanPurpose` varchar(100),
	`productType` enum('bridge','construction','rehab','commercial'),
	`requestedAmount` decimal(15,2),
	`propertyAddress` text,
	`propertyType` varchar(100),
	`propertyValue` decimal(15,2),
	`ltv` decimal(5,2),
	`creditScore` int,
	`source` enum('website','referral','broker','direct','social','email_campaign','phone','other') NOT NULL DEFAULT 'website',
	`referredBy` varchar(200),
	`status` enum('new','contacted','qualified','proposal_sent','negotiating','converted','lost','duplicate') NOT NULL DEFAULT 'new',
	`priority` enum('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
	`tags` json,
	`notes` text,
	`lostReason` varchar(255),
	`convertedDealId` int,
	`qualScore` tinyint,
	`qualScoredAt` timestamp,
	`lastContactedAt` timestamp,
	`followUpAt` timestamp,
	`convertedAt` timestamp,
	`smsConsentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	CONSTRAINT `leads_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lender_notification_digest_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`digestFrequency` enum('daily','weekly','disabled') NOT NULL DEFAULT 'disabled',
	`quietHoursEnabled` tinyint NOT NULL DEFAULT 0,
	`quietHoursStart` int NOT NULL DEFAULT 22,
	`quietHoursEnd` int NOT NULL DEFAULT 8,
	`linkExpiryDays` int,
	`hmdaEmailFrequency` enum('daily','weekly','off') NOT NULL DEFAULT 'off',
	`lastDigestSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lender_notification_digest_prefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_digest_prefs_unique` UNIQUE(`userId`,`tenantId`)
);
--> statement-breakpoint
CREATE TABLE `lender_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int NOT NULL,
	`type` varchar(64) NOT NULL,
	`title` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`url` varchar(512),
	`readAt` timestamp,
	`isRead` boolean NOT NULL DEFAULT false,
	`isArchived` boolean NOT NULL DEFAULT false,
	`priority` varchar(16) DEFAULT 'normal',
	`snoozeUntil` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lender_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lender_push_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` varchar(512) NOT NULL,
	`notifyNewDeals` tinyint NOT NULL DEFAULT 1,
	`notifyLoanPayments` tinyint NOT NULL DEFAULT 1,
	`notifyCapitalCallFunded` tinyint NOT NULL DEFAULT 1,
	`notifyDocUploads` tinyint NOT NULL DEFAULT 0,
	`quietHoursEnabled` tinyint NOT NULL DEFAULT 0,
	`quietHoursStart` int NOT NULL DEFAULT 22,
	`quietHoursEnd` int NOT NULL DEFAULT 8,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lender_push_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loan_fees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`feeType` enum('late_fee','nsf_fee','modification_fee','extension_fee','prepayment_penalty','other') NOT NULL,
	`description` varchar(255) NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`assessedDate` timestamp NOT NULL,
	`dueDate` timestamp,
	`status` enum('outstanding','paid','waived','partial') NOT NULL DEFAULT 'outstanding',
	`paidAmount` decimal(10,2) DEFAULT '0.00',
	`paidDate` timestamp,
	`waivedAmount` decimal(10,2) DEFAULT '0.00',
	`waivedDate` timestamp,
	`waivedBy` int,
	`waivedReason` text,
	`assessedBy` int,
	`transactionId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_fees_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loan_modifications` (
	`id` varchar(36) NOT NULL,
	`loanId` varchar(36) NOT NULL,
	`tenantId` varchar(36) NOT NULL,
	`modificationType` enum('rate_change','term_extension','payment_modification','forbearance','deferment','refinance','restructure') NOT NULL,
	`status` enum('draft','pending_approval','approved','rejected','active','completed','cancelled') NOT NULL DEFAULT 'draft',
	`fieldName` varchar(100) NOT NULL DEFAULT '',
	`oldValue` text,
	`newValue` text,
	`effectiveDate` date NOT NULL,
	`forbearanceEndDate` timestamp,
	`reason` text,
	`requestedBy` varchar(255) NOT NULL DEFAULT '',
	`approvedBy` varchar(255),
	`approvedAt` timestamp,
	`rejectionReason` text,
	`expiresAt` timestamp,
	`autoRejectedAt` timestamp,
	`pdfUrl` text,
	`pdfGeneratedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_modifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loan_products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(100) NOT NULL,
	`code` varchar(40) NOT NULL,
	`category` enum('bridge','construction','rehab','commercial','residential','mezzanine','other') NOT NULL DEFAULT 'other',
	`description` text,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`defaultRate` decimal(5,3),
	`minRate` decimal(5,3),
	`maxRate` decimal(5,3),
	`defaultTermMonths` int,
	`minTermMonths` int,
	`maxTermMonths` int,
	`defaultAmortizationMonths` int,
	`paymentType` enum('interest_only','amortizing','balloon') DEFAULT 'interest_only',
	`maxLtv` decimal(5,2),
	`minLoanAmount` decimal(15,2),
	`maxLoanAmount` decimal(15,2),
	`originationFeeDefault` decimal(5,3),
	`processingFeeDefault` decimal(10,2),
	`customFields` json,
	`notes` text,
	`sortOrder` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_products_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_loan_products_tenant_code` UNIQUE(`tenantId`,`code`)
);
--> statement-breakpoint
CREATE TABLE `loan_risk_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`riskScore` tinyint NOT NULL,
	`scoredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `loan_risk_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loan_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`periodNumber` int NOT NULL,
	`dueDate` timestamp NOT NULL,
	`openingBalance` decimal(15,2) NOT NULL,
	`principalDue` decimal(15,2) NOT NULL,
	`interestDue` decimal(15,2) NOT NULL,
	`totalDue` decimal(15,2) NOT NULL,
	`closingBalance` decimal(15,2) NOT NULL,
	`status` enum('upcoming','due','paid','partial','late','missed') NOT NULL DEFAULT 'upcoming',
	`paidDate` timestamp,
	`paidAmount` decimal(15,2),
	`paidPrincipal` decimal(15,2),
	`paidInterest` decimal(15,2),
	`lateFeeAssessed` decimal(10,2),
	`lateFeeWaived` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_schedule_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loan_tranches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`trancheLabel` varchar(10) NOT NULL,
	`priority` int NOT NULL DEFAULT 1,
	`principalAmount` decimal(15,2) NOT NULL,
	`interestRate` decimal(7,4) NOT NULL,
	`paymentType` varchar(20) NOT NULL DEFAULT 'interest_only',
	`ltvCap` decimal(7,4),
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loan_tranches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `loans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`tenantId` int NOT NULL,
	`loanNumber` varchar(50) NOT NULL,
	`borrowerFirstName` varchar(100) NOT NULL,
	`borrowerLastName` varchar(100) NOT NULL,
	`borrowerEmail` varchar(320),
	`borrowerPhone` varchar(30),
	`productType` varchar(100) NOT NULL DEFAULT 'bridge',
	`paymentType` enum('interest_only','amortizing','balloon') NOT NULL DEFAULT 'interest_only',
	`originalPrincipal` decimal(15,2) NOT NULL,
	`currentPrincipal` decimal(15,2) NOT NULL,
	`interestRate` decimal(6,4) NOT NULL,
	`termMonths` int NOT NULL,
	`amortizationMonths` int,
	`paymentFrequency` enum('monthly','quarterly','semi_annual','annual') NOT NULL DEFAULT 'monthly',
	`currency` enum('USD','CAD') NOT NULL DEFAULT 'USD',
	`jurisdiction` varchar(10),
	`fundedDate` timestamp NOT NULL,
	`firstPaymentDate` timestamp NOT NULL,
	`maturityDate` timestamp NOT NULL,
	`lastPaymentDate` timestamp,
	`paidOffDate` timestamp,
	`accruedInterest` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalInterestPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalPrincipalPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`totalFeesPaid` decimal(15,2) NOT NULL DEFAULT '0.00',
	`reserveBalance` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('active','delinquent','default','paid_off','foreclosure','charged_off') NOT NULL DEFAULT 'active',
	`daysDelinquent` int NOT NULL DEFAULT 0,
	`lastPaymentAmount` decimal(15,2),
	`nextPaymentDate` timestamp,
	`nextPaymentAmount` decimal(15,2),
	`prepaymentPenalty` boolean NOT NULL DEFAULT false,
	`prepaymentMonths` int,
	`constructionBudget` decimal(15,2),
	`numberOfDraws` int,
	`holdbackBalance` decimal(15,2),
	`assignedSV` int,
	`autoPayEnabled` boolean NOT NULL DEFAULT false,
	`autoPayMandateId` int,
	`nsfCountThisYear` int NOT NULL DEFAULT 0,
	`smsOptedOut` boolean NOT NULL DEFAULT false,
	`smsOptedOutAt` timestamp,
	`riskScore` tinyint,
	`riskScoredAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `loans_id` PRIMARY KEY(`id`),
	CONSTRAINT `loans_dealId_unique` UNIQUE(`dealId`)
);
--> statement-breakpoint
CREATE TABLE `mentorship_feedback` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`feedbackType` enum('mentor_to_mentee','mentee_to_mentor','manager_review') NOT NULL,
	`rating` int NOT NULL,
	`comments` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mentorship_feedback_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mentorship_programs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`mentorId` int NOT NULL,
	`menteeId` int NOT NULL,
	`status` enum('active','completed','paused','cancelled') DEFAULT 'active',
	`focusArea` varchar(255),
	`startDate` timestamp NOT NULL DEFAULT (now()),
	`endDate` timestamp,
	`expectedDuration` int,
	`knowledgeTransferScore` decimal(5,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `mentorship_programs_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_mentorship_unique` UNIQUE(`tenantId`,`mentorId`,`menteeId`)
);
--> statement-breakpoint
CREATE TABLE `mentorship_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`programId` int NOT NULL,
	`sessionDate` timestamp NOT NULL,
	`duration` int NOT NULL,
	`topic` varchar(255) NOT NULL,
	`notes` text,
	`knowledgeTransferScore` decimal(5,2),
	`reminderSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `mentorship_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `modification_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`modificationId` varchar(36) NOT NULL,
	`tenantId` int NOT NULL,
	`fieldName` varchar(100) NOT NULL,
	`oldValue` text NOT NULL,
	`newValue` text NOT NULL,
	`changedBy` varchar(255) NOT NULL,
	`changedAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	CONSTRAINT `modification_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_audit_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`envelopeId` int NOT NULL,
	`signerId` int,
	`tenantId` int NOT NULL,
	`eventType` enum('envelope_created','envelope_sent','signer_viewed','signer_signed','signer_declined','field_completed','envelope_completed','envelope_voided','certificate_generated','audit_trail_exported','reminder_sent','document_uploaded','signer_added','envelope_expired','otp_sent','otp_verified','otp_failed') NOT NULL,
	`description` text,
	`ipAddress` varchar(64),
	`userAgent` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `native_audit_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_envelopes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`title` varchar(500) NOT NULL,
	`message` text,
	`status` enum('draft','sent','in_progress','completed','voided','expired') NOT NULL DEFAULT 'draft',
	`routingMode` enum('all_at_once','sequential') NOT NULL DEFAULT 'all_at_once',
	`signingToken` varchar(128) NOT NULL,
	`certificateUrl` text,
	`documentUrls` json NOT NULL,
	`sentAt` timestamp,
	`expiresAt` timestamp,
	`completedAt` timestamp,
	`voidedAt` timestamp,
	`voidReason` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `native_envelopes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_signature_fields` (
	`id` int AUTO_INCREMENT NOT NULL,
	`envelopeId` int NOT NULL,
	`signerId` int,
	`tenantId` int NOT NULL,
	`fieldType` enum('signature','initials','date','text','checkbox') NOT NULL,
	`pageNumber` int NOT NULL DEFAULT 1,
	`xPos` decimal(7,4) NOT NULL,
	`yPos` decimal(7,4) NOT NULL,
	`width` decimal(7,4) NOT NULL,
	`height` decimal(7,4) NOT NULL,
	`value` text,
	`required` boolean NOT NULL DEFAULT true,
	`label` varchar(255),
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `native_signature_fields_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `native_signers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`envelopeId` int NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`phoneNumber` varchar(30),
	`role` varchar(100) NOT NULL DEFAULT 'signer',
	`signingOrder` int NOT NULL DEFAULT 1,
	`status` enum('pending','sent','viewed','signed','declined') NOT NULL DEFAULT 'pending',
	`signerToken` varchar(128) NOT NULL,
	`signatureDataUrl` text,
	`initialsDataUrl` text,
	`lastReminderAt` timestamp,
	`signedAt` timestamp,
	`declinedAt` timestamp,
	`declineReason` text,
	`verificationMethod` enum('none','email_otp','sms_otp') NOT NULL DEFAULT 'none',
	`otpCode` varchar(10),
	`otpExpiresAt` timestamp,
	`otpAttempts` int NOT NULL DEFAULT 0,
	`otpLockedUntil` timestamp,
	`otpResendAfter` timestamp,
	`ipAddress` varchar(64),
	`userAgent` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `native_signers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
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
CREATE TABLE `nsf_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`achPaymentId` int,
	`paymentTransactionId` int,
	`stripePaymentIntentId` varchar(255),
	`amount` decimal(12,2) NOT NULL,
	`failureReason` varchar(255),
	`stripeFailureCode` varchar(100),
	`status` enum('pending','fee_assessed','re_presented','resolved','waived','charged_off') NOT NULL DEFAULT 'pending',
	`feeAmount` decimal(10,2) NOT NULL DEFAULT '0.00',
	`feeWaived` boolean NOT NULL DEFAULT false,
	`feeWaivedBy` int,
	`feeWaivedAt` timestamp,
	`feeWaivedReason` text,
	`representAttempt` int NOT NULL DEFAULT 0,
	`rePresentAt` timestamp,
	`rePresentedAt` timestamp,
	`resolvedAt` timestamp,
	`occurredAt` timestamp NOT NULL DEFAULT (now()),
	`notificationSentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `nsf_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `nsf_letters` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`nsfEventId` int NOT NULL,
	`loanId` int NOT NULL,
	`letterType` enum('initial_nsf','re_presentation','final_demand') NOT NULL,
	`s3Key` varchar(500),
	`s3Url` varchar(1000),
	`emailedTo` varchar(255),
	`emailedAt` timestamp,
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `nsf_letters_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `onboarding_stats` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int,
	`userId` int,
	`tourName` varchar(100) NOT NULL,
	`sessionsStarted` int NOT NULL DEFAULT 0,
	`sessionsCompleted` int NOT NULL DEFAULT 0,
	`sessionsSkipped` int NOT NULL DEFAULT 0,
	`stepDropOff` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `onboarding_stats_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `partial_paydown_distributions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`paydownId` int NOT NULL,
	`investorName` varchar(255) NOT NULL,
	`investorId` int,
	`syndicationParticipantId` int,
	`investorSubscriptionId` int,
	`participationPct` decimal(8,4) NOT NULL,
	`distributionAmount` decimal(15,2) NOT NULL,
	`principalReturn` decimal(15,2) NOT NULL,
	`interestReturn` decimal(15,2) NOT NULL DEFAULT '0.00',
	`newPositionBalance` decimal(15,2) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`paidAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `partial_paydown_distributions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `partial_paydowns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`paydownAmount` decimal(15,2) NOT NULL,
	`principalReduction` decimal(15,2) NOT NULL,
	`interestApplied` decimal(15,2) NOT NULL DEFAULT '0.00',
	`feesApplied` decimal(15,2) NOT NULL DEFAULT '0.00',
	`newPrincipalBalance` decimal(15,2) NOT NULL,
	`paydownDate` date NOT NULL,
	`source` varchar(50) NOT NULL DEFAULT 'manual',
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`distributionMethod` varchar(30) NOT NULL DEFAULT 'pro_rata',
	`distributedAt` timestamp,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `partial_paydowns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_ledger` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`transactionId` int,
	`entryType` enum('payment_received','interest_accrual','principal_reduction','fee_assessed','fee_paid','fee_waived','nsf_fee','late_fee','reversal','payoff','advance','adjustment') NOT NULL,
	`debit` decimal(15,2) NOT NULL DEFAULT '0.00',
	`credit` decimal(15,2) NOT NULL DEFAULT '0.00',
	`runningBalance` decimal(15,2) NOT NULL,
	`description` varchar(500) NOT NULL,
	`entryDate` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`loanId` int NOT NULL,
	`tenantId` int NOT NULL,
	`transactionType` enum('payment','extra_principal','fee_payment','nsf_return','reversal','payoff','advance','adjustment') NOT NULL,
	`paymentMethod` enum('ach','check','wire','card','cash','internal') NOT NULL,
	`amount` decimal(15,2) NOT NULL,
	`paymentDate` timestamp NOT NULL,
	`effectiveDate` timestamp NOT NULL,
	`allocatedPrincipal` decimal(15,2) NOT NULL DEFAULT '0.00',
	`allocatedInterest` decimal(15,2) NOT NULL DEFAULT '0.00',
	`allocatedFees` decimal(15,2) NOT NULL DEFAULT '0.00',
	`allocatedEscrow` decimal(15,2) NOT NULL DEFAULT '0.00',
	`unallocated` decimal(15,2) NOT NULL DEFAULT '0.00',
	`status` enum('pending','posted','reversed','returned','voided') NOT NULL DEFAULT 'pending',
	`referenceNumber` varchar(100),
	`checkNumber` varchar(50),
	`bankAccount` varchar(50),
	`reversedById` int,
	`reversalReason` text,
	`reversedAt` timestamp,
	`nsfFeeAssessed` decimal(10,2),
	`nsfReturnDate` timestamp,
	`notes` text,
	`postedBy` int,
	`scheduleId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payment_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_vault` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`stripeCustomerId` varchar(64) NOT NULL,
	`stripePaymentMethodId` varchar(64) NOT NULL,
	`label` varchar(128),
	`methodType` enum('card','us_bank_account') NOT NULL DEFAULT 'card',
	`isDefault` boolean NOT NULL DEFAULT false,
	`borrowerEmail` varchar(255),
	`borrowerName` varchar(255),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payment_vault_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payoff_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`requestedBy` int,
	`status` enum('pending','quoted','accepted','cancelled','completed') NOT NULL DEFAULT 'pending',
	`requestedPayoffDate` timestamp NOT NULL,
	`payoffAmount` decimal(15,2),
	`principalBalance` decimal(15,2),
	`accruedInterest` decimal(15,2),
	`outstandingFees` decimal(15,2),
	`perDiem` decimal(10,4),
	`notes` text,
	`completedAt` timestamp,
	`letterUrl` varchar(1024),
	`letterEmailedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payoff_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payroll_webhook_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`batchId` int,
	`provider` enum('adp','guidepoint','bamboohr','rippling','manual') NOT NULL,
	`externalTransactionId` varchar(255),
	`eventType` varchar(100) NOT NULL,
	`status` enum('received','processed','failed','pending') NOT NULL DEFAULT 'received',
	`payload` text,
	`errorMessage` text,
	`processedAt` timestamp,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	`retryCount` int NOT NULL DEFAULT 0,
	`lastRetriedAt` timestamp,
	CONSTRAINT `payroll_webhook_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payroll_webhook_secrets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`provider` enum('adp','guidepoint','bamboohr','rippling','manual') NOT NULL,
	`secret` varchar(512) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`description` varchar(255),
	`lastUsedAt` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payroll_webhook_secrets_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_pws_tenant_provider` UNIQUE(`tenantId`,`provider`)
);
--> statement-breakpoint
CREATE TABLE `performance_analytics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`officerId` int NOT NULL,
	`metricType` enum('approval_speed','quality_score','bonus_earned','error_rate','rework_count') NOT NULL,
	`baseline` decimal(10,2) NOT NULL,
	`current` decimal(10,2) NOT NULL,
	`trend` decimal(5,2),
	`interventionType` enum('training','mentorship','coaching','process_review','none') DEFAULT 'none',
	`interventionStatus` enum('recommended','active','completed','declined') DEFAULT 'recommended',
	`predictedImprovement` decimal(5,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `performance_analytics_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_analytics_unique` UNIQUE(`tenantId`,`officerId`,`metricType`)
);
--> statement-breakpoint
CREATE TABLE `permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(150) NOT NULL,
	`code` varchar(100) NOT NULL,
	`module` varchar(50) NOT NULL,
	`action` enum('read','create','update','delete','execute','approve') NOT NULL,
	`description` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permissions_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `plaid_accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`plaidItemId` int NOT NULL,
	`tenantId` int NOT NULL,
	`plaidAccountId` varchar(200) NOT NULL,
	`name` varchar(200) NOT NULL,
	`officialName` varchar(200),
	`mask` varchar(10),
	`type` enum('depository','credit','loan','investment','other') NOT NULL,
	`subtype` varchar(100),
	`balanceCurrent` int,
	`balanceAvailable` int,
	`balanceLimit` int,
	`isoCurrencyCode` varchar(10) DEFAULT 'USD',
	`verificationStatus` enum('pending','verified','failed','manually_verified') DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `plaid_accounts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `plaid_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`borrowerName` varchar(200),
	`borrowerEmail` varchar(200),
	`accessToken` text,
	`itemId` varchar(200),
	`institutionId` varchar(100),
	`institutionName` varchar(200),
	`status` enum('pending','active','error','disconnected') NOT NULL DEFAULT 'pending',
	`consentExpiresAt` timestamp,
	`lastRefreshed` timestamp,
	`errorCode` varchar(100),
	`errorMessage` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `plaid_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `plaid_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`plaidAccountId` int NOT NULL,
	`tenantId` int NOT NULL,
	`plaidTransactionId` varchar(200) NOT NULL,
	`name` varchar(500) NOT NULL,
	`merchantName` varchar(300),
	`amountCents` int NOT NULL,
	`isoCurrencyCode` varchar(10) DEFAULT 'USD',
	`date` varchar(20) NOT NULL,
	`pending` boolean NOT NULL DEFAULT false,
	`category` varchar(200),
	`categoryId` varchar(100),
	`paymentChannel` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `plaid_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `plan_module_change_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planId` int NOT NULL,
	`changedByUserId` int NOT NULL,
	`moduleName` varchar(100) NOT NULL,
	`fromValue` tinyint NOT NULL,
	`toValue` tinyint NOT NULL,
	`changedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `plan_module_change_log_id` PRIMARY KEY(`id`)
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
CREATE TABLE `pos_audit_log` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` bigint NOT NULL,
	`action` varchar(40) NOT NULL,
	`fromStage` varchar(60),
	`toStage` varchar(60),
	`actorId` int NOT NULL,
	`actorName` varchar(200),
	`actorRole` varchar(20) NOT NULL DEFAULT 'admin',
	`documentGenerated` varchar(100),
	`documentUrl` text,
	`notes` text,
	`occurredAt` bigint NOT NULL,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `pos_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_case_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`content` text NOT NULL,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_case_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`caseType` varchar(30) NOT NULL DEFAULT 'power_of_sale',
	`stage` varchar(50) NOT NULL DEFAULT 'notice_of_default',
	`jurisdiction` varchar(10) NOT NULL DEFAULT 'CA',
	`province` varchar(50),
	`state` varchar(50),
	`assignedLawyerName` varchar(255),
	`assignedLawyerEmail` varchar(320),
	`assignedLawyerPhone` varchar(30),
	`lawFirm` varchar(255),
	`noticeOfDefaultDate` date,
	`redemptionPeriodDays` int DEFAULT 35,
	`redemptionDeadline` date,
	`saleDate` date,
	`salePrice` decimal(15,2),
	`estimatedRecovery` decimal(15,2),
	`totalOutstanding` decimal(15,2),
	`legalCosts` decimal(15,2) DEFAULT '0.00',
	`netRecovery` decimal(15,2),
	`outcome` varchar(30),
	`notes` text,
	`assignedTo` int,
	`stageEnteredAt` bigint,
	`slaConfigJson` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pos_cases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`docType` varchar(50) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` varchar(500),
	`uploadedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_milestones` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`milestone` varchar(100) NOT NULL,
	`completedDate` date NOT NULL,
	`completedBy` int,
	`notes` text,
	`documentUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_milestones_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_sla_escalation_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`branchManagerEmail` varchar(320),
	`escalationMultiplier` decimal(4,2) NOT NULL DEFAULT '2.00',
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pos_sla_escalation_config_id` PRIMARY KEY(`id`),
	CONSTRAINT `pos_sla_escalation_config_tenantId_unique` UNIQUE(`tenantId`)
);
--> statement-breakpoint
CREATE TABLE `product_condition_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`conditionType` enum('ptd','ptc','ptp') NOT NULL DEFAULT 'ptd',
	`category` varchar(100),
	`title` varchar(200) NOT NULL,
	`description` text,
	`priority` enum('low','medium','high') DEFAULT 'medium',
	`sortOrder` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `product_condition_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productType` enum('bridge','construction','rehab','commercial') NOT NULL,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`defaultRate` decimal(5,3),
	`minRate` decimal(5,3),
	`maxRate` decimal(5,3),
	`defaultTermMonths` int,
	`minTermMonths` int,
	`maxTermMonths` int,
	`defaultAmortizationMonths` int,
	`maxLtv` decimal(5,2),
	`defaultFees` json,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `product_config_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_product_config_tenant_type` UNIQUE(`tenantId`,`productType`)
);
--> statement-breakpoint
CREATE TABLE `product_document_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`name` varchar(200) NOT NULL,
	`documentType` varchar(100) NOT NULL,
	`category` varchar(100),
	`isRequired` boolean NOT NULL DEFAULT true,
	`notes` text,
	`sortOrder` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `product_document_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_eligibility_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`productCode` varchar(100) NOT NULL,
	`maxLtv` decimal(5,2),
	`minCreditScore` int,
	`minLoanAmount` decimal(15,2),
	`maxLoanAmount` decimal(15,2),
	`minDscr` decimal(5,3),
	`minTermMonths` int,
	`maxTermMonths` int,
	`approvedStates` json,
	`approvedPropertyTypes` json,
	`requireAppraisal` boolean,
	`requireTitleInsurance` boolean,
	`requireHazardInsurance` boolean,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `product_eligibility_rules_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_product_elig_rules_unique` UNIQUE(`tenantId`,`productCode`)
);
--> statement-breakpoint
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
	`updatedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `product_fee_defaults_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `promise_to_pay` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`caseId` int NOT NULL,
	`loanId` int NOT NULL,
	`promisedAmount` decimal(15,2) NOT NULL,
	`promisedDate` date NOT NULL,
	`status` enum('pending','kept','broken','partial') NOT NULL DEFAULT 'pending',
	`actualAmount` decimal(15,2),
	`actualDate` date,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `promise_to_pay_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_account_cache` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(64) NOT NULL,
	`account_id` varchar(64) NOT NULL,
	`name` varchar(255) NOT NULL,
	`account_type` varchar(100),
	`account_sub_type` varchar(100),
	`fully_qualified_name` varchar(512),
	`active` boolean DEFAULT true,
	`fetched_at` bigint NOT NULL,
	CONSTRAINT `qb_account_cache_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_cache_refresh_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(64) NOT NULL,
	`status` varchar(16) NOT NULL,
	`accounts_refreshed` int NOT NULL DEFAULT 0,
	`error_message` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qb_cache_refresh_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_cache_refresh_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(64) NOT NULL,
	`is_enabled` boolean NOT NULL DEFAULT false,
	`cron_hour` int NOT NULL DEFAULT 2,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `qb_cache_refresh_schedule_id` PRIMARY KEY(`id`),
	CONSTRAINT `qb_cache_refresh_schedule_tenant_id_unique` UNIQUE(`tenant_id`)
);
--> statement-breakpoint
CREATE TABLE `qb_field_mapping` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`fieldName` varchar(100) NOT NULL,
	`qbAccountCode` varchar(100) NOT NULL DEFAULT '',
	`qbClassName` varchar(100) NOT NULL DEFAULT '',
	`accountId` varchar(64) DEFAULT '',
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qb_field_mapping_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_integration` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`realmId` varchar(100) NOT NULL,
	`accessToken` text NOT NULL,
	`refreshToken` text NOT NULL,
	`tokenExpiresAt` bigint,
	`isActive` boolean NOT NULL DEFAULT true,
	`lastSyncAt` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qb_integration_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `qb_sync_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`entityType` varchar(50) NOT NULL,
	`entityId` varchar(100) NOT NULL,
	`direction` enum('push','pull') NOT NULL DEFAULT 'push',
	`status` enum('success','error','pending') NOT NULL DEFAULT 'pending',
	`errorMessage` text,
	`syncedAt` bigint NOT NULL,
	CONSTRAINT `qb_sync_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `refresh_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(255) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`isRevoked` boolean NOT NULL DEFAULT false,
	`ipAddress` varchar(45),
	`userAgent` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `refresh_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `refresh_tokens_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`roleId` int NOT NULL,
	`permissionId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `role_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_role_perm_unique` UNIQUE(`roleId`,`permissionId`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int,
	`name` varchar(100) NOT NULL,
	`code` varchar(50) NOT NULL,
	`description` text,
	`isSystem` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`)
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
CREATE TABLE `scheduled_report_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scheduleId` int NOT NULL,
	`tenantId` int NOT NULL,
	`status` enum('success','failure') NOT NULL,
	`recipients` text NOT NULL,
	`rowCount` int DEFAULT 0,
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`acknowledgedAt` timestamp,
	CONSTRAINT `scheduled_report_deliveries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scheduled_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`createdBy` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`reportType` enum('portfolio_summary','origination_trend','pipeline_funnel','lo_performance','fund_performance','delinquency_report','broker_report','construction_draws') NOT NULL,
	`frequency` enum('daily','weekly','monthly','quarterly') NOT NULL,
	`dayOfWeek` int,
	`dayOfMonth` int,
	`recipients` text NOT NULL,
	`format` enum('csv','pdf') NOT NULL DEFAULT 'csv',
	`isActive` boolean NOT NULL DEFAULT true,
	`lastRunAt` timestamp,
	`nextRunAt` timestamp,
	`mutedUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `scheduled_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scorecard_decisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`scorecardId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`recommendation` enum('approve','conditional','decline') NOT NULL,
	`totalScore` decimal(5,2) NOT NULL,
	`maxScore` decimal(5,2) NOT NULL,
	`scorePercent` decimal(5,2) NOT NULL,
	`hardStopTriggered` boolean NOT NULL DEFAULT false,
	`hardStopReason` text,
	`ruleResults` text NOT NULL DEFAULT ('[]'),
	`inputSnapshot` text NOT NULL DEFAULT ('{}'),
	`runBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scorecard_decisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scoring_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`policyId` int,
	`outcome` enum('approve','conditional','decline') NOT NULL,
	`scorePercent` int NOT NULL DEFAULT 0,
	`inputSnapshot` json,
	`ruleResults` json,
	`evaluatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scoring_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sms_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int,
	`dealId` int,
	`automationRuleId` int,
	`to` varchar(30) NOT NULL,
	`body` text NOT NULL,
	`status` enum('sent','failed','opted_out','skipped') NOT NULL DEFAULT 'sent',
	`twilioSid` varchar(64),
	`errorMessage` text,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sms_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stripe_webhook_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`stripeEventId` varchar(100) NOT NULL,
	`eventType` varchar(100) NOT NULL,
	`status` enum('processed','failed','skipped') NOT NULL,
	`livemode` boolean NOT NULL DEFAULT false,
	`summary` text,
	`errorMessage` text,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stripe_webhook_events_id` PRIMARY KEY(`id`)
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
	`stripePriceId` varchar(200) NOT NULL DEFAULT '',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subscription_plans_id` PRIMARY KEY(`id`),
	CONSTRAINT `subscription_plans_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `syndication_activity` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`participantId` int,
	`userId` int,
	`activityType` enum('room_created','participant_invited','participant_committed','participant_funded','participant_declined','participant_withdrawn','participant_removed','status_updated','note_posted','document_shared','room_closed','room_cancelled') NOT NULL,
	`description` text NOT NULL,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `syndication_activity_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `syndication_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`uploadedByUserId` int,
	`fileName` varchar(255) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileSize` int,
	`mimeType` varchar(100),
	`docType` enum('agreement','term_sheet','due_diligence','appraisal','financial','other') NOT NULL DEFAULT 'other',
	`visibleToAll` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `syndication_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `syndication_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`senderUserId` int,
	`senderId` int,
	`senderName` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`content` text,
	`isSystem` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `syndication_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `syndication_participants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`lenderName` varchar(300) NOT NULL,
	`lenderEmail` varchar(300),
	`lenderPhone` varchar(50),
	`lenderType` enum('individual','fund','bank','family_office','other') NOT NULL DEFAULT 'individual',
	`role` enum('lead','co_lender','observer') NOT NULL DEFAULT 'co_lender',
	`participationPct` int NOT NULL,
	`commitmentAmount` int NOT NULL,
	`fundedAmount` int NOT NULL DEFAULT 0,
	`status` enum('invited','reviewing','committed','funded','declined','withdrawn') NOT NULL DEFAULT 'invited',
	`invitedAt` timestamp NOT NULL DEFAULT (now()),
	`committedAt` timestamp,
	`fundedAt` timestamp,
	`declinedAt` timestamp,
	`declineReason` text,
	`lastReminderSentAt` timestamp,
	`blastRepliedAt` timestamp,
	`blast_message_id` varchar(255),
	`notes` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `syndication_participants_id` PRIMARY KEY(`id`)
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
CREATE TABLE `tax_forms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`taxYear` int NOT NULL,
	`formType` varchar(20) NOT NULL,
	`borrowerName` varchar(200) NOT NULL,
	`borrowerTin` varchar(20),
	`borrowerAddress` varchar(500),
	`lenderName` varchar(200) NOT NULL,
	`lenderTin` varchar(20),
	`lenderAddress` varchar(500),
	`mortgageInterestReceived` varchar(20),
	`outstandingPrincipal` varchar(20),
	`originationDate` varchar(20),
	`refundOfOverpaidInterest` varchar(20),
	`mortgageInsurancePremiums` varchar(20),
	`pointsPaid` varchar(20),
	`propertyAddress` varchar(500),
	`interestIncome` varchar(20),
	`earlyWithdrawalPenalty` varchar(20),
	`usSavingsBondInterest` varchar(20),
	`federalIncomeTaxWithheld` varchar(20),
	`status` varchar(20) NOT NULL DEFAULT 'draft',
	`filedAt` timestamp,
	`filedBy` int,
	`totalInterestPaid` varchar(20),
	`totalPrincipalPaid` varchar(20),
	`paymentCount` int,
	`generatedBy` int,
	`correctedFormId` int,
	`correctionReason` text,
	`exportedAt` timestamp,
	`exportFormat` varchar(20),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tax_forms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tenant_addon_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`addon` enum('aiCredit','smsAutomation','compliancePack') NOT NULL,
	`stripeCustomerId` varchar(100) NOT NULL,
	`stripeSubscriptionId` varchar(100) NOT NULL,
	`stripeSessionId` varchar(200),
	`status` enum('active','cancelled','pending') NOT NULL DEFAULT 'pending',
	`cancelAtPeriodEnd` boolean NOT NULL DEFAULT false,
	`cancelAt` timestamp,
	`activatedAt` timestamp,
	`cancelledAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_addon_subscriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_tas_tenant_addon` UNIQUE(`tenantId`,`addon`)
);
--> statement-breakpoint
CREATE TABLE `tenant_invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` int,
	`company_name` varchar(255) NOT NULL,
	`contact_name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`token` varchar(128) NOT NULL,
	`plan_id` int,
	`status` enum('pending','accepted','expired','revoked') NOT NULL DEFAULT 'pending',
	`message` text,
	`expires_at` timestamp NOT NULL,
	`accepted_at` timestamp,
	`created_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tenant_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_invites_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `tenantProducts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`deals` boolean NOT NULL DEFAULT true,
	`loans` boolean NOT NULL DEFAULT true,
	`leads` boolean NOT NULL DEFAULT true,
	`funds` boolean NOT NULL DEFAULT true,
	`investors` boolean NOT NULL DEFAULT true,
	`syndication` boolean NOT NULL DEFAULT true,
	`collections` boolean NOT NULL DEFAULT true,
	`documents` boolean NOT NULL DEFAULT true,
	`reports` boolean NOT NULL DEFAULT true,
	`automation` boolean NOT NULL DEFAULT true,
	`workflowBuilder` boolean NOT NULL DEFAULT true,
	`integrations` boolean NOT NULL DEFAULT true,
	`taxForms` boolean NOT NULL DEFAULT true,
	`investorPortal` boolean NOT NULL DEFAULT true,
	`creditDecisioning` boolean NOT NULL DEFAULT true,
	`userManagement` boolean NOT NULL DEFAULT true,
	`rolesPermissions` boolean NOT NULL DEFAULT true,
	`auditLog` boolean NOT NULL DEFAULT true,
	`drawsAccess` boolean NOT NULL DEFAULT true,
	`escrowAccess` boolean NOT NULL DEFAULT true,
	`copilotAccess` boolean NOT NULL DEFAULT true,
	`docAnnotation` boolean NOT NULL DEFAULT true,
	`aiCredit` boolean NOT NULL DEFAULT false,
	`smsAutomation` boolean NOT NULL DEFAULT false,
	`compliancePack` boolean NOT NULL DEFAULT false,
	`whiteLabelAddon` boolean NOT NULL DEFAULT false,
	`automationRuleLimit` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenantProducts_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenantProducts_tenantId_unique` UNIQUE(`tenantId`)
);
--> statement-breakpoint
CREATE TABLE `tenant_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`jurisdictions` json,
	`defaultJurisdiction` varchar(10),
	`compliancePack` varchar(50),
	`emailFromName` varchar(100),
	`emailFromAddress` varchar(255),
	`intakeFormLogoUrl` text,
	`intakeFormBrandColor` varchar(20),
	`intakeDiffThreshold` int NOT NULL DEFAULT 0,
	`borrowerPortalEnabled` boolean NOT NULL DEFAULT false,
	`investorPortalEnabled` boolean NOT NULL DEFAULT false,
	`borrowerPortalLogoUrl` text,
	`borrowerPortalPrimaryColor` varchar(7),
	`borrowerPortalAccentColor` varchar(7),
	`borrowerPortalCompanyName` varchar(200),
	`borrowerPortalWelcomeMessage` text,
	`borrowerPortalSupportEmail` varchar(320),
	`borrowerPortalFooterText` text,
	`borrowerPortalCustomDomain` varchar(253),
	`borrowerPortalCustomDomainVerified` boolean NOT NULL DEFAULT false,
	`borrowerPortalCustomDomainVerifiedAt` bigint,
	`borrowerPortalCustomDomainTxtRecord` varchar(100),
	`borrowerPortalCustomDomainStaleAt` bigint,
	`twilioAccountSid` varchar(100),
	`twilioAuthToken` varchar(100),
	`twilioFromNumber` varchar(30),
	`smsOtpEnabled` boolean NOT NULL DEFAULT false,
	`smsOtpSenderName` varchar(200),
	`brokerPortalEnabled` boolean NOT NULL DEFAULT true,
	`brokerPortalLogoUrl` text,
	`brokerPortalPrimaryColor` varchar(7),
	`brokerPortalAccentColor` varchar(7),
	`brokerPortalCompanyName` varchar(200),
	`brokerPortalWelcomeMessage` text,
	`brokerPortalSupportEmail` varchar(320),
	`brokerPortalCustomDomain` varchar(255),
	`investorPortalLogoUrl` text,
	`investorPortalPrimaryColor` varchar(7),
	`investorPortalAccentColor` varchar(7),
	`investorPortalCompanyName` varchar(200),
	`investorPortalWelcomeMessage` text,
	`investorPortalSupportEmail` varchar(320),
	`investorPortalFooterText` text,
	`investorPortalCustomDomain` varchar(253),
	`investorPortalCustomDomainVerified` boolean NOT NULL DEFAULT false,
	`investorPortalCustomDomainVerifiedAt` bigint,
	`investorPortalCustomDomainTxtRecord` varchar(100),
	`investorPortalCustomDomainStaleAt` bigint,
	`digestEnabled` boolean NOT NULL DEFAULT true,
	`digestHour` int NOT NULL DEFAULT 8,
	`digestStages` json,
	`wireBank` varchar(255),
	`wireRoutingNumber` varchar(20),
	`wireAccountNumber` varchar(50),
	`wireAccountName` varchar(255),
	`wireSwiftCode` varchar(20),
	`wireReference` varchar(255),
	`eligMaxLtv` decimal(5,2),
	`eligMinCreditScore` int,
	`eligMaxLoanAmount` decimal(15,2),
	`eligMinLoanAmount` decimal(15,2),
	`eligMinDscr` decimal(5,2),
	`eligApprovedStates` json,
	`eligApprovedPropertyTypes` json,
	`eligMinTermMonths` int,
	`eligMaxTermMonths` int,
	`eligMaxExposurePerBorrower` decimal(15,2),
	`eligRequireAppraisal` boolean NOT NULL DEFAULT true,
	`eligRequireTitleInsurance` boolean NOT NULL DEFAULT true,
	`eligRequireHazardInsurance` boolean NOT NULL DEFAULT true,
	`drawAgingThresholdDays` int NOT NULL DEFAULT 5,
	`drawBudgetVarianceThreshold` decimal(5,2) NOT NULL DEFAULT '90.00',
	`esignOverdueDays` int NOT NULL DEFAULT 7,
	`esignAutoReminderEnabled` boolean NOT NULL DEFAULT false,
	`esignAutoReminderHour` int NOT NULL DEFAULT 9,
	`esignMinReminderIntervalHours` int NOT NULL DEFAULT 24,
	`esignEscalationEnabled` boolean NOT NULL DEFAULT false,
	`esignEscalationAfterReminders` int NOT NULL DEFAULT 3,
	`esignEscalationSubject` varchar(500),
	`esignEscalationBody` text,
	`feePendingAlertDays` int NOT NULL DEFAULT 30,
	`feePendingAlertEnabled` boolean NOT NULL DEFAULT true,
	`feeReminderEnabled` boolean NOT NULL DEFAULT false,
	`feeReminderDays` int NOT NULL DEFAULT 7,
	`feeReminderIntervalDays` int NOT NULL DEFAULT 7,
	`feeReminderEmailSubject` varchar(500) DEFAULT 'Reminder: Outstanding Fees — Loan {{loanNumber}}',
	`feeReminderEmailBody` text,
	`overdueThresholdDays` int NOT NULL DEFAULT 1,
	`maturityAlertDays` int NOT NULL DEFAULT 30,
	`brokerSubmissionEmailsEnabled` boolean NOT NULL DEFAULT true,
	`modificationExpiryDays` int NOT NULL DEFAULT 30,
	`modExpiryRateChange` int NOT NULL DEFAULT 30,
	`modExpiryTermExtension` int NOT NULL DEFAULT 30,
	`modExpiryPrincipalAdj` int NOT NULL DEFAULT 30,
	`modExpiryForbearance` int NOT NULL DEFAULT 14,
	`modExpiryOther` int NOT NULL DEFAULT 30,
	`consecutiveFailureThreshold` int NOT NULL DEFAULT 3,
	`auditLogExportEnabled` boolean NOT NULL DEFAULT true,
	`auditLogExportCadence` varchar(20) NOT NULL DEFAULT 'weekly',
	`auditLogExportHour` int NOT NULL DEFAULT 7,
	`auditLogRetentionDays` int NOT NULL DEFAULT 90,
	`pdfLenderName` varchar(200),
	`pdfNmlsNumber` varchar(50),
	`pdfLogoUrl` text,
	`pdfDisclaimerText` text,
	`disputeLetterBureauAddress` text,
	`disputeLetterOpening` text,
	`disputeLetterClosing` text,
	`suspiciousIpThresholdOtp` int NOT NULL DEFAULT 5,
	`suspiciousIpThresholdLastName` int NOT NULL DEFAULT 2,
	`suspiciousLoginDigestEnabled` boolean NOT NULL DEFAULT true,
	`copilotZeroResultThreshold` int,
	`stripeSecretKey` text,
	`stripeWebhookSecret` text,
	`stripePublishableKey` varchar(200),
	`nsfFeeAmount` decimal(10,2) NOT NULL DEFAULT '35.00',
	`nsfMaxPerYear` int NOT NULL DEFAULT 3,
	`nsfAutoAssessFee` boolean NOT NULL DEFAULT true,
	`nsfAutoSendLetter` boolean NOT NULL DEFAULT true,
	`autoPayEnabled` boolean NOT NULL DEFAULT false,
	`capitalCallDeadlineReminderDays` int NOT NULL DEFAULT 2,
	`syndicationReminderDays` int NOT NULL DEFAULT 5,
	`ptpOverdueAlertThreshold` int NOT NULL DEFAULT 3,
	`agentSmsRateCents` decimal(10,4) NOT NULL DEFAULT '0.7500',
	`agentEmailRateCents` decimal(10,4) NOT NULL DEFAULT '0.1000',
	`costReportEmailOptOut` boolean NOT NULL DEFAULT false,
	`costReportUnsubscribeToken` varchar(128),
	`settings` json,
	`slaWarnHours` int NOT NULL DEFAULT 24,
	`slaEscalateHours` int NOT NULL DEFAULT 72,
	`supportAutoCloseDays` int NOT NULL DEFAULT 7,
	`paymentRequestSlaDays` int NOT NULL DEFAULT 3,
	`taskReminderHours` int NOT NULL DEFAULT 24,
	`screeningTaskReminderHours` int NOT NULL DEFAULT 0,
	`taskEscalationOverdueDays` int NOT NULL DEFAULT 2,
	`scheduleEscalationDigest` varchar(16) NOT NULL DEFAULT 'off',
	`hmdaCompletenessGoal` int NOT NULL DEFAULT 95,
	`hmdaFilingDeadline` varchar(10) NOT NULL DEFAULT '',
	`addonPriceAiCredit` varchar(200) NOT NULL DEFAULT '',
	`addonPriceSmsAutomation` varchar(200) NOT NULL DEFAULT '',
	`addonPriceCompliancePack` varchar(200) NOT NULL DEFAULT '',
	`leadQualScoreAlertThreshold` int NOT NULL DEFAULT 4,
	`loanRiskScoreAlertThreshold` int NOT NULL DEFAULT 7,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_settings_tenantId_unique` UNIQUE(`tenantId`)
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
	`stripeSubscriptionId` varchar(200) NOT NULL DEFAULT '',
	`stripeCustomerId` varchar(200) NOT NULL DEFAULT '',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tenants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`subdomain` varchar(100) NOT NULL,
	`status` enum('active','suspended','trial') NOT NULL DEFAULT 'trial',
	`country` enum('US','CA') NOT NULL DEFAULT 'US',
	`currency` enum('USD','CAD') NOT NULL DEFAULT 'USD',
	`logoUrl` text,
	`primaryColor` varchar(7) DEFAULT '#1e3a5f',
	`secondaryColor` varchar(7) DEFAULT '#0d9488',
	`portalSubdomain` varchar(100),
	`onboardingComplete` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastActiveAt` timestamp,
	CONSTRAINT `tenants_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenants_subdomain_unique` UNIQUE(`subdomain`)
);
--> statement-breakpoint
CREATE TABLE `tradeline_disputes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`creditReportId` int NOT NULL,
	`tradelineCreditor` varchar(255) NOT NULL,
	`tradelineAccountNumber` varchar(100),
	`tradelineBalance` varchar(50),
	`disputeReason` text NOT NULL,
	`status` enum('open','resolved','withdrawn') NOT NULL DEFAULT 'open',
	`disputeLetterUrl` varchar(1024),
	`flaggedBy` int,
	`flaggedByName` varchar(200),
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tradeline_disputes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tranche_capital_call_responses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`capitalCallId` int NOT NULL,
	`investorId` int NOT NULL,
	`decision` varchar(20) NOT NULL,
	`amountCommitted` decimal(15,2) NOT NULL DEFAULT '0.00',
	`respondedAt` bigint,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tranche_capital_call_responses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tranche_capital_calls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`trancheId` int NOT NULL,
	`loanId` int NOT NULL,
	`referenceCode` varchar(50) NOT NULL,
	`amountCalled` decimal(15,2) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`dueDate` date NOT NULL,
	`issuedBy` int,
	`issuedAt` bigint NOT NULL,
	`totalCommitted` decimal(15,2) DEFAULT '0.00',
	`shortfallRemaining` decimal(15,2),
	`notes` text,
	`lastRemindedAt` bigint,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tranche_capital_calls_id` PRIMARY KEY(`id`),
	CONSTRAINT `tranche_capital_calls_referenceCode_unique` UNIQUE(`referenceCode`)
);
--> statement-breakpoint
CREATE TABLE `tranche_investors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`trancheId` int NOT NULL,
	`investorId` int,
	`investorName` varchar(255) NOT NULL,
	`investorEmail` varchar(320),
	`allocationAmount` decimal(15,2) NOT NULL,
	`allocationPct` decimal(7,4) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`notification_preferences` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tranche_investors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tranche_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`trancheId` int NOT NULL,
	`paymentDate` date NOT NULL,
	`totalPaymentAmount` decimal(15,2) NOT NULL,
	`trancheAmount` decimal(15,2) NOT NULL,
	`interestPortion` decimal(15,2) NOT NULL DEFAULT '0.00',
	`principalPortion` decimal(15,2) NOT NULL DEFAULT '0.00',
	`paymentType` varchar(30) DEFAULT 'regular',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tranche_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tutorial_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`tenantId` int,
	`pageRoute` varchar(255) NOT NULL,
	`videoTitle` varchar(255) NOT NULL,
	`requestedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tutorial_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `underwriting_evaluations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`policyId` int,
	`outcome` enum('approve','conditional','decline') NOT NULL,
	`scorePercent` decimal(5,2),
	`hardStopTriggered` boolean NOT NULL DEFAULT false,
	`hardStopReason` text,
	`ruleResults` json,
	`inputSnapshot` json,
	`ficoScore` int,
	`kycStatus` varchar(50),
	`runBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `underwriting_evaluations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `underwriting_policies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`rules` json NOT NULL,
	`approveThreshold` int NOT NULL DEFAULT 80,
	`conditionalThreshold` int NOT NULL DEFAULT 60,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `underwriting_policies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_roles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`roleId` int NOT NULL,
	`tenantId` int NOT NULL,
	`scopeType` enum('global','team','branch','fund') NOT NULL DEFAULT 'global',
	`scopeId` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_roles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`tenantId` int,
	`name` text,
	`email` varchar(320),
	`phone` varchar(30),
	`avatarUrl` text,
	`loginMethod` varchar(64),
	`passwordHash` varchar(255),
	`role` enum('user','admin','super_admin') NOT NULL DEFAULT 'user',
	`status` enum('active','inactive','pending') NOT NULL DEFAULT 'active',
	`mfaEnabled` boolean NOT NULL DEFAULT false,
	`inviteToken` varchar(128),
	`inviteTokenExpiresAt` timestamp,
	`invitedAt` timestamp,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	`drawEmailNotificationsEnabled` boolean NOT NULL DEFAULT true,
	`digestEmailEnabled` boolean NOT NULL DEFAULT true,
	`lastDigestSentAt` timestamp,
	`digestSendStatus` enum('sent','failed','skipped'),
	`onboardingRole` varchar(50),
	`onboardingDismissedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`)
);
--> statement-breakpoint
CREATE TABLE `vault_charge_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`vaultId` int NOT NULL,
	`dealId` int,
	`stripePaymentIntentId` varchar(64) NOT NULL,
	`amountCents` int NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'usd',
	`status` enum('pending','succeeded','failed','cancelled') NOT NULL DEFAULT 'pending',
	`failureCode` varchar(128),
	`failureMessage` varchar(512),
	`description` varchar(512),
	`webhookReceivedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vault_charge_log_id` PRIMARY KEY(`id`),
	CONSTRAINT `vault_charge_log_stripePaymentIntentId_unique` UNIQUE(`stripePaymentIntentId`)
);
--> statement-breakpoint
CREATE TABLE `vault_charge_schedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`vaultId` int NOT NULL,
	`dealId` int,
	`loanId` int,
	`frequency` enum('weekly','biweekly','monthly','quarterly','annually') NOT NULL DEFAULT 'monthly',
	`amountCents` int NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'usd',
	`description` varchar(512),
	`startDate` timestamp NOT NULL,
	`endDate` timestamp,
	`nextChargeAt` timestamp NOT NULL,
	`status` enum('active','paused','cancelled','completed') NOT NULL DEFAULT 'active',
	`totalCharges` int NOT NULL DEFAULT 0,
	`successfulCharges` int NOT NULL DEFAULT 0,
	`failedCharges` int NOT NULL DEFAULT 0,
	`lastChargedAt` timestamp,
	`lastChargeStatus` enum('succeeded','failed','pending'),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vault_charge_schedule_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `w2_tax_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`officerId` int NOT NULL,
	`taxYear` int NOT NULL,
	`grossBonusAmount` decimal(15,2) NOT NULL,
	`federalTaxWithheld` decimal(15,2) NOT NULL,
	`stateTaxWithheld` decimal(15,2) NOT NULL,
	`ficaWithheld` decimal(15,2) NOT NULL,
	`totalTaxWithheld` decimal(15,2) NOT NULL,
	`w2FormGenerated` boolean DEFAULT false,
	`w2FiledDate` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `w2_tax_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_w2_unique` UNIQUE(`tenantId`,`officerId`,`taxYear`)
);
--> statement-breakpoint
CREATE TABLE `webhook_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int,
	`provider` varchar(50) NOT NULL DEFAULT 'dropbox_sign',
	`eventType` varchar(100) NOT NULL,
	`envelopeId` varchar(255),
	`dealId` int,
	`scoreDelta` int,
	`signatureStatus` enum('verified','missing','invalid','skipped') DEFAULT 'skipped',
	`retryCount` int NOT NULL DEFAULT 0,
	`payload` json,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `webhook_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `ach_mandates` ADD CONSTRAINT `ach_mandates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_mandates` ADD CONSTRAINT `ach_mandates_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_payments` ADD CONSTRAINT `ach_payments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_payments` ADD CONSTRAINT `ach_payments_mandateId_ach_mandates_id_fk` FOREIGN KEY (`mandateId`) REFERENCES `ach_mandates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ach_payments` ADD CONSTRAINT `ach_payments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow` ADD CONSTRAINT `agent_workflow_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow` ADD CONSTRAINT `agent_workflow_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_workflowId_agent_workflow_id_fk` FOREIGN KEY (`workflowId`) REFERENCES `agent_workflow`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_triggeredBy_users_id_fk` FOREIGN KEY (`triggeredBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_run` ADD CONSTRAINT `agent_workflow_run_contextDealId_deals_id_fk` FOREIGN KEY (`contextDealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_step_log` ADD CONSTRAINT `agent_workflow_step_log_runId_agent_workflow_run_id_fk` FOREIGN KEY (`runId`) REFERENCES `agent_workflow_run`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_workflow_step_log` ADD CONSTRAINT `agent_workflow_step_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_decision_log` ADD CONSTRAINT `ai_decision_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_decision_log` ADD CONSTRAINT `ai_decision_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_decision_log` ADD CONSTRAINT `ai_decision_log_triggeredBy_users_id_fk` FOREIGN KEY (`triggeredBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_thresholds` ADD CONSTRAINT `alert_thresholds_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_logs` ADD CONSTRAINT `automation_logs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_logs` ADD CONSTRAINT `automation_logs_ruleId_automation_rules_id_fk` FOREIGN KEY (`ruleId`) REFERENCES `automation_rules`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_rules` ADD CONSTRAINT `automation_rules_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automation_rules` ADD CONSTRAINT `automation_rules_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_batches` ADD CONSTRAINT `bonus_payroll_batches_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_batches` ADD CONSTRAINT `bonus_payroll_batches_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_items` ADD CONSTRAINT `bonus_payroll_items_batchId_bonus_payroll_batches_id_fk` FOREIGN KEY (`batchId`) REFERENCES `bonus_payroll_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bonus_payroll_items` ADD CONSTRAINT `bonus_payroll_items_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `borrower_otp_codes` ADD CONSTRAINT `borrower_otp_codes_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `borrower_otp_codes` ADD CONSTRAINT `borrower_otp_codes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `borrower_sessions` ADD CONSTRAINT `borrower_sessions_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `borrower_sessions` ADD CONSTRAINT `borrower_sessions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_activity_log` ADD CONSTRAINT `broker_activity_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_activity_log` ADD CONSTRAINT `broker_activity_log_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_brokerageId_brokerages_id_fk` FOREIGN KEY (`brokerageId`) REFERENCES `brokerages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_paidByUserId_users_id_fk` FOREIGN KEY (`paidByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_commissions` ADD CONSTRAINT `broker_commissions_reversedByUserId_users_id_fk` FOREIGN KEY (`reversedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_deal_submissions` ADD CONSTRAINT `broker_deal_submissions_reviewedByUserId_users_id_fk` FOREIGN KEY (`reviewedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_notifications` ADD CONSTRAINT `broker_portal_notifications_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_notifications` ADD CONSTRAINT `broker_portal_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_notifications` ADD CONSTRAINT `broker_portal_notifications_submissionId_broker_deal_submissions_id_fk` FOREIGN KEY (`submissionId`) REFERENCES `broker_deal_submissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_sessions` ADD CONSTRAINT `broker_portal_sessions_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_portal_sessions` ADD CONSTRAINT `broker_portal_sessions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_submission_attachments` ADD CONSTRAINT `broker_submission_attachments_submissionId_broker_deal_submissions_id_fk` FOREIGN KEY (`submissionId`) REFERENCES `broker_deal_submissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_submission_attachments` ADD CONSTRAINT `broker_submission_attachments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `broker_submission_attachments` ADD CONSTRAINT `broker_submission_attachments_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokerages` ADD CONSTRAINT `brokerages_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokerages` ADD CONSTRAINT `brokerages_bdmUserId_users_id_fk` FOREIGN KEY (`bdmUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokers` ADD CONSTRAINT `brokers_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `brokers` ADD CONSTRAINT `brokers_brokerageId_brokerages_id_fk` FOREIGN KEY (`brokerageId`) REFERENCES `brokerages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bulk_statement_jobs` ADD CONSTRAINT `bulk_statement_jobs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_responses` ADD CONSTRAINT `capital_call_responses_capitalCallId_capital_calls_id_fk` FOREIGN KEY (`capitalCallId`) REFERENCES `capital_calls`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_responses` ADD CONSTRAINT `capital_call_responses_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_responses` ADD CONSTRAINT `capital_call_responses_subscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`subscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_revoked_tokens` ADD CONSTRAINT `capital_call_revoked_tokens_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_revoked_tokens` ADD CONSTRAINT `capital_call_revoked_tokens_capitalCallId_tranche_capital_calls_id_fk` FOREIGN KEY (`capitalCallId`) REFERENCES `tranche_capital_calls`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_call_revoked_tokens` ADD CONSTRAINT `capital_call_revoked_tokens_investorId_tranche_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `tranche_investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD CONSTRAINT `capital_calls_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD CONSTRAINT `capital_calls_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `capital_calls` ADD CONSTRAINT `capital_calls_issuedBy_users_id_fk` FOREIGN KEY (`issuedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `coaching_interventions` ADD CONSTRAINT `coaching_interventions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `coaching_interventions` ADD CONSTRAINT `coaching_interventions_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `coaching_interventions` ADD CONSTRAINT `coaching_interventions_coachId_users_id_fk` FOREIGN KEY (`coachId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_activities` ADD CONSTRAINT `collection_activities_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_activities` ADD CONSTRAINT `collection_activities_caseId_collection_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `collection_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_activities` ADD CONSTRAINT `collection_activities_performedBy_users_id_fk` FOREIGN KEY (`performedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_strategyId_collection_strategies_id_fk` FOREIGN KEY (`strategyId`) REFERENCES `collection_strategies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_cases` ADD CONSTRAINT `collection_cases_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD CONSTRAINT `collection_strategies_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collection_strategies` ADD CONSTRAINT `collection_strategies_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_caseId_collection_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `collection_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_log` ADD CONSTRAINT `collections_agent_log_playbookId_collections_agent_playbooks_id_fk` FOREIGN KEY (`playbookId`) REFERENCES `collections_agent_playbooks`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_playbooks` ADD CONSTRAINT `collections_agent_playbooks_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_playbooks` ADD CONSTRAINT `collections_agent_playbooks_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD CONSTRAINT `collections_agent_run_summary_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD CONSTRAINT `collections_agent_run_summary_triggeredByUserId_users_id_fk` FOREIGN KEY (`triggeredByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD CONSTRAINT `collections_agent_run_summary_playbookId_collections_agent_playbooks_id_fk` FOREIGN KEY (`playbookId`) REFERENCES `collections_agent_playbooks`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_fromAssigneeId_users_id_fk` FOREIGN KEY (`fromAssigneeId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_toAssigneeId_users_id_fk` FOREIGN KEY (`toAssigneeId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `collections_rebalance_log` ADD CONSTRAINT `collections_rebalance_log_appliedBy_users_id_fk` FOREIGN KEY (`appliedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `commission_disputes` ADD CONSTRAINT `commission_disputes_commissionId_broker_commissions_id_fk` FOREIGN KEY (`commissionId`) REFERENCES `broker_commissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `commission_disputes` ADD CONSTRAINT `commission_disputes_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `commission_disputes` ADD CONSTRAINT `commission_disputes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `construction_draws` ADD CONSTRAINT `construction_draws_approvedBy_users_id_fk` FOREIGN KEY (`approvedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_click_event` ADD CONSTRAINT `copilot_click_event_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_click_event` ADD CONSTRAINT `copilot_click_event_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_click_event` ADD CONSTRAINT `copilot_click_event_queryLogId_copilot_search_query_log_id_fk` FOREIGN KEY (`queryLogId`) REFERENCES `copilot_search_query_log`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD CONSTRAINT `copilot_conversations_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD CONSTRAINT `copilot_conversations_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_conversations` ADD CONSTRAINT `copilot_conversations_sharedByUserId_users_id_fk` FOREIGN KEY (`sharedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_export_logs` ADD CONSTRAINT `copilot_export_logs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_export_logs` ADD CONSTRAINT `copilot_export_logs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_export_logs` ADD CONSTRAINT `copilot_export_logs_conversationId_copilot_conversations_id_fk` FOREIGN KEY (`conversationId`) REFERENCES `copilot_conversations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_search_query_log` ADD CONSTRAINT `copilot_search_query_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `copilot_search_query_log` ADD CONSTRAINT `copilot_search_query_log_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_reports` ADD CONSTRAINT `credit_reports_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_reports` ADD CONSTRAINT `credit_reports_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_reports` ADD CONSTRAINT `credit_reports_requestedBy_users_id_fk` FOREIGN KEY (`requestedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_scorecards` ADD CONSTRAINT `credit_scorecards_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_scorecards` ADD CONSTRAINT `credit_scorecards_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `custom_prompt_library` ADD CONSTRAINT `custom_prompt_library_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `custom_prompt_library` ADD CONSTRAINT `custom_prompt_library_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_brokerId_brokers_id_fk` FOREIGN KEY (`brokerId`) REFERENCES `brokers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_brokerageId_brokerages_id_fk` FOREIGN KEY (`brokerageId`) REFERENCES `brokerages`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_broker_assignments` ADD CONSTRAINT `deal_broker_assignments_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_satisfiedBy_users_id_fk` FOREIGN KEY (`satisfiedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_waivedBy_users_id_fk` FOREIGN KEY (`waivedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_conditions` ADD CONSTRAINT `deal_conditions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_templateId_disclosure_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `disclosure_templates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_disclosures` ADD CONSTRAINT `deal_disclosures_generatedBy_users_id_fk` FOREIGN KEY (`generatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_documents` ADD CONSTRAINT `deal_documents_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_notes` ADD CONSTRAINT `deal_notes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_notes` ADD CONSTRAINT `deal_notes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_notes` ADD CONSTRAINT `deal_notes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_screenings` ADD CONSTRAINT `deal_screenings_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_screenings` ADD CONSTRAINT `deal_screenings_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_screenings` ADD CONSTRAINT `deal_screenings_triggeredBy_users_id_fk` FOREIGN KEY (`triggeredBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_structuring_audit_trail` ADD CONSTRAINT `deal_structuring_audit_trail_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_structuring_audit_trail` ADD CONSTRAINT `deal_structuring_audit_trail_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_structuring_audit_trail` ADD CONSTRAINT `deal_structuring_audit_trail_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_tasks` ADD CONSTRAINT `deal_tasks_screeningId_deal_screenings_id_fk` FOREIGN KEY (`screeningId`) REFERENCES `deal_screenings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_timeline` ADD CONSTRAINT `deal_timeline_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_timeline` ADD CONSTRAINT `deal_timeline_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deal_timeline` ADD CONSTRAINT `deal_timeline_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_leadId_leads_id_fk` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_assignedLO_users_id_fk` FOREIGN KEY (`assignedLO`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_assignedUW_users_id_fk` FOREIGN KEY (`assignedUW`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deals` ADD CONSTRAINT `deals_assignedCL_users_id_fk` FOREIGN KEY (`assignedCL`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `digest_send_log` ADD CONSTRAINT `digest_send_log_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `disclosure_templates` ADD CONSTRAINT `disclosure_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `disclosure_templates` ADD CONSTRAINT `disclosure_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distribution_allocations` ADD CONSTRAINT `distribution_allocations_distributionId_distributions_id_fk` FOREIGN KEY (`distributionId`) REFERENCES `distributions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distribution_allocations` ADD CONSTRAINT `distribution_allocations_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distribution_allocations` ADD CONSTRAINT `distribution_allocations_subscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`subscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distributions` ADD CONSTRAINT `distributions_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distributions` ADD CONSTRAINT `distributions_approvedBy_users_id_fk` FOREIGN KEY (`approvedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `distributions` ADD CONSTRAINT `distributions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_field` ADD CONSTRAINT `doc_ingestion_field_jobId_doc_ingestion_job_id_fk` FOREIGN KEY (`jobId`) REFERENCES `doc_ingestion_job`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_field` ADD CONSTRAINT `doc_ingestion_field_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_ingestion_job` ADD CONSTRAINT `doc_ingestion_job_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_templates` ADD CONSTRAINT `doc_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_templates` ADD CONSTRAINT `doc_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doc_templates` ADD CONSTRAINT `doc_templates_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_annotation` ADD CONSTRAINT `document_annotation_jobId_doc_ingestion_job_id_fk` FOREIGN KEY (`jobId`) REFERENCES `doc_ingestion_job`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_annotation` ADD CONSTRAINT `document_annotation_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_annotation` ADD CONSTRAINT `document_annotation_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_drawId_construction_draws_id_fk` FOREIGN KEY (`drawId`) REFERENCES `construction_draws`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_attachments` ADD CONSTRAINT `draw_attachments_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comment_reactions` ADD CONSTRAINT `draw_comment_reactions_commentId_draw_comments_id_fk` FOREIGN KEY (`commentId`) REFERENCES `draw_comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comment_reactions` ADD CONSTRAINT `draw_comment_reactions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_drawId_construction_draws_id_fk` FOREIGN KEY (`drawId`) REFERENCES `construction_draws`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_comments` ADD CONSTRAINT `draw_comments_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_schedule_templates` ADD CONSTRAINT `draw_schedule_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_schedule_templates` ADD CONSTRAINT `draw_schedule_templates_loanProductId_loan_products_id_fk` FOREIGN KEY (`loanProductId`) REFERENCES `loan_products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_drawId_construction_draws_id_fk` FOREIGN KEY (`drawId`) REFERENCES `construction_draws`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draw_status_history` ADD CONSTRAINT `draw_status_history_changedBy_users_id_fk` FOREIGN KEY (`changedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaign_steps` ADD CONSTRAINT `drip_campaign_steps_campaignId_drip_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `drip_campaigns`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaign_steps` ADD CONSTRAINT `drip_campaign_steps_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaigns` ADD CONSTRAINT `drip_campaigns_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_campaigns` ADD CONSTRAINT `drip_campaigns_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_enrollments` ADD CONSTRAINT `drip_enrollments_campaignId_drip_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `drip_campaigns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_enrollments` ADD CONSTRAINT `drip_enrollments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_enrollmentId_drip_enrollments_id_fk` FOREIGN KEY (`enrollmentId`) REFERENCES `drip_enrollments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_campaignId_drip_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `drip_campaigns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_stepId_drip_campaign_steps_id_fk` FOREIGN KEY (`stepId`) REFERENCES `drip_campaign_steps`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drip_send_log` ADD CONSTRAINT `drip_send_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `eligibility_overrides` ADD CONSTRAINT `eligibility_overrides_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `eligibility_overrides` ADD CONSTRAINT `eligibility_overrides_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `eligibility_overrides` ADD CONSTRAINT `eligibility_overrides_overriddenBy_users_id_fk` FOREIGN KEY (`overriddenBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_campaigns` ADD CONSTRAINT `email_campaigns_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_delivery_events` ADD CONSTRAINT `email_delivery_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_delivery_events` ADD CONSTRAINT `email_delivery_events_campaignId_email_campaigns_id_fk` FOREIGN KEY (`campaignId`) REFERENCES `email_campaigns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_template_fields` ADD CONSTRAINT `envelope_template_fields_templateId_envelope_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `envelope_templates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_template_fields` ADD CONSTRAINT `envelope_template_fields_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_templates` ADD CONSTRAINT `envelope_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_templates` ADD CONSTRAINT `envelope_templates_sourceEnvelopeId_native_envelopes_id_fk` FOREIGN KEY (`sourceEnvelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `envelope_templates` ADD CONSTRAINT `envelope_templates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_account` ADD CONSTRAINT `escrow_account_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_account` ADD CONSTRAINT `escrow_account_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_digest_log` ADD CONSTRAINT `escrow_digest_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_digest_prefs` ADD CONSTRAINT `escrow_digest_prefs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_disbursement` ADD CONSTRAINT `escrow_disbursement_escrowAccountId_escrow_account_id_fk` FOREIGN KEY (`escrowAccountId`) REFERENCES `escrow_account`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_disbursement` ADD CONSTRAINT `escrow_disbursement_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule` ADD CONSTRAINT `escrow_schedule_escrowAccountId_escrow_account_id_fk` FOREIGN KEY (`escrowAccountId`) REFERENCES `escrow_account`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule` ADD CONSTRAINT `escrow_schedule_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule_log` ADD CONSTRAINT `escrow_schedule_log_scheduleId_escrow_schedule_id_fk` FOREIGN KEY (`scheduleId`) REFERENCES `escrow_schedule`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule_log` ADD CONSTRAINT `escrow_schedule_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_schedule_log` ADD CONSTRAINT `escrow_schedule_log_disbursementId_escrow_disbursement_id_fk` FOREIGN KEY (`disbursementId`) REFERENCES `escrow_disbursement`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_transaction` ADD CONSTRAINT `escrow_transaction_escrowAccountId_escrow_account_id_fk` FOREIGN KEY (`escrowAccountId`) REFERENCES `escrow_account`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `escrow_transaction` ADD CONSTRAINT `escrow_transaction_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_reminder_log` ADD CONSTRAINT `esign_reminder_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `esign_reminder_log` ADD CONSTRAINT `esign_reminder_log_envelopeId_esign_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `esign_envelopes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fee_config` ADD CONSTRAINT `fee_config_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fee_receipt_log` ADD CONSTRAINT `fee_receipt_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fee_receipt_log` ADD CONSTRAINT `fee_receipt_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `filter_preset_uses` ADD CONSTRAINT `filter_preset_uses_presetId_filter_presets_id_fk` FOREIGN KEY (`presetId`) REFERENCES `filter_presets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `filter_preset_uses` ADD CONSTRAINT `filter_preset_uses_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `filter_preset_uses` ADD CONSTRAINT `filter_preset_uses_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `filter_presets` ADD CONSTRAINT `filter_presets_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `filter_presets` ADD CONSTRAINT `filter_presets_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fire_submissions` ADD CONSTRAINT `fire_submissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fire_submissions` ADD CONSTRAINT `fire_submissions_exportedBy_users_id_fk` FOREIGN KEY (`exportedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_loans` ADD CONSTRAINT `fund_loans_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_loans` ADD CONSTRAINT `fund_loans_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_loans` ADD CONSTRAINT `fund_loans_addedBy_users_id_fk` FOREIGN KEY (`addedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_nav_history` ADD CONSTRAINT `fund_nav_history_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fund_nav_history` ADD CONSTRAINT `fund_nav_history_calculatedBy_users_id_fk` FOREIGN KEY (`calculatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `funds` ADD CONSTRAINT `funds_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `funds` ADD CONSTRAINT `funds_managedBy_users_id_fk` FOREIGN KEY (`managedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_templateId_doc_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `doc_templates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `generated_docs` ADD CONSTRAINT `generated_docs_generatedBy_users_id_fk` FOREIGN KEY (`generatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_analytics` ADD CONSTRAINT `help_analytics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_analytics` ADD CONSTRAINT `help_analytics_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_content_management` ADD CONSTRAINT `help_content_management_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_content_management` ADD CONSTRAINT `help_content_management_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `help_content_management` ADD CONSTRAINT `help_content_management_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_data` ADD CONSTRAINT `hmda_data_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_data` ADD CONSTRAINT `hmda_data_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_data` ADD CONSTRAINT `hmda_data_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_export_log` ADD CONSTRAINT `hmda_export_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_export_log` ADD CONSTRAINT `hmda_export_log_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_review_log` ADD CONSTRAINT `hmda_review_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_review_log` ADD CONSTRAINT `hmda_review_log_hmdaDataId_hmda_data_id_fk` FOREIGN KEY (`hmdaDataId`) REFERENCES `hmda_data`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hmda_review_log` ADD CONSTRAINT `hmda_review_log_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `impersonation_sessions` ADD CONSTRAINT `impersonation_sessions_superAdminId_users_id_fk` FOREIGN KEY (`superAdminId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `impersonation_sessions` ADD CONSTRAINT `impersonation_sessions_targetTenantId_tenants_id_fk` FOREIGN KEY (`targetTenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `impersonation_sessions` ADD CONSTRAINT `impersonation_sessions_targetUserId_users_id_fk` FOREIGN KEY (`targetUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_export_schedules` ADD CONSTRAINT `intake_form_export_schedules_formId_lead_intake_forms_id_fk` FOREIGN KEY (`formId`) REFERENCES `lead_intake_forms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_export_schedules` ADD CONSTRAINT `intake_form_export_schedules_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_submissions` ADD CONSTRAINT `intake_form_submissions_formId_lead_intake_forms_id_fk` FOREIGN KEY (`formId`) REFERENCES `lead_intake_forms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_submissions` ADD CONSTRAINT `intake_form_submissions_leadId_leads_id_fk` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `intake_form_submissions` ADD CONSTRAINT `intake_form_submissions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `integration_settings` ADD CONSTRAINT `integration_settings_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_documents` ADD CONSTRAINT `investor_documents_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_documents` ADD CONSTRAINT `investor_documents_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_documents` ADD CONSTRAINT `investor_documents_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_fund_notification_prefs` ADD CONSTRAINT `investor_fund_notification_prefs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_fund_notification_prefs` ADD CONSTRAINT `investor_fund_notification_prefs_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_fund_notification_prefs` ADD CONSTRAINT `investor_fund_notification_prefs_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_notifications` ADD CONSTRAINT `investor_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_notifications` ADD CONSTRAINT `investor_notifications_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_notifications` ADD CONSTRAINT `investor_notifications_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_otp_codes` ADD CONSTRAINT `investor_otp_codes_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_otp_codes` ADD CONSTRAINT `investor_otp_codes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_passkeys` ADD CONSTRAINT `investor_passkeys_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_passkeys` ADD CONSTRAINT `investor_passkeys_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_push_subscriptions` ADD CONSTRAINT `investor_push_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_push_subscriptions` ADD CONSTRAINT `investor_push_subscriptions_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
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
ALTER TABLE `investor_sessions` ADD CONSTRAINT `investor_sessions_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_sessions` ADD CONSTRAINT `investor_sessions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_statement_history` ADD CONSTRAINT `investor_statement_history_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_statement_history` ADD CONSTRAINT `investor_statement_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_subscriptions` ADD CONSTRAINT `investor_subscriptions_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_subscriptions` ADD CONSTRAINT `investor_subscriptions_fundId_funds_id_fk` FOREIGN KEY (`fundId`) REFERENCES `funds`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_webauthn_challenges` ADD CONSTRAINT `investor_webauthn_challenges_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_webauthn_challenges` ADD CONSTRAINT `investor_webauthn_challenges_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investors` ADD CONSTRAINT `investors_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investors` ADD CONSTRAINT `investors_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investors` ADD CONSTRAINT `investors_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_activities` ADD CONSTRAINT `lead_activities_leadId_leads_id_fk` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_activities` ADD CONSTRAINT `lead_activities_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_activities` ADD CONSTRAINT `lead_activities_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_import_logs` ADD CONSTRAINT `lead_import_logs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_import_logs` ADD CONSTRAINT `lead_import_logs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_intake_form_fields` ADD CONSTRAINT `lead_intake_form_fields_formId_lead_intake_forms_id_fk` FOREIGN KEY (`formId`) REFERENCES `lead_intake_forms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_intake_forms` ADD CONSTRAINT `lead_intake_forms_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_intake_forms` ADD CONSTRAINT `lead_intake_forms_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_notes` ADD CONSTRAINT `lead_notes_leadId_leads_id_fk` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_notes` ADD CONSTRAINT `lead_notes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lead_notes` ADD CONSTRAINT `lead_notes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leads` ADD CONSTRAINT `leads_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leads` ADD CONSTRAINT `leads_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notification_digest_prefs` ADD CONSTRAINT `lender_notification_digest_prefs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notification_digest_prefs` ADD CONSTRAINT `lender_notification_digest_prefs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD CONSTRAINT `lender_notifications_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_notifications` ADD CONSTRAINT `lender_notifications_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD CONSTRAINT `lender_push_subscriptions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lender_push_subscriptions` ADD CONSTRAINT `lender_push_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_waivedBy_users_id_fk` FOREIGN KEY (`waivedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_assessedBy_users_id_fk` FOREIGN KEY (`assessedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_fees` ADD CONSTRAINT `loan_fees_transactionId_payment_transactions_id_fk` FOREIGN KEY (`transactionId`) REFERENCES `payment_transactions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_products` ADD CONSTRAINT `loan_products_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_risk_history` ADD CONSTRAINT `loan_risk_history_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_risk_history` ADD CONSTRAINT `loan_risk_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_schedule` ADD CONSTRAINT `loan_schedule_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_schedule` ADD CONSTRAINT `loan_schedule_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_tranches` ADD CONSTRAINT `loan_tranches_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_tranches` ADD CONSTRAINT `loan_tranches_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loan_tranches` ADD CONSTRAINT `loan_tranches_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_assignedSV_users_id_fk` FOREIGN KEY (`assignedSV`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loans` ADD CONSTRAINT `loans_autoPayMandateId_ach_mandates_id_fk` FOREIGN KEY (`autoPayMandateId`) REFERENCES `ach_mandates`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_feedback` ADD CONSTRAINT `mentorship_feedback_sessionId_mentorship_sessions_id_fk` FOREIGN KEY (`sessionId`) REFERENCES `mentorship_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_feedback` ADD CONSTRAINT `mentorship_feedback_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_programs` ADD CONSTRAINT `mentorship_programs_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_programs` ADD CONSTRAINT `mentorship_programs_mentorId_users_id_fk` FOREIGN KEY (`mentorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_programs` ADD CONSTRAINT `mentorship_programs_menteeId_users_id_fk` FOREIGN KEY (`menteeId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mentorship_sessions` ADD CONSTRAINT `mentorship_sessions_programId_mentorship_programs_id_fk` FOREIGN KEY (`programId`) REFERENCES `mentorship_programs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_audit_events` ADD CONSTRAINT `native_audit_events_envelopeId_native_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_audit_events` ADD CONSTRAINT `native_audit_events_signerId_native_signers_id_fk` FOREIGN KEY (`signerId`) REFERENCES `native_signers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_audit_events` ADD CONSTRAINT `native_audit_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD CONSTRAINT `native_envelopes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signature_fields` ADD CONSTRAINT `native_signature_fields_envelopeId_native_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signature_fields` ADD CONSTRAINT `native_signature_fields_signerId_native_signers_id_fk` FOREIGN KEY (`signerId`) REFERENCES `native_signers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signature_fields` ADD CONSTRAINT `native_signature_fields_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signers` ADD CONSTRAINT `native_signers_envelopeId_native_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `native_envelopes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `native_signers` ADD CONSTRAINT `native_signers_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_events` ADD CONSTRAINT `nsf_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_events` ADD CONSTRAINT `nsf_events_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_events` ADD CONSTRAINT `nsf_events_achPaymentId_ach_payments_id_fk` FOREIGN KEY (`achPaymentId`) REFERENCES `ach_payments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_events` ADD CONSTRAINT `nsf_events_paymentTransactionId_payment_transactions_id_fk` FOREIGN KEY (`paymentTransactionId`) REFERENCES `payment_transactions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_events` ADD CONSTRAINT `nsf_events_feeWaivedBy_users_id_fk` FOREIGN KEY (`feeWaivedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_letters` ADD CONSTRAINT `nsf_letters_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_letters` ADD CONSTRAINT `nsf_letters_nsfEventId_nsf_events_id_fk` FOREIGN KEY (`nsfEventId`) REFERENCES `nsf_events`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nsf_letters` ADD CONSTRAINT `nsf_letters_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `onboarding_stats` ADD CONSTRAINT `onboarding_stats_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `onboarding_stats` ADD CONSTRAINT `onboarding_stats_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_paydownId_partial_paydowns_id_fk` FOREIGN KEY (`paydownId`) REFERENCES `partial_paydowns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_investorId_users_id_fk` FOREIGN KEY (`investorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_syndicationParticipantId_syndication_participants_id_fk` FOREIGN KEY (`syndicationParticipantId`) REFERENCES `syndication_participants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydown_distributions` ADD CONSTRAINT `partial_paydown_distributions_investorSubscriptionId_investor_subscriptions_id_fk` FOREIGN KEY (`investorSubscriptionId`) REFERENCES `investor_subscriptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydowns` ADD CONSTRAINT `partial_paydowns_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydowns` ADD CONSTRAINT `partial_paydowns_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `partial_paydowns` ADD CONSTRAINT `partial_paydowns_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_ledger` ADD CONSTRAINT `payment_ledger_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_ledger` ADD CONSTRAINT `payment_ledger_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_ledger` ADD CONSTRAINT `payment_ledger_transactionId_payment_transactions_id_fk` FOREIGN KEY (`transactionId`) REFERENCES `payment_transactions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_postedBy_users_id_fk` FOREIGN KEY (`postedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_scheduleId_loan_schedule_id_fk` FOREIGN KEY (`scheduleId`) REFERENCES `loan_schedule`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_vault` ADD CONSTRAINT `payment_vault_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_vault` ADD CONSTRAINT `payment_vault_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_vault` ADD CONSTRAINT `payment_vault_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payoff_requests` ADD CONSTRAINT `payoff_requests_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payoff_requests` ADD CONSTRAINT `payoff_requests_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payoff_requests` ADD CONSTRAINT `payoff_requests_requestedBy_users_id_fk` FOREIGN KEY (`requestedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_webhook_log` ADD CONSTRAINT `payroll_webhook_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_webhook_log` ADD CONSTRAINT `payroll_webhook_log_batchId_bonus_payroll_batches_id_fk` FOREIGN KEY (`batchId`) REFERENCES `bonus_payroll_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_webhook_secrets` ADD CONSTRAINT `payroll_webhook_secrets_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_webhook_secrets` ADD CONSTRAINT `payroll_webhook_secrets_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `performance_analytics` ADD CONSTRAINT `performance_analytics_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `performance_analytics` ADD CONSTRAINT `performance_analytics_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `plan_module_change_log` ADD CONSTRAINT `plan_module_change_log_planId_subscription_plans_id_fk` FOREIGN KEY (`planId`) REFERENCES `subscription_plans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `plan_module_change_log` ADD CONSTRAINT `plan_module_change_log_changedByUserId_users_id_fk` FOREIGN KEY (`changedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_case_notes` ADD CONSTRAINT `pos_case_notes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_case_notes` ADD CONSTRAINT `pos_case_notes_caseId_pos_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `pos_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_case_notes` ADD CONSTRAINT `pos_case_notes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cases` ADD CONSTRAINT `pos_cases_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_documents` ADD CONSTRAINT `pos_documents_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_documents` ADD CONSTRAINT `pos_documents_caseId_pos_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `pos_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_documents` ADD CONSTRAINT `pos_documents_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_milestones` ADD CONSTRAINT `pos_milestones_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_milestones` ADD CONSTRAINT `pos_milestones_caseId_pos_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `pos_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_milestones` ADD CONSTRAINT `pos_milestones_completedBy_users_id_fk` FOREIGN KEY (`completedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_sla_escalation_config` ADD CONSTRAINT `pos_sla_escalation_config_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_condition_templates` ADD CONSTRAINT `product_condition_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_config` ADD CONSTRAINT `product_config_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_document_templates` ADD CONSTRAINT `product_document_templates_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_eligibility_rules` ADD CONSTRAINT `product_eligibility_rules_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_fee_defaults` ADD CONSTRAINT `product_fee_defaults_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_fee_defaults` ADD CONSTRAINT `product_fee_defaults_updatedByUserId_users_id_fk` FOREIGN KEY (`updatedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_caseId_collection_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `collection_cases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `promise_to_pay` ADD CONSTRAINT `promise_to_pay_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qb_field_mapping` ADD CONSTRAINT `qb_field_mapping_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qb_integration` ADD CONSTRAINT `qb_integration_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qb_sync_log` ADD CONSTRAINT `qb_sync_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_roleId_roles_id_fk` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permissionId_permissions_id_fk` FOREIGN KEY (`permissionId`) REFERENCES `permissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `roles` ADD CONSTRAINT `roles_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_scorecardId_credit_scorecards_id_fk` FOREIGN KEY (`scorecardId`) REFERENCES `credit_scorecards`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scorecard_decisions` ADD CONSTRAINT `scorecard_decisions_runBy_users_id_fk` FOREIGN KEY (`runBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_policyId_underwriting_policies_id_fk` FOREIGN KEY (`policyId`) REFERENCES `underwriting_policies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scoring_history` ADD CONSTRAINT `scoring_history_evaluatedBy_users_id_fk` FOREIGN KEY (`evaluatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sms_log` ADD CONSTRAINT `sms_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sms_log` ADD CONSTRAINT `sms_log_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sms_log` ADD CONSTRAINT `sms_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_filedBy_users_id_fk` FOREIGN KEY (`filedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_forms` ADD CONSTRAINT `tax_forms_generatedBy_users_id_fk` FOREIGN KEY (`generatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_addon_subscriptions` ADD CONSTRAINT `tenant_addon_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD CONSTRAINT `tenantProducts_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD CONSTRAINT `tenant_settings_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_subscriptions` ADD CONSTRAINT `tenant_subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_subscriptions` ADD CONSTRAINT `tenant_subscriptions_planId_subscription_plans_id_fk` FOREIGN KEY (`planId`) REFERENCES `subscription_plans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_creditReportId_credit_reports_id_fk` FOREIGN KEY (`creditReportId`) REFERENCES `credit_reports`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tradeline_disputes` ADD CONSTRAINT `tradeline_disputes_flaggedBy_users_id_fk` FOREIGN KEY (`flaggedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_call_responses` ADD CONSTRAINT `tranche_capital_call_responses_capitalCallId_tranche_capital_calls_id_fk` FOREIGN KEY (`capitalCallId`) REFERENCES `tranche_capital_calls`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_call_responses` ADD CONSTRAINT `tranche_capital_call_responses_investorId_tranche_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `tranche_investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_calls` ADD CONSTRAINT `tranche_capital_calls_trancheId_loan_tranches_id_fk` FOREIGN KEY (`trancheId`) REFERENCES `loan_tranches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_calls` ADD CONSTRAINT `tranche_capital_calls_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_capital_calls` ADD CONSTRAINT `tranche_capital_calls_issuedBy_users_id_fk` FOREIGN KEY (`issuedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD CONSTRAINT `tranche_investors_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD CONSTRAINT `tranche_investors_trancheId_loan_tranches_id_fk` FOREIGN KEY (`trancheId`) REFERENCES `loan_tranches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_investors` ADD CONSTRAINT `tranche_investors_investorId_users_id_fk` FOREIGN KEY (`investorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_payments` ADD CONSTRAINT `tranche_payments_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_payments` ADD CONSTRAINT `tranche_payments_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tranche_payments` ADD CONSTRAINT `tranche_payments_trancheId_loan_tranches_id_fk` FOREIGN KEY (`trancheId`) REFERENCES `loan_tranches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tutorial_requests` ADD CONSTRAINT `tutorial_requests_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_policyId_underwriting_policies_id_fk` FOREIGN KEY (`policyId`) REFERENCES `underwriting_policies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_evaluations` ADD CONSTRAINT `underwriting_evaluations_runBy_users_id_fk` FOREIGN KEY (`runBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_policies` ADD CONSTRAINT `underwriting_policies_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `underwriting_policies` ADD CONSTRAINT `underwriting_policies_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_roleId_roles_id_fk` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_log` ADD CONSTRAINT `vault_charge_log_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_log` ADD CONSTRAINT `vault_charge_log_vaultId_payment_vault_id_fk` FOREIGN KEY (`vaultId`) REFERENCES `payment_vault`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_log` ADD CONSTRAINT `vault_charge_log_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_schedule` ADD CONSTRAINT `vault_charge_schedule_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_schedule` ADD CONSTRAINT `vault_charge_schedule_vaultId_payment_vault_id_fk` FOREIGN KEY (`vaultId`) REFERENCES `payment_vault`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_schedule` ADD CONSTRAINT `vault_charge_schedule_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vault_charge_schedule` ADD CONSTRAINT `vault_charge_schedule_loanId_loans_id_fk` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `w2_tax_records` ADD CONSTRAINT `w2_tax_records_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `w2_tax_records` ADD CONSTRAINT `w2_tax_records_officerId_users_id_fk` FOREIGN KEY (`officerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `webhook_events` ADD CONSTRAINT `webhook_events_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ach_mandates_tenantId` ON `ach_mandates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ach_mandates_loanId` ON `ach_mandates` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_tenantId` ON `ach_payments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_mandateId` ON `ach_payments` (`mandateId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_loanId` ON `ach_payments` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ach_payments_scheduledDate` ON `ach_payments` (`scheduledDate`);--> statement-breakpoint
CREATE INDEX `idx_agent_workflow_tenantId` ON `agent_workflow` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_agent_workflow_status` ON `agent_workflow` (`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_run_workflowId` ON `agent_workflow_run` (`workflowId`);--> statement-breakpoint
CREATE INDEX `idx_agent_run_tenantId` ON `agent_workflow_run` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_agent_run_status` ON `agent_workflow_run` (`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_step_runId` ON `agent_workflow_step_log` (`runId`);--> statement-breakpoint
CREATE INDEX `idx_agent_step_tenantId` ON `agent_workflow_step_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_adl_dealId` ON `ai_decision_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_adl_tenantId` ON `ai_decision_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_adl_createdAt` ON `ai_decision_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_alert_thresholds_tenantId` ON `alert_thresholds` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_audit_log_tenantId` ON `audit_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_audit_log_userId` ON `audit_log` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_audit_log_entityType` ON `audit_log` (`entityType`);--> statement-breakpoint
CREATE INDEX `idx_audit_log_createdAt` ON `audit_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_audit_log_tenantId_createdAt` ON `audit_log` (`tenantId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_automation_logs_tenantId` ON `automation_logs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_automation_logs_ruleId` ON `automation_logs` (`ruleId`);--> statement-breakpoint
CREATE INDEX `idx_automation_logs_executedAt` ON `automation_logs` (`executedAt`);--> statement-breakpoint
CREATE INDEX `idx_automation_rules_tenantId` ON `automation_rules` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_automation_rules_trigger` ON `automation_rules` (`trigger`);--> statement-breakpoint
CREATE INDEX `idx_batches_tenantId` ON `bonus_payroll_batches` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_batches_batchDate` ON `bonus_payroll_batches` (`batchDate`);--> statement-breakpoint
CREATE INDEX `idx_batches_status` ON `bonus_payroll_batches` (`status`);--> statement-breakpoint
CREATE INDEX `idx_batches_payrollProvider` ON `bonus_payroll_batches` (`payrollProvider`);--> statement-breakpoint
CREATE INDEX `idx_items_batchId` ON `bonus_payroll_items` (`batchId`);--> statement-breakpoint
CREATE INDEX `idx_items_officerId` ON `bonus_payroll_items` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_items_status` ON `bonus_payroll_items` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bal_tenantId` ON `borrower_access_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bal_loanId` ON `borrower_access_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bal_loggedInAt` ON `borrower_access_log` (`loggedInAt`);--> statement-breakpoint
CREATE INDEX `idx_bal_borrowerEmail` ON `borrower_access_log` (`borrowerEmail`);--> statement-breakpoint
CREATE INDEX `idx_bal_loanId` ON `borrower_activity_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bal_tenantId` ON `borrower_activity_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_doc_requests_loanId` ON `borrower_doc_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_doc_requests_tenantId` ON `borrower_doc_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_messages_loanId` ON `borrower_messages` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_messages_tenantId` ON `borrower_messages` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bnp_loanId` ON `borrower_notification_prefs` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bnp_tenantId` ON `borrower_notification_prefs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_notifications_loanId` ON `borrower_notifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_notifications_tenantId` ON `borrower_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_otp_loanId` ON `borrower_otp_codes` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_otp_email` ON `borrower_otp_codes` (`email`);--> statement-breakpoint
CREATE INDEX `idx_bpr_loanId` ON `borrower_payment_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bpr_tenantId` ON `borrower_payment_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bpr_status` ON `borrower_payment_requests` (`status`);--> statement-breakpoint
CREATE INDEX `idx_brl_loanId` ON `borrower_reengagement_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_brl_tenantId` ON `borrower_reengagement_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_sessions_token` ON `borrower_sessions` (`token`);--> statement-breakpoint
CREATE INDEX `idx_borrower_sessions_loanId` ON `borrower_sessions` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bstmt_loanId` ON `borrower_statements` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bstmt_tenantId` ON `borrower_statements` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_submitted_docs_loanId` ON `borrower_submitted_docs` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_borrower_submitted_docs_tenantId` ON `borrower_submitted_docs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bsreply_requestId` ON `borrower_support_replies` (`requestId`);--> statement-breakpoint
CREATE INDEX `idx_bsreply_tenantId` ON `borrower_support_replies` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bsr_tenantId` ON `borrower_support_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bsr_loanId` ON `borrower_support_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bsr_status` ON `borrower_support_requests` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bsr_priority` ON `borrower_support_requests` (`priority`);--> statement-breakpoint
CREATE INDEX `idx_bal_tenantId` ON `broker_activity_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bal_brokerId` ON `broker_activity_log` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bal_eventType` ON `broker_activity_log` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_bal_createdAt` ON `broker_activity_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_bc_tenantId` ON `broker_commissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bc_brokerId` ON `broker_commissions` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bc_brokerageId` ON `broker_commissions` (`brokerageId`);--> statement-breakpoint
CREATE INDEX `idx_bc_status` ON `broker_commissions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bds_tenantId` ON `broker_deal_submissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bds_brokerId` ON `broker_deal_submissions` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bds_status` ON `broker_deal_submissions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bpn_brokerId` ON `broker_portal_notifications` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bpn_tenantId` ON `broker_portal_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bpn_isRead` ON `broker_portal_notifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `idx_bps_brokerId` ON `broker_portal_sessions` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_bsa_submissionId` ON `broker_submission_attachments` (`submissionId`);--> statement-breakpoint
CREATE INDEX `idx_bsa_tenantId` ON `broker_submission_attachments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_brokerages_tenantId` ON `brokerages` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_brokerages_status` ON `brokerages` (`status`);--> statement-breakpoint
CREATE INDEX `idx_brokerages_parentBrokerageId` ON `brokerages` (`parentBrokerageId`);--> statement-breakpoint
CREATE INDEX `idx_brokers_tenantId` ON `brokers` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_brokers_brokerageId` ON `brokers` (`brokerageId`);--> statement-breakpoint
CREATE INDEX `idx_brokers_status` ON `brokers` (`status`);--> statement-breakpoint
CREATE INDEX `idx_bulk_stmt_jobs_tenantId` ON `bulk_statement_jobs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bulk_stmt_jobs_status` ON `bulk_statement_jobs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_cc_responses_capitalCallId` ON `capital_call_responses` (`capitalCallId`);--> statement-breakpoint
CREATE INDEX `idx_cc_responses_investorId` ON `capital_call_responses` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_ccrt_tenantId` ON `capital_call_revoked_tokens` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ccrt_capitalCallId` ON `capital_call_revoked_tokens` (`capitalCallId`);--> statement-breakpoint
CREATE INDEX `idx_ccrt_tokenFingerprint` ON `capital_call_revoked_tokens` (`tokenFingerprint`);--> statement-breakpoint
CREATE INDEX `idx_capital_calls_fundId` ON `capital_calls` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_capital_calls_status` ON `capital_calls` (`status`);--> statement-breakpoint
CREATE INDEX `idx_interventions_tenantId` ON `coaching_interventions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_interventions_officerId` ON `coaching_interventions` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_interventions_coachId` ON `coaching_interventions` (`coachId`);--> statement-breakpoint
CREATE INDEX `idx_interventions_status` ON `coaching_interventions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_coll_activities_caseId` ON `collection_activities` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_coll_activities_tenantId` ON `collection_activities` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_tenantId` ON `collection_cases` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_loanId` ON `collection_cases` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_status` ON `collection_cases` (`status`);--> statement-breakpoint
CREATE INDEX `idx_coll_cases_assignedTo` ON `collection_cases` (`assignedTo`);--> statement-breakpoint
CREATE INDEX `idx_coll_strategies_tenantId` ON `collection_strategies` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cal_tenantId` ON `collections_agent_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cal_caseId` ON `collections_agent_log` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_cal_loanId` ON `collections_agent_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_cal_executedAt` ON `collections_agent_log` (`executedAt`);--> statement-breakpoint
CREATE INDEX `idx_cal_action` ON `collections_agent_log` (`action`);--> statement-breakpoint
CREATE INDEX `idx_cal_outcome` ON `collections_agent_log` (`outcome`);--> statement-breakpoint
CREATE INDEX `idx_cap_tenantId` ON `collections_agent_playbooks` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cap_isActive` ON `collections_agent_playbooks` (`isActive`);--> statement-breakpoint
CREATE INDEX `idx_cars_tenantId` ON `collections_agent_run_summary` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cars_startedAt` ON `collections_agent_run_summary` (`startedAt`);--> statement-breakpoint
CREATE INDEX `idx_cars_triggeredBy` ON `collections_agent_run_summary` (`triggeredBy`);--> statement-breakpoint
CREATE INDEX `idx_crl_tenantId` ON `collections_rebalance_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_crl_appliedAt` ON `collections_rebalance_log` (`appliedAt`);--> statement-breakpoint
CREATE INDEX `idx_crl_fromAssigneeId` ON `collections_rebalance_log` (`fromAssigneeId`);--> statement-breakpoint
CREATE INDEX `idx_crl_toAssigneeId` ON `collections_rebalance_log` (`toAssigneeId`);--> statement-breakpoint
CREATE INDEX `idx_cd_commissionId` ON `commission_disputes` (`commissionId`);--> statement-breakpoint
CREATE INDEX `idx_cd_brokerId` ON `commission_disputes` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_cd_tenantId` ON `commission_disputes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cd_status` ON `commission_disputes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_cd_loanId` ON `construction_draws` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_cd_dealId` ON `construction_draws` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_cd_tenantId` ON `construction_draws` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_cd_status` ON `construction_draws` (`status`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_tenantId` ON `copilot_click_event` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_userId` ON `copilot_click_event` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_query` ON `copilot_click_event` (`query`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_resultType` ON `copilot_click_event` (`resultType`);--> statement-breakpoint
CREATE INDEX `idx_copilot_click_clickedAt` ON `copilot_click_event` (`clickedAt`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_tenantId` ON `copilot_conversations` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_userId` ON `copilot_conversations` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_contextType_contextId` ON `copilot_conversations` (`contextType`,`contextId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_conv_updatedAt` ON `copilot_conversations` (`updatedAt`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_tenantId` ON `copilot_export_logs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_userId` ON `copilot_export_logs` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_conversationId` ON `copilot_export_logs` (`conversationId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_export_exportedAt` ON `copilot_export_logs` (`exportedAt`);--> statement-breakpoint
CREATE INDEX `idx_copilot_query_tenantId` ON `copilot_search_query_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_query_userId` ON `copilot_search_query_log` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_copilot_query_createdAt` ON `copilot_search_query_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_credit_reports_tenantId` ON `credit_reports` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_credit_reports_dealId` ON `credit_reports` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_credit_reports_status` ON `credit_reports` (`status`);--> statement-breakpoint
CREATE INDEX `idx_scorecards_tenantId` ON `credit_scorecards` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_scorecards_isActive` ON `credit_scorecards` (`isActive`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_tenantId` ON `custom_prompt_library` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_createdBy` ON `custom_prompt_library` (`createdBy`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_category` ON `custom_prompt_library` (`category`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_contextType` ON `custom_prompt_library` (`contextType`);--> statement-breakpoint
CREATE INDEX `idx_prompt_library_isPublic` ON `custom_prompt_library` (`isPublic`);--> statement-breakpoint
CREATE INDEX `idx_dba_tenantId` ON `deal_broker_assignments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dba_brokerId` ON `deal_broker_assignments` (`brokerId`);--> statement-breakpoint
CREATE INDEX `idx_dba_brokerageId` ON `deal_broker_assignments` (`brokerageId`);--> statement-breakpoint
CREATE INDEX `idx_deal_conditions_dealId` ON `deal_conditions` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_conditions_status` ON `deal_conditions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_deal_disclosures_tenantId` ON `deal_disclosures` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_deal_disclosures_dealId` ON `deal_disclosures` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_disclosures_status` ON `deal_disclosures` (`status`);--> statement-breakpoint
CREATE INDEX `idx_deal_documents_dealId` ON `deal_documents` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_documents_status` ON `deal_documents` (`status`);--> statement-breakpoint
CREATE INDEX `idx_deal_memos_deal` ON `deal_memos` (`deal_id`,`tenant_id`);--> statement-breakpoint
CREATE INDEX `idx_deal_memos_tenant` ON `deal_memos` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `idx_deal_notes_dealId` ON `deal_notes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_ds_dealId` ON `deal_screenings` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_ds_tenantId` ON `deal_screenings` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ds_status` ON `deal_screenings` (`status`);--> statement-breakpoint
CREATE INDEX `idx_ds_createdAt` ON `deal_screenings` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_tenantId` ON `deal_structuring_audit_trail` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_dealId` ON `deal_structuring_audit_trail` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_userId` ON `deal_structuring_audit_trail` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_changeType` ON `deal_structuring_audit_trail` (`changeType`);--> statement-breakpoint
CREATE INDEX `idx_structuring_audit_createdAt` ON `deal_structuring_audit_trail` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_syndications_tenantId` ON `deal_syndications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_syndications_dealId` ON `deal_syndications` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_dt_dealId` ON `deal_tasks` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_dt_tenantId` ON `deal_tasks` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dt_assignedTo` ON `deal_tasks` (`assignedTo`);--> statement-breakpoint
CREATE INDEX `idx_dt_status` ON `deal_tasks` (`status`);--> statement-breakpoint
CREATE INDEX `idx_dt_dueDate` ON `deal_tasks` (`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_deal_timeline_dealId` ON `deal_timeline` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_deal_timeline_createdAt` ON `deal_timeline` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_deals_tenantId` ON `deals` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_deals_leadId` ON `deals` (`leadId`);--> statement-breakpoint
CREATE INDEX `idx_deals_stage` ON `deals` (`stage`);--> statement-breakpoint
CREATE INDEX `idx_deals_assignedLO` ON `deals` (`assignedLO`);--> statement-breakpoint
CREATE INDEX `idx_deals_assignedUW` ON `deals` (`assignedUW`);--> statement-breakpoint
CREATE INDEX `idx_deals_loanNumber` ON `deals` (`loanNumber`);--> statement-breakpoint
CREATE INDEX `idx_deals_tenant_createdAt` ON `deals` (`tenantId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_dn_loanId` ON `delinquency_notices` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_dn_tenantId` ON `delinquency_notices` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dn_sentAt` ON `delinquency_notices` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_digest_send_log_userId` ON `digest_send_log` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_digest_send_log_sentAt` ON `digest_send_log` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_digest_send_log_status` ON `digest_send_log` (`status`);--> statement-breakpoint
CREATE INDEX `idx_disclosure_templates_tenantId` ON `disclosure_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dist_alloc_distributionId` ON `distribution_allocations` (`distributionId`);--> statement-breakpoint
CREATE INDEX `idx_dist_alloc_investorId` ON `distribution_allocations` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_distributions_fundId` ON `distributions` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_distributions_status` ON `distributions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_field_jobId` ON `doc_ingestion_field` (`jobId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_field_tenantId` ON `doc_ingestion_field` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_tenantId` ON `doc_ingestion_job` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_loanId` ON `doc_ingestion_job` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_dealId` ON `doc_ingestion_job` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_doc_ingestion_job_status` ON `doc_ingestion_job` (`status`);--> statement-breakpoint
CREATE INDEX `idx_doc_templates_tenantId` ON `doc_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_doc_templates_category` ON `doc_templates` (`category`);--> statement-breakpoint
CREATE INDEX `idx_doc_annotation_jobId` ON `document_annotation` (`jobId`);--> statement-breakpoint
CREATE INDEX `idx_doc_annotation_tenantId` ON `document_annotation` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_da_drawId` ON `draw_attachments` (`drawId`);--> statement-breakpoint
CREATE INDEX `idx_da_loanId` ON `draw_attachments` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_da_tenantId` ON `draw_attachments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dcr_commentId` ON `draw_comment_reactions` (`commentId`);--> statement-breakpoint
CREATE INDEX `idx_dcr_tenantId` ON `draw_comment_reactions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dc_drawId` ON `draw_comments` (`drawId`);--> statement-breakpoint
CREATE INDEX `idx_dc_tenantId` ON `draw_comments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dst_tenantId` ON `draw_schedule_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_dst_productId` ON `draw_schedule_templates` (`loanProductId`);--> statement-breakpoint
CREATE INDEX `idx_dsh_drawId` ON `draw_status_history` (`drawId`);--> statement-breakpoint
CREATE INDEX `idx_dsh_tenantId` ON `draw_status_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_steps_campaignId` ON `drip_campaign_steps` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_drip_steps_tenantId` ON `drip_campaign_steps` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_campaigns_tenantId` ON `drip_campaigns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_campaigns_status` ON `drip_campaigns` (`status`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_campaignId` ON `drip_enrollments` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_tenantId` ON `drip_enrollments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_nextSendAt` ON `drip_enrollments` (`nextSendAt`);--> statement-breakpoint
CREATE INDEX `idx_drip_enrollments_status` ON `drip_enrollments` (`status`);--> statement-breakpoint
CREATE INDEX `idx_drip_send_log_enrollmentId` ON `drip_send_log` (`enrollmentId`);--> statement-breakpoint
CREATE INDEX `idx_drip_send_log_campaignId` ON `drip_send_log` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_drip_send_log_tenantId` ON `drip_send_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_esign_tenantId` ON `esign_envelopes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_esign_dealId` ON `esign_envelopes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_esign_loanId` ON `esign_envelopes` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_esign_status` ON `esign_envelopes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_esign_externalId` ON `esign_envelopes` (`externalEnvelopeId`);--> statement-breakpoint
CREATE INDEX `idx_eligibility_overrides_tenantId` ON `eligibility_overrides` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_eligibility_overrides_dealId` ON `eligibility_overrides` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_campaigns_tenantId` ON `email_campaigns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_campaigns_campaignType` ON `email_campaigns` (`campaignType`);--> statement-breakpoint
CREATE INDEX `idx_campaigns_createdAt` ON `email_campaigns` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_tenantId` ON `email_delivery_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_campaignId` ON `email_delivery_events` (`campaignId`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_emailId` ON `email_delivery_events` (`emailId`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_eventType` ON `email_delivery_events` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_delivery_events_timestamp` ON `email_delivery_events` (`timestamp`);--> statement-breakpoint
CREATE INDEX `idx_el_toAddress` ON `email_log` (`toAddress`);--> statement-breakpoint
CREATE INDEX `idx_el_status` ON `email_log` (`status`);--> statement-breakpoint
CREATE INDEX `idx_el_sentAt` ON `email_log` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_el_tenantId` ON `email_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_field_templateId` ON `envelope_template_fields` (`templateId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_field_tenantId` ON `envelope_template_fields` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_tenantId` ON `envelope_templates` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_env_tmpl_createdBy` ON `envelope_templates` (`createdBy`);--> statement-breakpoint
CREATE INDEX `idx_escrow_account_loanId` ON `escrow_account` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_account_tenantId` ON `escrow_account` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_disb_accountId` ON `escrow_disbursement` (`escrowAccountId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_disb_tenantId` ON `escrow_disbursement` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_disb_dueDate` ON `escrow_disbursement` (`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_escrow_schedule_accountId` ON `escrow_schedule` (`escrowAccountId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_schedule_tenantId` ON `escrow_schedule` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_schedule_nextRunAt` ON `escrow_schedule` (`nextRunAt`);--> statement-breakpoint
CREATE INDEX `idx_escrow_sched_log_scheduleId` ON `escrow_schedule_log` (`scheduleId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_sched_log_tenantId` ON `escrow_schedule_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_txn_accountId` ON `escrow_transaction` (`escrowAccountId`);--> statement-breakpoint
CREATE INDEX `idx_escrow_txn_tenantId` ON `escrow_transaction` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_erl_envelopeId` ON `esign_reminder_log` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_erl_tenantId` ON `esign_reminder_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_erl_createdAt` ON `esign_reminder_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_fee_config_tenantId` ON `fee_config` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_frl_dealId` ON `fee_receipt_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_frl_tenantId` ON `fee_receipt_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_frl_sentAt` ON `fee_receipt_log` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_frml_dealId` ON `fee_reminder_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_frml_tenantId` ON `fee_reminder_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_frml_sentAt` ON `fee_reminder_log` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_fpu_presetId` ON `filter_preset_uses` (`presetId`);--> statement-breakpoint
CREATE INDEX `idx_fpu_tenantId_userId` ON `filter_preset_uses` (`tenantId`,`userId`);--> statement-breakpoint
CREATE INDEX `idx_fp_tenantId_userId_page` ON `filter_presets` (`tenantId`,`userId`,`page`);--> statement-breakpoint
CREATE INDEX `idx_fp_tenantId_page_shared` ON `filter_presets` (`tenantId`,`page`,`isShared`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_tenantId` ON `fire_submissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_taxYear` ON `fire_submissions` (`taxYear`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_formType` ON `fire_submissions` (`formType`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_status` ON `fire_submissions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_fire_sub_exportedBy` ON `fire_submissions` (`exportedBy`);--> statement-breakpoint
CREATE INDEX `idx_fund_loans_fundId` ON `fund_loans` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_fund_loans_loanId` ON `fund_loans` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_nav_history_fundId` ON `fund_nav_history` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_nav_history_calculatedAt` ON `fund_nav_history` (`calculatedAt`);--> statement-breakpoint
CREATE INDEX `idx_funds_tenantId` ON `funds` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_funds_status` ON `funds` (`status`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_tenantId` ON `generated_docs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_dealId` ON `generated_docs` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_loanId` ON `generated_docs` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_generated_docs_templateId` ON `generated_docs` (`templateId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_tenantId` ON `help_analytics` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_userId` ON `help_analytics` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_pageId` ON `help_analytics` (`pageId`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_eventType` ON `help_analytics` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_help_analytics_createdAt` ON `help_analytics` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_help_content_tenantId` ON `help_content_management` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_help_content_templateId` ON `help_content_management` (`templateId`);--> statement-breakpoint
CREATE INDEX `idx_help_content_pageId` ON `help_content_management` (`pageId`);--> statement-breakpoint
CREATE INDEX `idx_help_content_isActive` ON `help_content_management` (`isActive`);--> statement-breakpoint
CREATE INDEX `idx_hmda_tenantId` ON `hmda_data` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_hmda_loanId` ON `hmda_data` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_hmda_dealId` ON `hmda_data` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_hmda_filingYear` ON `hmda_data` (`filingYear`);--> statement-breakpoint
CREATE INDEX `idx_hmda_status` ON `hmda_data` (`status`);--> statement-breakpoint
CREATE INDEX `idx_hmda_actionTaken` ON `hmda_data` (`actionTaken`);--> statement-breakpoint
CREATE INDEX `idx_hel_tenantId_filingYear` ON `hmda_export_log` (`tenantId`,`filingYear`);--> statement-breakpoint
CREATE INDEX `idx_hel_exportedAt` ON `hmda_export_log` (`exportedAt`);--> statement-breakpoint
CREATE INDEX `idx_hrl_tenantId` ON `hmda_review_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_hrl_reviewStatus` ON `hmda_review_log` (`reviewStatus`);--> statement-breakpoint
CREATE INDEX `idx_hvs_tenantId_filingYear` ON `hmda_validation_snapshots` (`tenantId`,`filingYear`);--> statement-breakpoint
CREATE INDEX `idx_hvs_snapshotDate` ON `hmda_validation_snapshots` (`snapshotDate`);--> statement-breakpoint
CREATE INDEX `idx_impersonate_superAdminId` ON `impersonation_sessions` (`superAdminId`);--> statement-breakpoint
CREATE INDEX `idx_impersonate_targetTenantId` ON `impersonation_sessions` (`targetTenantId`);--> statement-breakpoint
CREATE INDEX `idx_ifes_formId` ON `intake_form_export_schedules` (`formId`);--> statement-breakpoint
CREATE INDEX `idx_ifes_tenantId` ON `intake_form_export_schedules` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ifs_formId` ON `intake_form_submissions` (`formId`);--> statement-breakpoint
CREATE INDEX `idx_ifs_leadId` ON `intake_form_submissions` (`leadId`);--> statement-breakpoint
CREATE INDEX `idx_ifs_tenantId` ON `intake_form_submissions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_integration_tenantId` ON `integration_settings` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ial_tenantId` ON `investor_access_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ial_investorId` ON `investor_access_log` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_ial_loggedInAt` ON `investor_access_log` (`loggedInAt`);--> statement-breakpoint
CREATE INDEX `idx_ial_investorEmail` ON `investor_access_log` (`investorEmail`);--> statement-breakpoint
CREATE INDEX `idx_inv_docs_tenantId` ON `investor_documents` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_docs_investorId` ON `investor_documents` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_inv_docs_status` ON `investor_documents` (`status`);--> statement-breakpoint
CREATE INDEX `idx_fund_notif_prefs_tenantId` ON `investor_fund_notification_prefs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_tenantId` ON `investor_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_investorId` ON `investor_notifications` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_loanId` ON `investor_notifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_inv_notif_eventType` ON `investor_notifications` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_investor_otp_investorId` ON `investor_otp_codes` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_investor_otp_email` ON `investor_otp_codes` (`email`);--> statement-breakpoint
CREATE INDEX `idx_passkeys_investorId` ON `investor_passkeys` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_passkeys_tenantId` ON `investor_passkeys` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_passkeys_credentialId` ON `investor_passkeys` (`credentialId`);--> statement-breakpoint
CREATE INDEX `idx_push_subs_tenantId` ON `investor_push_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_push_subs_investorId` ON `investor_push_subscriptions` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_inv_repl_audit_replacementId` ON `investor_replacement_audit` (`replacementId`);--> statement-breakpoint
CREATE INDEX `idx_inv_repl_audit_tenantId` ON `investor_replacement_audit` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_tenantId` ON `investor_replacements` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_status` ON `investor_replacements` (`status`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_syndicationParticipantId` ON `investor_replacements` (`syndicationParticipantId`);--> statement-breakpoint
CREATE INDEX `idx_inv_replacements_investorSubscriptionId` ON `investor_replacements` (`investorSubscriptionId`);--> statement-breakpoint
CREATE INDEX `idx_investor_sessions_token` ON `investor_sessions` (`token`);--> statement-breakpoint
CREATE INDEX `idx_investor_sessions_investorId` ON `investor_sessions` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_stmt_history_investorId` ON `investor_statement_history` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_stmt_history_tenantId` ON `investor_statement_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_stmt_history_generatedAt` ON `investor_statement_history` (`generatedAt`);--> statement-breakpoint
CREATE INDEX `idx_subscriptions_investorId` ON `investor_subscriptions` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_subscriptions_fundId` ON `investor_subscriptions` (`fundId`);--> statement-breakpoint
CREATE INDEX `idx_webauthn_challenges_investorId` ON `investor_webauthn_challenges` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_webauthn_challenges_challenge` ON `investor_webauthn_challenges` (`challenge`);--> statement-breakpoint
CREATE INDEX `idx_investors_tenantId` ON `investors` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_investors_email` ON `investors` (`email`);--> statement-breakpoint
CREATE INDEX `idx_investors_kycStatus` ON `investors` (`kycStatus`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_tenantId` ON `kyc_documents` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_verificationId` ON `kyc_documents` (`verificationId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_type` ON `kyc_documents` (`documentType`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_status` ON `kyc_documents` (`status`);--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_expiresAt` ON `kyc_documents` (`expiresAt`);--> statement-breakpoint
CREATE INDEX `idx_kyc_tenantId` ON `kyc_verifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_dealId` ON `kyc_verifications` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_loanId` ON `kyc_verifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_kyc_status` ON `kyc_verifications` (`status`);--> statement-breakpoint
CREATE INDEX `idx_lead_activities_leadId` ON `lead_activities` (`leadId`);--> statement-breakpoint
CREATE INDEX `idx_lead_activities_tenantId` ON `lead_activities` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lil_tenantId` ON `lead_import_logs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lil_userId` ON `lead_import_logs` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_lil_createdAt` ON `lead_import_logs` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_liff_formId` ON `lead_intake_form_fields` (`formId`);--> statement-breakpoint
CREATE INDEX `idx_liff_sortOrder` ON `lead_intake_form_fields` (`sortOrder`);--> statement-breakpoint
CREATE INDEX `idx_lif_tenantId` ON `lead_intake_forms` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lead_notes_leadId` ON `lead_notes` (`leadId`);--> statement-breakpoint
CREATE INDEX `idx_leads_tenantId` ON `leads` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_leads_assignedTo` ON `leads` (`assignedTo`);--> statement-breakpoint
CREATE INDEX `idx_leads_status` ON `leads` (`status`);--> statement-breakpoint
CREATE INDEX `idx_leads_createdAt` ON `leads` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_digest_prefs_tenantId` ON `lender_notification_digest_prefs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_digest_prefs_frequency` ON `lender_notification_digest_prefs` (`digestFrequency`);--> statement-breakpoint
CREATE INDEX `idx_lender_notif_userId` ON `lender_notifications` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_lender_notif_tenantId` ON `lender_notifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lender_notif_user_tenant_archived_created` ON `lender_notifications` (`userId`,`tenantId`,`isArchived`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_lender_push_userId` ON `lender_push_subscriptions` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_lender_push_tenantId` ON `lender_push_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_loan_fees_loanId` ON `loan_fees` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_loan_fees_status` ON `loan_fees` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loan_modifications_loanId` ON `loan_modifications` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_loan_modifications_tenantId` ON `loan_modifications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_loan_modifications_status` ON `loan_modifications` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loan_products_tenantId` ON `loan_products` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lrh_loanId` ON `loan_risk_history` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_lrh_tenantId` ON `loan_risk_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lrh_scoredAt` ON `loan_risk_history` (`scoredAt`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_loanId` ON `loan_schedule` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_dueDate` ON `loan_schedule` (`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_status` ON `loan_schedule` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_tenant_status_dueDate` ON `loan_schedule` (`tenantId`,`status`,`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_lt_tenantId` ON `loan_tranches` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_lt_loanId` ON `loan_tranches` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_lt_priority` ON `loan_tranches` (`priority`);--> statement-breakpoint
CREATE INDEX `idx_loans_tenantId` ON `loans` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_loans_dealId` ON `loans` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_loans_status` ON `loans` (`status`);--> statement-breakpoint
CREATE INDEX `idx_loans_loanNumber` ON `loans` (`loanNumber`);--> statement-breakpoint
CREATE INDEX `idx_loans_nextPaymentDate` ON `loans` (`nextPaymentDate`);--> statement-breakpoint
CREATE INDEX `idx_loans_autoPayEnabled` ON `loans` (`autoPayEnabled`);--> statement-breakpoint
CREATE INDEX `idx_feedback_sessionId` ON `mentorship_feedback` (`sessionId`);--> statement-breakpoint
CREATE INDEX `idx_feedback_feedbackType` ON `mentorship_feedback` (`feedbackType`);--> statement-breakpoint
CREATE INDEX `idx_feedback_createdBy` ON `mentorship_feedback` (`createdBy`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_tenantId` ON `mentorship_programs` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_mentorId` ON `mentorship_programs` (`mentorId`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_menteeId` ON `mentorship_programs` (`menteeId`);--> statement-breakpoint
CREATE INDEX `idx_mentorship_status` ON `mentorship_programs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_sessions_programId` ON `mentorship_sessions` (`programId`);--> statement-breakpoint
CREATE INDEX `idx_sessions_sessionDate` ON `mentorship_sessions` (`sessionDate`);--> statement-breakpoint
CREATE INDEX `idx_mod_history_loanId` ON `modification_history` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_mod_history_modificationId` ON `modification_history` (`modificationId`);--> statement-breakpoint
CREATE INDEX `idx_mod_history_tenantId` ON `modification_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_audit_envelopeId` ON `native_audit_events` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_native_audit_tenantId` ON `native_audit_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_audit_signerId` ON `native_audit_events` (`signerId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_tenantId` ON `native_envelopes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_dealId` ON `native_envelopes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_loanId` ON `native_envelopes` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_native_env_status` ON `native_envelopes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_native_env_token` ON `native_envelopes` (`signingToken`);--> statement-breakpoint
CREATE INDEX `idx_native_field_envelopeId` ON `native_signature_fields` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_native_field_signerId` ON `native_signature_fields` (`signerId`);--> statement-breakpoint
CREATE INDEX `idx_native_field_tenantId` ON `native_signature_fields` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_envelopeId` ON `native_signers` (`envelopeId`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_tenantId` ON `native_signers` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_token` ON `native_signers` (`signerToken`);--> statement-breakpoint
CREATE INDEX `idx_native_signer_status` ON `native_signers` (`status`);--> statement-breakpoint
CREATE INDEX `idx_nsl_noteSaleId` ON `note_sale_loans` (`note_sale_id`);--> statement-breakpoint
CREATE INDEX `idx_nsl_loanId` ON `note_sale_loans` (`loan_id`);--> statement-breakpoint
CREATE INDEX `idx_ns_tenantId` ON `note_sales` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `idx_ns_status` ON `note_sales` (`status`);--> statement-breakpoint
CREATE INDEX `idx_ns_referenceNumber` ON `note_sales` (`reference_number`);--> statement-breakpoint
CREATE INDEX `idx_nsf_events_loanId` ON `nsf_events` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_nsf_events_tenantId` ON `nsf_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_nsf_events_status` ON `nsf_events` (`status`);--> statement-breakpoint
CREATE INDEX `idx_nsf_events_occurredAt` ON `nsf_events` (`occurredAt`);--> statement-breakpoint
CREATE INDEX `idx_nsf_letters_nsfEventId` ON `nsf_letters` (`nsfEventId`);--> statement-breakpoint
CREATE INDEX `idx_nsf_letters_loanId` ON `nsf_letters` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_tenantId` ON `onboarding_stats` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_userId` ON `onboarding_stats` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_tourName` ON `onboarding_stats` (`tourName`);--> statement-breakpoint
CREATE INDEX `idx_onboarding_stats_createdAt` ON `onboarding_stats` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_ppd_paydownId` ON `partial_paydown_distributions` (`paydownId`);--> statement-breakpoint
CREATE INDEX `idx_ppd_tenantId` ON `partial_paydown_distributions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ppd_investorId` ON `partial_paydown_distributions` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_pp_tenantId` ON `partial_paydowns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pp_loanId` ON `partial_paydowns` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_pp_status` ON `partial_paydowns` (`status`);--> statement-breakpoint
CREATE INDEX `idx_pp_paydownDate` ON `partial_paydowns` (`paydownDate`);--> statement-breakpoint
CREATE INDEX `idx_ledger_loanId` ON `payment_ledger` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ledger_transactionId` ON `payment_ledger` (`transactionId`);--> statement-breakpoint
CREATE INDEX `idx_ledger_entryDate` ON `payment_ledger` (`entryDate`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_loanId` ON `payment_transactions` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_tenantId` ON `payment_transactions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_paymentDate` ON `payment_transactions` (`paymentDate`);--> statement-breakpoint
CREATE INDEX `idx_payment_tx_status` ON `payment_transactions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_payment_vault_tenantId` ON `payment_vault` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_payment_vault_dealId` ON `payment_vault` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_payment_vault_stripeCustomerId` ON `payment_vault` (`stripeCustomerId`);--> statement-breakpoint
CREATE INDEX `idx_payoff_requests_tenantId` ON `payoff_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_payoff_requests_loanId` ON `payoff_requests` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_payoff_requests_status` ON `payoff_requests` (`status`);--> statement-breakpoint
CREATE INDEX `idx_pwl_tenantId` ON `payroll_webhook_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pwl_batchId` ON `payroll_webhook_log` (`batchId`);--> statement-breakpoint
CREATE INDEX `idx_pwl_provider` ON `payroll_webhook_log` (`provider`);--> statement-breakpoint
CREATE INDEX `idx_pwl_receivedAt` ON `payroll_webhook_log` (`receivedAt`);--> statement-breakpoint
CREATE INDEX `idx_pws_tenantId` ON `payroll_webhook_secrets` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pws_provider` ON `payroll_webhook_secrets` (`provider`);--> statement-breakpoint
CREATE INDEX `idx_analytics_tenantId` ON `performance_analytics` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_analytics_officerId` ON `performance_analytics` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_analytics_metricType` ON `performance_analytics` (`metricType`);--> statement-breakpoint
CREATE INDEX `idx_analytics_interventionStatus` ON `performance_analytics` (`interventionStatus`);--> statement-breakpoint
CREATE INDEX `idx_permissions_module` ON `permissions` (`module`);--> statement-breakpoint
CREATE INDEX `idx_permissions_code` ON `permissions` (`code`);--> statement-breakpoint
CREATE INDEX `idx_plaid_accounts_itemId` ON `plaid_accounts` (`plaidItemId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_accounts_tenantId` ON `plaid_accounts` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_items_tenantId` ON `plaid_items` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_items_dealId` ON `plaid_items` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_items_loanId` ON `plaid_items` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_txn_accountId` ON `plaid_transactions` (`plaidAccountId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_txn_tenantId` ON `plaid_transactions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_txn_date` ON `plaid_transactions` (`date`);--> statement-breakpoint
CREATE INDEX `idx_plan_module_log_planId` ON `plan_module_change_log` (`planId`);--> statement-breakpoint
CREATE INDEX `idx_plan_module_log_changedAt` ON `plan_module_change_log` (`changedAt`);--> statement-breakpoint
CREATE INDEX `idx_plan_module_log_userId` ON `plan_module_change_log` (`changedByUserId`);--> statement-breakpoint
CREATE INDEX `idx_pal_tenantCase` ON `pos_audit_log` (`tenantId`,`caseId`);--> statement-breakpoint
CREATE INDEX `idx_pal_occurredAt` ON `pos_audit_log` (`occurredAt`);--> statement-breakpoint
CREATE INDEX `idx_posn_caseId` ON `pos_case_notes` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_posn_tenantId` ON `pos_case_notes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pos_tenantId` ON `pos_cases` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_pos_loanId` ON `pos_cases` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_pos_stage` ON `pos_cases` (`stage`);--> statement-breakpoint
CREATE INDEX `idx_pos_assignedTo` ON `pos_cases` (`assignedTo`);--> statement-breakpoint
CREATE INDEX `idx_posd_caseId` ON `pos_documents` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_posd_tenantId` ON `pos_documents` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_posm_caseId` ON `pos_milestones` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_posm_tenantId` ON `pos_milestones` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_psec_tenantId` ON `pos_sla_escalation_config` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_product_cond_templates_tenant_code` ON `product_condition_templates` (`tenantId`,`productCode`);--> statement-breakpoint
CREATE INDEX `idx_product_doc_templates_tenant_code` ON `product_document_templates` (`tenantId`,`productCode`);--> statement-breakpoint
CREATE INDEX `idx_product_elig_rules_tenant_code` ON `product_eligibility_rules` (`tenantId`,`productCode`);--> statement-breakpoint
CREATE INDEX `idx_product_fee_defaults_tenant_code` ON `product_fee_defaults` (`tenantId`,`productCode`);--> statement-breakpoint
CREATE INDEX `idx_ptp_tenantId` ON `promise_to_pay` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_caseId` ON `promise_to_pay` (`caseId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_loanId` ON `promise_to_pay` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_ptp_status` ON `promise_to_pay` (`status`);--> statement-breakpoint
CREATE INDEX `idx_qb_field_mapping_tenantId` ON `qb_field_mapping` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_field_mapping_fieldName` ON `qb_field_mapping` (`fieldName`);--> statement-breakpoint
CREATE INDEX `idx_qb_integration_tenantId` ON `qb_integration` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_sync_log_tenantId` ON `qb_sync_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_qb_sync_log_syncedAt` ON `qb_sync_log` (`syncedAt`);--> statement-breakpoint
CREATE INDEX `idx_refresh_tokens_userId` ON `refresh_tokens` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_roles_tenantId` ON `roles` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_roles_code` ON `roles` (`code`);--> statement-breakpoint
CREATE INDEX `idx_src_tenantId` ON `scheduled_reengagement_campaigns` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_src_status` ON `scheduled_reengagement_campaigns` (`status`);--> statement-breakpoint
CREATE INDEX `idx_src_scheduledFor` ON `scheduled_reengagement_campaigns` (`scheduledForMs`);--> statement-breakpoint
CREATE INDEX `idx_srd_scheduleId` ON `scheduled_report_deliveries` (`scheduleId`);--> statement-breakpoint
CREATE INDEX `idx_srd_tenantId` ON `scheduled_report_deliveries` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_srd_sentAt` ON `scheduled_report_deliveries` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_srd_scheduleId_sentAt` ON `scheduled_report_deliveries` (`scheduleId`,`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_scheduled_reports_tenantId` ON `scheduled_reports` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_scheduled_reports_nextRunAt` ON `scheduled_reports` (`nextRunAt`);--> statement-breakpoint
CREATE INDEX `idx_decisions_tenantId` ON `scorecard_decisions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_decisions_dealId` ON `scorecard_decisions` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_decisions_scorecardId` ON `scorecard_decisions` (`scorecardId`);--> statement-breakpoint
CREATE INDEX `idx_decisions_tenant_deal_createdAt` ON `scorecard_decisions` (`tenantId`,`dealId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_scoring_history_tenantId` ON `scoring_history` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_scoring_history_dealId` ON `scoring_history` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_scoring_history_createdAt` ON `scoring_history` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_tenantId` ON `sms_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_loanId` ON `sms_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_dealId` ON `sms_log` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_sms_log_sentAt` ON `sms_log` (`sentAt`);--> statement-breakpoint
CREATE INDEX `idx_swe_stripeEventId` ON `stripe_webhook_events` (`stripeEventId`);--> statement-breakpoint
CREATE INDEX `idx_swe_eventType` ON `stripe_webhook_events` (`eventType`);--> statement-breakpoint
CREATE INDEX `idx_swe_status` ON `stripe_webhook_events` (`status`);--> statement-breakpoint
CREATE INDEX `idx_swe_receivedAt` ON `stripe_webhook_events` (`receivedAt`);--> statement-breakpoint
CREATE INDEX `idx_synd_activity_syndicationId` ON `syndication_activity` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_activity_tenantId` ON `syndication_activity` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_synd_docs_syndicationId` ON `syndication_documents` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_msgs_syndicationId` ON `syndication_messages` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_participants_syndicationId` ON `syndication_participants` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_participants_tenantId` ON `syndication_participants` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_sys_jobs_jobName` ON `system_jobs_log` (`jobName`);--> statement-breakpoint
CREATE INDEX `idx_sys_jobs_startedAt` ON `system_jobs_log` (`startedAt`);--> statement-breakpoint
CREATE INDEX `idx_sys_jobs_status` ON `system_jobs_log` (`status`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_tenantId` ON `tax_forms` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_loanId` ON `tax_forms` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_taxYear` ON `tax_forms` (`taxYear`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_formType` ON `tax_forms` (`formType`);--> statement-breakpoint
CREATE INDEX `idx_tax_forms_correctedFormId` ON `tax_forms` (`correctedFormId`);--> statement-breakpoint
CREATE INDEX `idx_tas_tenantId` ON `tenant_addon_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tas_addon` ON `tenant_addon_subscriptions` (`addon`);--> statement-breakpoint
CREATE INDEX `idx_tas_stripeSubscriptionId` ON `tenant_addon_subscriptions` (`stripeSubscriptionId`);--> statement-breakpoint
CREATE INDEX `idx_tenant_subs_tenantId` ON `tenant_subscriptions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tenant_subs_status` ON `tenant_subscriptions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_td_tenantId` ON `tradeline_disputes` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_td_dealId` ON `tradeline_disputes` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_td_creditReportId` ON `tradeline_disputes` (`creditReportId`);--> statement-breakpoint
CREATE INDEX `idx_td_status` ON `tradeline_disputes` (`status`);--> statement-breakpoint
CREATE INDEX `idx_tccr_capitalCallId` ON `tranche_capital_call_responses` (`capitalCallId`);--> statement-breakpoint
CREATE INDEX `idx_tccr_investorId` ON `tranche_capital_call_responses` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_tcc_tenantId` ON `tranche_capital_calls` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tcc_trancheId` ON `tranche_capital_calls` (`trancheId`);--> statement-breakpoint
CREATE INDEX `idx_tcc_status` ON `tranche_capital_calls` (`status`);--> statement-breakpoint
CREATE INDEX `idx_ti_trancheId` ON `tranche_investors` (`trancheId`);--> statement-breakpoint
CREATE INDEX `idx_ti_tenantId` ON `tranche_investors` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_ti_investorId` ON `tranche_investors` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_tp_loanId` ON `tranche_payments` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_tp_trancheId` ON `tranche_payments` (`trancheId`);--> statement-breakpoint
CREATE INDEX `idx_tp_tenantId` ON `tranche_payments` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tp_paymentDate` ON `tranche_payments` (`paymentDate`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_userId` ON `tutorial_requests` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_tenantId` ON `tutorial_requests` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_pageRoute` ON `tutorial_requests` (`pageRoute`);--> statement-breakpoint
CREATE INDEX `idx_tutorial_req_requestedAt` ON `tutorial_requests` (`requestedAt`);--> statement-breakpoint
CREATE INDEX `idx_uw_evals_tenantId` ON `underwriting_evaluations` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_uw_evals_dealId` ON `underwriting_evaluations` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_uw_evals_outcome` ON `underwriting_evaluations` (`outcome`);--> statement-breakpoint
CREATE INDEX `idx_uw_policies_tenantId` ON `underwriting_policies` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_uw_policies_isActive` ON `underwriting_policies` (`isActive`);--> statement-breakpoint
CREATE INDEX `idx_user_roles_userId` ON `user_roles` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_user_roles_tenantId` ON `user_roles` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_users_tenantId` ON `users` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_users_email` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `idx_vcl_tenantId` ON `vault_charge_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_vcl_vaultId` ON `vault_charge_log` (`vaultId`);--> statement-breakpoint
CREATE INDEX `idx_vcl_stripePaymentIntentId` ON `vault_charge_log` (`stripePaymentIntentId`);--> statement-breakpoint
CREATE INDEX `idx_vcs_tenantId` ON `vault_charge_schedule` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_vcs_vaultId` ON `vault_charge_schedule` (`vaultId`);--> statement-breakpoint
CREATE INDEX `idx_vcs_nextChargeAt` ON `vault_charge_schedule` (`nextChargeAt`);--> statement-breakpoint
CREATE INDEX `idx_vcs_status` ON `vault_charge_schedule` (`status`);--> statement-breakpoint
CREATE INDEX `idx_w2_tenantId` ON `w2_tax_records` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_w2_officerId` ON `w2_tax_records` (`officerId`);--> statement-breakpoint
CREATE INDEX `idx_w2_taxYear` ON `w2_tax_records` (`taxYear`);--> statement-breakpoint
CREATE INDEX `idx_webhook_events_tenantId` ON `webhook_events` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_webhook_events_provider` ON `webhook_events` (`provider`);--> statement-breakpoint
CREATE INDEX `idx_webhook_events_receivedAt` ON `webhook_events` (`receivedAt`);