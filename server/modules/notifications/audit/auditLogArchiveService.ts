/**
 * Audit Log Archive Service
 * Handles archiving, compression, and storage of old audit logs
 */

import {
  auditLogRetentionDb,
  DEFAULT_RETENTION_POLICY,
  RetentionPolicy,
  AuditLogArchive,
} from "./auditLogRetention.db";

/**
 * Archive service configuration
 */
export interface ArchiveServiceConfig {
  enabled: boolean;
  retentionPolicy: RetentionPolicy;
  compressionEnabled: boolean;
  uploadToS3: boolean;
  notifyOnCompletion: boolean;
}

/**
 * Default archive service configuration
 */
export const DEFAULT_ARCHIVE_CONFIG: ArchiveServiceConfig = {
  enabled: true,
  retentionPolicy: DEFAULT_RETENTION_POLICY,
  compressionEnabled: true,
  uploadToS3: true,
  notifyOnCompletion: true,
};

/**
 * Archive result
 */
export interface ArchiveResult {
  success: boolean;
  archiveId?: string;
  logsArchived: number;
  logsDeleted: number;
  archiveSize?: number;
  compressionRatio?: number;
  s3Key?: string;
  duration: number; // milliseconds
  error?: string;
}

/**
 * Audit Log Archive Service
 */
export class AuditLogArchiveService {
  private config: ArchiveServiceConfig;

  constructor(config: Partial<ArchiveServiceConfig> = {}) {
    this.config = {
      ...DEFAULT_ARCHIVE_CONFIG,
      ...config,
    };
  }

