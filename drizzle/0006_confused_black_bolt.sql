ALTER TABLE `automation_rules` MODIFY COLUMN `action` enum('notify_owner','assess_late_fee','send_borrower_alert','send_borrower_reminder','send_borrower_portal_invite','create_loan_from_deal','send_sms') NOT NULL;--> statement-breakpoint
ALTER TABLE `automation_rules` ADD `smsTemplate` text;--> statement-breakpoint
ALTER TABLE `deals` ADD `smsConsentAt` timestamp;--> statement-breakpoint
ALTER TABLE `leads` ADD `smsConsentAt` timestamp;