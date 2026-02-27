ALTER TABLE `investors` ADD `notifLoanFunded` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `investors` ADD `notifLoanPaidOff` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `investors` ADD `notifLoanDefault` boolean DEFAULT true NOT NULL;