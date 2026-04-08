-- Create alerts table
CREATE TABLE IF NOT EXISTS `alerts` (
  `id` int NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenantId` int NOT NULL,
  `userId` int NOT NULL,
  `type` varchar(50) NOT NULL COMMENT 'error_rate, response_time, sync_failed, rate_limit, api_degradation, etc.',
  `severity` enum('low', 'medium', 'high', 'critical') NOT NULL,
  `title` varchar(255) NOT NULL,
  `message` longtext NOT NULL,
  `resolved` boolean NOT NULL DEFAULT false,
  `resolvedAt` timestamp NULL,
  `resolvedBy` int NULL,
  `resolutionNotes` longtext NULL,
  `timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `alerts_tenantId_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `alerts_userId_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `alerts_resolvedBy_fk` FOREIGN KEY (`resolvedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  INDEX `idx_alerts_tenantId_userId` (`tenantId`, `userId`),
  INDEX `idx_alerts_tenantId_resolved` (`tenantId`, `resolved`),
  INDEX `idx_alerts_tenantId_severity` (`tenantId`, `severity`),
  INDEX `idx_alerts_tenantId_type` (`tenantId`, `type`),
  INDEX `idx_alerts_timestamp` (`timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create alert_preferences table
CREATE TABLE IF NOT EXISTS `alert_preferences` (
  `id` int NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenantId` int NOT NULL,
  `userId` int NOT NULL,
  `enabledAlertTypes` longtext NOT NULL COMMENT 'JSON array: ["error_rate", "response_time", "sync_failed", "rate_limit"]',
  `enabledSeverities` longtext NOT NULL COMMENT 'JSON array: ["high", "critical"] or ["low", "medium", "high", "critical"]',
  `inAppNotifications` boolean NOT NULL DEFAULT true,
  `emailNotifications` boolean NOT NULL DEFAULT true,
  `slackNotifications` boolean NOT NULL DEFAULT false,
  `slackWebhookUrl` text NULL COMMENT 'Slack webhook URL (encrypted in production)',
  `digestFrequency` enum('off', 'daily', 'weekly') NOT NULL DEFAULT 'daily',
  `lastDigestSentAt` timestamp NULL,
  `quietHoursStart` varchar(5) NULL COMMENT 'HH:MM format',
  `quietHoursEnd` varchar(5) NULL COMMENT 'HH:MM format',
  `quietHoursTimezone` varchar(50) NULL COMMENT 'e.g., "America/New_York"',
  `dndEnabled` boolean NOT NULL DEFAULT false,
  `dndUntil` timestamp NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `alertPrefs_tenantId_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `alertPrefs_userId_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  INDEX `idx_alertPrefs_tenantId_userId` (`tenantId`, `userId`),
  UNIQUE INDEX `idx_alertPrefs_unique` (`tenantId`, `userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create alert_history table
CREATE TABLE IF NOT EXISTS `alert_history` (
  `id` int NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenantId` int NOT NULL,
  `alertId` int NOT NULL,
  `action` varchar(50) NOT NULL COMMENT 'created, viewed, resolved, dismissed, escalated',
  `performedBy` int NULL,
  `notes` longtext NULL,
  `timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `alertHistory_tenantId_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `alertHistory_alertId_fk` FOREIGN KEY (`alertId`) REFERENCES `alerts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `alertHistory_performedBy_fk` FOREIGN KEY (`performedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  INDEX `idx_alertHistory_tenantId_alertId` (`tenantId`, `alertId`),
  INDEX `idx_alertHistory_timestamp` (`timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create alert_templates table
CREATE TABLE IF NOT EXISTS `alert_templates` (
  `id` int NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenantId` int NOT NULL,
  `alertType` varchar(100) NOT NULL COMMENT 'error_rate, response_time, sync_failed, rate_limit, etc.',
  `title` varchar(255) NOT NULL,
  `messageTemplate` longtext NOT NULL COMMENT 'Template with {{variable}} placeholders',
  `severity` enum('low', 'medium', 'high', 'critical') NOT NULL,
  `description` text NULL,
  `variables` longtext NULL COMMENT 'JSON array of variable names: ["loanId", "borrowerName", "amount"]',
  `enabled` boolean NOT NULL DEFAULT true,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `createdBy` int NOT NULL,
  `updatedBy` int NOT NULL,
  CONSTRAINT `alertTemplates_tenantId_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `alertTemplates_createdBy_fk` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `alertTemplates_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  INDEX `idx_alertTemplates_tenantId_alertType` (`tenantId`, `alertType`),
  INDEX `idx_alertTemplates_tenantId_enabled` (`tenantId`, `enabled`),
  UNIQUE INDEX `idx_alertTemplates_unique` (`tenantId`, `alertType`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
