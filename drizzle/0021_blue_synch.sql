ALTER TABLE `kyc_documents` ADD `expiresAt` timestamp;--> statement-breakpoint
CREATE INDEX `idx_kyc_docs_expiresAt` ON `kyc_documents` (`expiresAt`);