CREATE TABLE `tenant_invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` int,
	`company_name` varchar(255) NOT NULL,
	`contact_name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`token` varchar(128) NOT NULL,
	`plan_id` int,
	`status` enum('pending','accepted','expired','revoked') NOT NULL DEFAULT 'pending',
	`message` text,
	`expires_at` timestamp NOT NULL,
	`accepted_at` timestamp,
	`created_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tenant_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_invites_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','super_admin') NOT NULL DEFAULT 'user';