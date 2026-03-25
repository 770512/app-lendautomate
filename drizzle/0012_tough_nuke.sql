ALTER TABLE `collections_agent_run_summary` ADD `estimatedCostCents` decimal(12,4);--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD `smsRateCentsSnapshot` decimal(10,4);--> statement-breakpoint
ALTER TABLE `collections_agent_run_summary` ADD `emailRateCentsSnapshot` decimal(10,4);--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `agentSmsRateCents` decimal(10,4) DEFAULT '0.7500' NOT NULL;--> statement-breakpoint
ALTER TABLE `tenant_settings` ADD `agentEmailRateCents` decimal(10,4) DEFAULT '0.1000' NOT NULL;