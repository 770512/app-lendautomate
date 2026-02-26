CREATE TABLE `borrower_access_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`loanId` int NOT NULL,
	`loanNumber` varchar(50),
	`borrowerEmail` varchar(320) NOT NULL,
	`borrowerName` varchar(300),
	`method` enum('email_otp','sms_otp') NOT NULL DEFAULT 'email_otp',
	`ipAddress` varchar(45),
	`userAgent` varchar(500),
	`sessionToken` varchar(120),
	`loggedInAt` bigint NOT NULL,
	CONSTRAINT `borrower_access_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `borrowerPortalCustomDomainStaleAt` bigint;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `twilioAccountSid` varchar(100);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `twilioAuthToken` varchar(100);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `twilioFromNumber` varchar(30);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `smsOtpEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_bal_tenantId` ON `borrower_access_log` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_bal_loanId` ON `borrower_access_log` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_bal_loggedInAt` ON `borrower_access_log` (`loggedInAt`);--> statement-breakpoint
CREATE INDEX `idx_bal_borrowerEmail` ON `borrower_access_log` (`borrowerEmail`);