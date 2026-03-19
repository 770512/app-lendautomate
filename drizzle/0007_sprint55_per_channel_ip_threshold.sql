-- Sprint 55: Replace suspiciousLoginIpThreshold with per-channel fields
ALTER TABLE `tenant_settings` ADD `suspiciousIpThresholdOtp` int DEFAULT 5 NOT NULL;
--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `suspiciousIpThresholdLastName` int DEFAULT 2 NOT NULL;
--> statement-breakpoint
ALTER TABLE `tenant_settings` DROP COLUMN `suspiciousLoginIpThreshold`;
