CREATE INDEX `idx_deals_tenant_createdAt` ON `deals` (`tenantId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_lender_notif_user_tenant_archived_created` ON `lender_notifications` (`userId`,`tenantId`,`isArchived`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_loan_schedule_tenant_status_dueDate` ON `loan_schedule` (`tenantId`,`status`,`dueDate`);--> statement-breakpoint
CREATE INDEX `idx_decisions_tenant_deal_createdAt` ON `scorecard_decisions` (`tenantId`,`dealId`,`createdAt`);