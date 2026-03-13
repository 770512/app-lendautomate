CREATE TABLE `esign_envelopes` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `dealId` int,
  `title` varchar(255) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `createdBy` int NOT NULL,
  `sentAt` timestamp,
  `completedAt` timestamp,
  `expiresAt` timestamp,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `esign_envelopes_id` PRIMARY KEY(`id`)
);

CREATE TABLE `esign_recipients` (
  `id` int AUTO_INCREMENT NOT NULL,
  `envelopeId` int NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `role` varchar(50) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `signedAt` timestamp,
  `declinedReason` text,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `esign_recipients_id` PRIMARY KEY(`id`)
);

CREATE TABLE `esign_events` (
  `id` int AUTO_INCREMENT NOT NULL,
  `envelopeId` int NOT NULL,
  `eventType` varchar(50) NOT NULL,
  `metadata` json,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `esign_events_id` PRIMARY KEY(`id`)
);

ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_dealId_deals_id_fk` FOREIGN KEY (`dealId`) REFERENCES `deals`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE `esign_envelopes` ADD CONSTRAINT `esign_envelopes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE `esign_recipients` ADD CONSTRAINT `esign_recipients_envelopeId_esign_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `esign_envelopes`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE `esign_events` ADD CONSTRAINT `esign_events_envelopeId_esign_envelopes_id_fk` FOREIGN KEY (`envelopeId`) REFERENCES `esign_envelopes`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE INDEX `idx_esign_envelopes_tenantId` ON `esign_envelopes` (`tenantId`);
CREATE INDEX `idx_esign_envelopes_dealId` ON `esign_envelopes` (`dealId`);
CREATE INDEX `idx_esign_envelopes_status` ON `esign_envelopes` (`status`);
CREATE INDEX `idx_esign_envelopes_createdAt` ON `esign_envelopes` (`createdAt`);
CREATE INDEX `idx_esign_recipients_envelopeId` ON `esign_recipients` (`envelopeId`);
CREATE INDEX `idx_esign_recipients_email` ON `esign_recipients` (`email`);
CREATE INDEX `idx_esign_events_envelopeId` ON `esign_events` (`envelopeId`);
CREATE INDEX `idx_esign_events_createdAt` ON `esign_events` (`createdAt`);
