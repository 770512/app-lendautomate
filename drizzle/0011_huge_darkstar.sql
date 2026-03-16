ALTER TABLE `esign_envelopes` ADD `expiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `native_envelopes` ADD `expiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `native_signers` ADD `verificationMethod` enum('none','email_otp','sms_otp') DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE `native_signers` ADD `otpCode` varchar(10);--> statement-breakpoint
ALTER TABLE `native_signers` ADD `otpExpiresAt` timestamp;