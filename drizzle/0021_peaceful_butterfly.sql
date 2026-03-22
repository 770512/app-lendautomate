ALTER TABLE `tenantProducts` ADD `drawsAccess` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `escrowAccess` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `copilotAccess` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `docAnnotation` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `aiCredit` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `smsAutomation` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `compliancePack` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `whiteLabelAddon` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tenantProducts` ADD `automationRuleLimit` int DEFAULT 0 NOT NULL;