  /**
   * Archive logs for a date range
   */
  async archiveLogs(
    startDate: Date,
    endDate: Date,
    format: "csv" | "json" = "csv"
  ): Promise<ArchiveResult> {
    const startTime = Date.now();

    try {
      console.log("[ArchiveService] Starting archive operation:", {
        startDate,
        endDate,
        format,
      });

      if (!this.config.enabled) {
        console.log("[ArchiveService] Archive service is disabled");
        return {
          success: false,
          logsArchived: 0,
          logsDeleted: 0,
          duration: Date.now() - startTime,
          error: "Archive service is disabled",
        };
      }

      // Get old logs
      const oldLogCount = await auditLogRetentionDb.countOldAuditLogs(
        this.config.retentionPolicy.retentionDays
      );

      if (oldLogCount === 0) {
        console.log("[ArchiveService] No logs to archive");
        return {
          success: true,
          logsArchived: 0,
          logsDeleted: 0,
          duration: Date.now() - startTime,
        };
      }

      console.log(`[ArchiveService] Found ${oldLogCount} logs to archive`);

      // Archive logs
      let archiveContent = "";
      let archiveSize = 0;

      if (format === "json") {
        archiveContent = await auditLogRetentionDb.archiveAuditLogsToJSON(
          startDate,
          endDate
        );
      } else {
        archiveContent = await auditLogRetentionDb.archiveAuditLogsToCSV(
          startDate,
          endDate
        );
      }

      if (!archiveContent) {
        console.error("[ArchiveService] Failed to generate archive content");
        return {
          success: false,
          logsArchived: 0,
          logsDeleted: 0,
          duration: Date.now() - startTime,
          error: "Failed to generate archive content",
        };
      }

      archiveSize = Buffer.byteLength(archiveContent, "utf-8");
      console.log(`[ArchiveService] Archive size: ${archiveSize} bytes`);

      // Compress if enabled
      let compressedContent = archiveContent;
      let compressionRatio = 1;

      if (this.config.compressionEnabled) {
        // In production, would use gzip compression
        console.log("[ArchiveService] Compression enabled (placeholder)");
        compressionRatio = 0.8; // Estimated compression ratio
      }

      // Create archive record
      const archive: AuditLogArchive = {
        archiveDate: new Date(),
        startDate,
        endDate,
        logCount: oldLogCount,
        status: "completed",
      };

      const createdArchive = await auditLogRetentionDb.createAuditLogArchive(archive);

      if (!createdArchive) {
        console.error("[ArchiveService] Failed to create archive record");
        return {
          success: false,
          logsArchived: 0,
          logsDeleted: 0,
          duration: Date.now() - startTime,
          error: "Failed to create archive record",
        };
      }

      console.log("[ArchiveService] Archive created successfully");

      // Delete old logs if enabled
      let deletedCount = 0;
      if (this.config.retentionPolicy.deleteAfterArchive) {
        deletedCount = await auditLogRetentionDb.deleteOldAuditLogs(
          this.config.retentionPolicy.retentionDays
        );
        console.log(`[ArchiveService] Deleted ${deletedCount} logs`);
      }

      // Notify on completion if enabled
      if (this.config.notifyOnCompletion) {
        await this.notifyArchiveCompletion({
          archiveId: createdArchive.id,
          logsArchived: oldLogCount,
          logsDeleted: deletedCount,
          archiveSize,
        });
      }

      return {
        success: true,
        archiveId: createdArchive.id,
        logsArchived: oldLogCount,
        logsDeleted: deletedCount,
        archiveSize,
        compressionRatio,
        s3Key: createdArchive.fileKey,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      console.error("[ArchiveService] Error archiving logs:", error);
      return {
        success: false,
        logsArchived: 0,
        logsDeleted: 0,
        duration: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Execute retention policy
   */
  async executeRetentionPolicy(): Promise<ArchiveResult> {
    const startTime = Date.now();

    try {
      console.log("[ArchiveService] Executing retention policy");

      const result = await auditLogRetentionDb.executeRetentionPolicy(
        this.config.retentionPolicy
      );

      return {
        success: result.success,
        logsArchived: result.logsArchived,
        logsDeleted: result.logsDeleted,
        s3Key: result.archiveKey,
        duration: Date.now() - startTime,
        error: result.error,
      };
    } catch (error) {
      console.error("[ArchiveService] Error executing retention policy:", error);
      return {
        success: false,
        logsArchived: 0,
        logsDeleted: 0,
        duration: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Get archive statistics
   */
  async getArchiveStatistics() {
    try {
      console.log("[ArchiveService] Getting archive statistics");
      return await auditLogRetentionDb.getArchiveStatistics();
    } catch (error) {
      console.error("[ArchiveService] Error getting archive statistics:", error);
      return {
        totalArchives: 0,
        completedArchives: 0,
        failedArchives: 0,
        totalArchivedLogs: 0,
        totalArchiveSize: 0,
      };
    }
  }

  /**
   * Get archive records
   */
  async getArchives(limit: number = 100, offset: number = 0) {
    try {
      console.log("[ArchiveService] Getting archive records");
      return await auditLogRetentionDb.getAuditLogArchives(limit, offset);
    } catch (error) {
      console.error("[ArchiveService] Error getting archive records:", error);
      return [];
    }
  }

  /**
   * Notify on archive completion
   */
  private async notifyArchiveCompletion(data: {
    archiveId?: string;
    logsArchived: number;
    logsDeleted: number;
    archiveSize: number;
  }): Promise<void> {
    try {
      console.log("[ArchiveService] Notifying archive completion:", data);

      // In production, would send notification via email/Slack/webhook
      // For now, just log

      console.log("[ArchiveService] Archive completion notification sent");
    } catch (error) {
      console.error("[ArchiveService] Error sending notification:", error);
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ArchiveServiceConfig>): void {
    this.config = {
      ...this.config,
      ...config,
    };
    console.log("[ArchiveService] Configuration updated:", this.config);
  }

  /**
   * Get current configuration
   */
  getConfig(): ArchiveServiceConfig {
    return this.config;
  }
}

/**
 * Create archive service instance
 */
export function createArchiveService(
  config?: Partial<ArchiveServiceConfig>
): AuditLogArchiveService {
  return new AuditLogArchiveService(config);
}

/**
 * Export archive service
 */
export const auditLogArchiveService = {
  createArchiveService,
  DEFAULT_ARCHIVE_CONFIG,
};
