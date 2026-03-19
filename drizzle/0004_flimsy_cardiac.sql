ALTER TABLE `borrower_access_log` MODIFY COLUMN `method` enum('email_otp','sms_otp','last_name') NOT NULL DEFAULT 'email_otp';--> statement-breakpoint
ALTER TABLE `borrower_otp_codes` ADD `resendAfter` timestamp;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `suspiciousIpThresholdOtp` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `suspiciousIpThresholdLastName` int DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `suspiciousLoginDigestEnabled` boolean DEFAULT true NOT NULL;