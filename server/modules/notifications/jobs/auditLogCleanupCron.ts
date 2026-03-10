/**
 * Audit Log Cleanup Cron Job
 * Scheduled task to archive and delete old audit logs
 */

import { createArchiveService } from "../audit/auditLogArchiveService";
import { DEFAULT_RETENTION_POLICY } from "../audit/auditLogRetention.db";

/**
 * Cron job configuration
 */
export interface AuditLogCleanupCronConfig {
  enabled: boolean;
  schedule: string; // Cron expression (e.g., "0 2 * * 0" for weekly Sunday 2am)
  timezone: string; // Timezone (e.g., "UTC", "America/New_York")
  retentionDays: number; // Days to retain logs
  archiveBeforeDelete: boolean; // Archive before deleting
  notifyOnCompletion: boolean; // Send notification on completion
}

/**
 * Default cron configuration
 */
export const DEFAULT_CLEANUP_CRON_CONFIG: AuditLogCleanupCronConfig = {
  enabled: true,
  schedule: "0 2 * * 0", // Weekly Sunday 2am UTC
  timezone: "UTC",
  retentionDays: 90,
  archiveBeforeDelete: true,
  notifyOnCompletion: true,
};

/**
 * Cron job execution result
 */
export interface CronExecutionResult {
  success: boolean;
  executedAt: Date;
  nextRun?: Date;
  logsArchived: number;
  logsDeleted: number;
  duration: number; // milliseconds
  error?: string;
}

/**
 * Audit Log Cleanup Cron Job
 */
export class AuditLogCleanupCron {
  private config: AuditLogCleanupCronConfig;
  private archiveService = createArchiveService();
  private lastExecution?: CronExecutionResult;
  private isRunning = false;

  constructor(config: Partial<AuditLogCleanupCronConfig> = {}) {
    this.config = {
      ...DEFAULT_CLEANUP_CRON_CONFIG,
      ...config,
    };
  }

  /**
   * Execute cleanup job
   */
  async execute(): Promise<CronExecutionResult> {
    if (this.isRunning) {
      console.warn("[AuditLogCleanupCron] Job is already running");
      return {
        success: false,
        executedAt: new Date(),
        logsArchived: 0,
        logsDeleted: 0,
        duration: 0,
        error: "Job is already running",
      };
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      console.log("[AuditLogCleanupCron] Starting cleanup job at", new Date().toISOString());

      if (!this.config.enabled) {
        console.log("[AuditLogCleanupCron] Cleanup job is disabled");
        return {
          success: false,
          executedAt: new Date(),
          logsArchived: 0,
          logsDeleted: 0,
          duration: Date.now() - startTime,
          error: "Cleanup job is disabled",
        };
      }

      // Execute retention policy
      const result = await this.archiveService.executeRetentionPolicy();

      const executionResult: CronExecutionResult = {
        success: result.success,
        executedAt: new Date(),
        logsArchived: result.logsArchived,
        logsDeleted: result.logsDeleted,
        duration: Date.now() - startTime,
        error: result.error,
      };

      this.lastExecution = executionResult;

      console.log("[AuditLogCleanupCron] Cleanup job completed:", {
        success: result.success,
        logsArchived: result.logsArchived,
        logsDeleted: result.logsDeleted,
        duration: `${executionResult.duration}ms`,
      });

      // Notify on completion if enabled
      if (this.config.notifyOnCompletion) {
        await this.notifyCompletion(executionResult);
      }

      return executionResult;
    } catch (error) {
      console.error("[AuditLogCleanupCron] Error executing cleanup job:", error);

      const executionResult: CronExecutionResult = {
        success: false,
        executedAt: new Date(),
        logsArchived: 0,
        logsDeleted: 0,
        duration: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Unknown error",
      };

      this.lastExecution = executionResult;

      return executionResult;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Get cron schedule
   */
  getSchedule(): string {
    return this.config.schedule;
  }

  /**
   * Get cron timezone
   */
  getTimezone(): string {
    return this.config.timezone;
  }

  /**
   * Get last execution result
   */
  getLastExecution(): CronExecutionResult | undefined {
    return this.lastExecution;
  }

  /**
   * Get configuration
   */
  getConfig(): AuditLogCleanupCronConfig {
    return this.config;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<AuditLogCleanupCronConfig>): void {
    this.config = {
      ...this.config,
      ...config,
    };
    console.log("[AuditLogCleanupCron] Configuration updated:", this.config);
  }

  /**
   * Enable cron job
   */
  enable(): void {
    this.config.enabled = true;
    console.log("[AuditLogCleanupCron] Cron job enabled");
  }

  /**
   * Disable cron job
   */
  disable(): void {
    this.config.enabled = false;
    console.log("[AuditLogCleanupCron] Cron job disabled");
  }

  /**
   * Check if job is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Check if job is currently running
   */
  isJobRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Notify on completion
   */
  private async notifyCompletion(result: CronExecutionResult): Promise<void> {
    try {
      console.log("[AuditLogCleanupCron] Sending completion notification:", {
        success: result.success,
        logsArchived: result.logsArchived,
        logsDeleted: result.logsDeleted,
        duration: `${result.duration}ms`,
      });

      // In production, would send notification via email/Slack/webhook
      // For now, just log

      console.log("[AuditLogCleanupCron] Completion notification sent");
    } catch (error) {
      console.error("[AuditLogCleanupCron] Error sending notification:", error);
    }
  }
}

/**
 * Create cleanup cron instance
 */
export function createCleanupCron(
  config?: Partial<AuditLogCleanupCronConfig>
): AuditLogCleanupCron {
  return new AuditLogCleanupCron(config);
}

/**
 * Global cleanup cron instance
 */
let globalCleanupCron: AuditLogCleanupCron | null = null;

/**
 * Initialize global cleanup cron
 */
export function initializeCleanupCron(
  config?: Partial<AuditLogCleanupCronConfig>
): AuditLogCleanupCron {
  if (!globalCleanupCron) {
    globalCleanupCron = createCleanupCron(config);
    console.log("[AuditLogCleanupCron] Global cleanup cron initialized");
  }
  return globalCleanupCron;
}

/**
 * Get global cleanup cron instance
 */
export function getCleanupCron(): AuditLogCleanupCron | null {
  return globalCleanupCron;
}

/**
 * Execute cleanup cron immediately (for testing)
 */
export async function executeCleanupCronNow(): Promise<CronExecutionResult> {
  const cron = getCleanupCron();
  if (!cron) {
    console.error("[AuditLogCleanupCron] Cleanup cron not initialized");
    return {
      success: false,
      executedAt: new Date(),
      logsArchived: 0,
      logsDeleted: 0,
      duration: 0,
      error: "Cleanup cron not initialized",
    };
  }
  return cron.execute();
}

/**
 * Export cleanup cron utilities
 */
export const auditLogCleanupCron = {
  createCleanupCron,
  initializeCleanupCron,
  getCleanupCron,
  executeCleanupCronNow,
  DEFAULT_CLEANUP_CRON_CONFIG,
};
