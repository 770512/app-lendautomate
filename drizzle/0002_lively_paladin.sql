CREATE TABLE `syndication_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`uploadedByUserId` int,
	`fileName` varchar(255) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`fileSize` int,
	`mimeType` varchar(100),
	`docType` enum('agreement','term_sheet','due_diligence','appraisal','financial','other') NOT NULL DEFAULT 'other',
	`visibleToAll` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `syndication_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `syndication_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`syndicationId` int NOT NULL,
	`tenantId` int NOT NULL,
	`senderUserId` int,
	`senderName` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`isSystem` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `syndication_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_synd_docs_syndicationId` ON `syndication_documents` (`syndicationId`);--> statement-breakpoint
CREATE INDEX `idx_synd_msgs_syndicationId` ON `syndication_messages` (`syndicationId`);