CREATE TABLE `investor_passkeys` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`credentialId` varchar(512) NOT NULL,
	`publicKey` text NOT NULL,
	`counter` int NOT NULL DEFAULT 0,
	`deviceLabel` varchar(128) NOT NULL DEFAULT 'Passkey',
	`aaguid` varchar(64),
	`transports` varchar(128),
	`lastUsedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_passkeys_id` PRIMARY KEY(`id`),
	CONSTRAINT `investor_passkeys_credentialId_unique` UNIQUE(`credentialId`)
);
--> statement-breakpoint
CREATE TABLE `investor_webauthn_challenges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`investorId` int NOT NULL,
	`tenantId` int NOT NULL,
	`challenge` varchar(256) NOT NULL,
	`type` varchar(16) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `investor_webauthn_challenges_id` PRIMARY KEY(`id`),
	CONSTRAINT `investor_webauthn_challenges_challenge_unique` UNIQUE(`challenge`)
);
--> statement-breakpoint
ALTER TABLE `investor_passkeys` ADD CONSTRAINT `investor_passkeys_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_passkeys` ADD CONSTRAINT `investor_passkeys_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_webauthn_challenges` ADD CONSTRAINT `investor_webauthn_challenges_investorId_investors_id_fk` FOREIGN KEY (`investorId`) REFERENCES `investors`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `investor_webauthn_challenges` ADD CONSTRAINT `investor_webauthn_challenges_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_passkeys_investorId` ON `investor_passkeys` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_passkeys_tenantId` ON `investor_passkeys` (`tenantId`);--> statement-breakpoint
CREATE INDEX `idx_passkeys_credentialId` ON `investor_passkeys` (`credentialId`);--> statement-breakpoint
CREATE INDEX `idx_webauthn_challenges_investorId` ON `investor_webauthn_challenges` (`investorId`);--> statement-breakpoint
CREATE INDEX `idx_webauthn_challenges_challenge` ON `investor_webauthn_challenges` (`challenge`);