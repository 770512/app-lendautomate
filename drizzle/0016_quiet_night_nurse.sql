ALTER TABLE `deals` MODIFY COLUMN `productType` varchar(100) NOT NULL DEFAULT 'bridge';--> statement-breakpoint
ALTER TABLE `loans` MODIFY COLUMN `productType` varchar(100) NOT NULL DEFAULT 'bridge';