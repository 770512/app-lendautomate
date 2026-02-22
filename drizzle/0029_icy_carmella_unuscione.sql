CREATE TABLE `deal_syndications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL,
	`dealId` int NOT NULL,
	`roomName` varchar(300) NOT NULL,
	`description` text,
	`status` enum('open','soft_closed','closed','cancelled') NOT NULL DEFAULT 'open',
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
CREATE TABLE `syndication_participants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`userId` int,
	`lenderName` varchar(300) NOT NULL,
	`lenderEmail` varchar(300),
	`lenderPhone` varchar(50),
	`lenderType` enum('individual','fund','bank','family_office','other') NOT NULL DEFAULT 'individual',
	`participationPct` int NOT NULL,
	`commitmentAmount` int NOT NULL,
	`fundedAmount` int NOT NULL DEFAULT 0,
	`status` enum('invited','reviewing','committed','funded','declined','withdrawn') NOT NULL DEFAULT 'invited',
	`invitedAt` timestamp NOT NULL DEFAULT (now()),
	`committedAt` timestamp,
	`fundedAt` timestamp,
	`declinedAt` timestamp,
	`declineReason` text,
	`notes` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `syndication_participants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_syndications_tenantId` ON `deal_syndications` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_syndications_dealId` ON `deal_syndications` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_synd_activity_syndicationId` ON `syndication_activity` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_activity_tenantId` ON `syndication_activity` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_synd_participants_syndicationId` ON `syndication_participants` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_participants_tenantId` ON `syndication_participants` (`tenantId`);