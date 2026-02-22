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
CREATE INDEX `idx_plaid_accounts_itemId` ON `plaid_accounts` (`plaidItemId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_accounts_tenantId` ON `plaid_accounts` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_items_tenantId` ON `plaid_items` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_items_dealId` ON `plaid_items` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_items_loanId` ON `plaid_items` (`loanId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_txn_accountId` ON `plaid_transactions` (`plaidAccountId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_txn_tenantId` ON `plaid_transactions` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_plaid_txn_date` ON `plaid_transactions` (`date`);