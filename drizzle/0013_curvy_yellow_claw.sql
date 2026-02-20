ALTER TABLE `tenant_settings` ADD `eligMaxLtv` decimal(5,2);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMinCreditScore` int;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMaxLoanAmount` decimal(15,2);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMinLoanAmount` decimal(15,2);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMinDscr` decimal(5,2);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligApprovedStates` json;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligApprovedPropertyTypes` json;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMinTermMonths` int;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMaxTermMonths` int;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligMaxExposurePerBorrower` decimal(15,2);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligRequireAppraisal` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligRequireTitleInsurance` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `eligRequireHazardInsurance` boolean DEFAULT true NOT NULL;