/**
 * Audit Logger Service
 * Central service for logging all notification events
 */

import {
  logPreferenceChange,
  logDeliveryAttempt,
  logBounceReceived,
  logComplaintReceived,
  logChannelDisabled,
  logChannelEnabled,
  logDigestSent,
  logDigestFailed,
  logSnoozeApplied,
  logSnoozeExpired,
  logTestEmailSent,
  logPreferenceReset,
  getUserAuditLogs,
  getAuditLogsByType,
  getAuditLogsForDateRange,
  exportAuditLogsToCSV,
  getAuditLogStatistics,
  cleanupOldAuditLogs,
} from "./auditLog.db";

/**
 * Audit logger context
 */
export interface AuditContext {
  userId: string;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

/**
 * Audit logger class
 */
export class AuditLogger {
  private context: AuditContext;

  constructor(context: AuditContext) {
    this.context = context;
  }

  /**
   * Log preference change
   */
  async logPreferenceChange(action: string, details: Record<string, any>): Promise<void> {
    try {
      await logPreferenceChange(
        this.context.userId,
        action,
        {
          ...details,
          requestId: this.context.requestId,
        },
        this.context.ipAddress,
        this.context.userAgent
      );
    } catch (error) {
      console.error("[AuditLogger] Error logging preference change:", error);
    }
  }

  /**
   * Log delivery attempt
   */
  async logDeliveryAttempt(
    notificationId: string,
    channel: string,
    status: "sent" | "delivered" | "failed" | "bounced" | "complained",
    details: Record<string, any>
  ): Promise<void> {
    try {
      await logDeliveryAttempt(
        this.context.userId,
        notificationId,
        channel,
        status,
        {
          ...details,
          requestId: this.context.requestId,
        },
        this.context.ipAddress
      );
    } catch (error) {
      console.error("[AuditLogger] Error logging delivery attempt:", error);
    }
  }

  /**
   * Log bounce received
   */
  async logBounceReceived(
    email: string,
    bounceType: "permanent" | "temporary",
    bounceSubtype?: string
  ): Promise<void> {
    try {
      await logBounceReceived(this.context.userId, email, bounceType, bounceSubtype);
    } catch (error) {
      console.error("[AuditLogger] Error logging bounce:", error);
    }
  }

  /**
   * Log complaint received
   */
  async logComplaintReceived(
    email: string,
    complaintType: string,
    complaintSubtype?: string
  ): Promise<void> {
    try {
      await logComplaintReceived(this.context.userId, email, complaintType, complaintSubtype);
    } catch (error) {
      console.error("[AuditLogger] Error logging complaint:", error);
    }
  }

  /**
   * Log channel disabled
   */
  async logChannelDisabled(channel: string, reason: string): Promise<void> {
    try {
      await logChannelDisabled(this.context.userId, channel, reason, this.context.ipAddress);
    } catch (error) {
      console.error("[AuditLogger] Error logging channel disabled:", error);
    }
  }

  /**
   * Log channel enabled
   */
  async logChannelEnabled(channel: string): Promise<void> {
    try {
      await logChannelEnabled(this.context.userId, channel, this.context.ipAddress);
    } catch (error) {
      console.error("[AuditLogger] Error logging channel enabled:", error);
    }
  }

  /**
   * Log digest sent
   */
  async logDigestSent(
    digestType: "daily" | "weekly",
    notificationCount: number,
    recipientEmail: string
  ): Promise<void> {
    try {
      await logDigestSent(this.context.userId, digestType, notificationCount, recipientEmail);
    } catch (error) {
      console.error("[AuditLogger] Error logging digest sent:", error);
    }
  }

  /**
   * Log digest failed
   */
  async logDigestFailed(
    digestType: "daily" | "weekly",
    error: string,
    recipientEmail: string
  ): Promise<void> {
    try {
      await logDigestFailed(this.context.userId, digestType, error, recipientEmail);
    } catch (error) {
      console.error("[AuditLogger] Error logging digest failed:", error);
    }
  }

  /**
   * Log snooze applied
   */
  async logSnoozeApplied(
    notificationId: string,
    snoozeUntil: number,
    duration: string
  ): Promise<void> {
    try {
      await logSnoozeApplied(this.context.userId, notificationId, snoozeUntil, duration);
    } catch (error) {
      console.error("[AuditLogger] Error logging snooze applied:", error);
    }
  }

  /**
   * Log snooze expired
   */
  async logSnoozeExpired(notificationId: string): Promise<void> {
    try {
      await logSnoozeExpired(this.context.userId, notificationId);
    } catch (error) {
      console.error("[AuditLogger] Error logging snooze expired:", error);
    }
  }

  /**
   * Log test email sent
   */
  async logTestEmailSent(recipientEmail: string, emailType: string): Promise<void> {
    try {
      await logTestEmailSent(this.context.userId, recipientEmail, emailType);
    } catch (error) {
      console.error("[AuditLogger] Error logging test email sent:", error);
    }
  }

  /**
   * Log preference reset
   */
  async logPreferenceReset(): Promise<void> {
    try {
      await logPreferenceReset(this.context.userId, this.context.ipAddress);
    } catch (error) {
      console.error("[AuditLogger] Error logging preference reset:", error);
    }
  }

  /**
   * Get user audit logs
   */
  async getUserAuditLogs(limit: number = 100, offset: number = 0) {
    return getUserAuditLogs(this.context.userId, limit, offset);
  }

  /**
   * Export user audit logs to CSV
   */
  async exportUserAuditLogsToCSV(): Promise<string> {
    return exportAuditLogsToCSV(this.context.userId);
  }
}

/**
 * Create audit logger instance
 */
export function createAuditLogger(context: AuditContext): AuditLogger {
  return new AuditLogger(context);
}

/**
 * Export audit logger functions
 */
export const auditLogger = {
  createAuditLogger,
  getUserAuditLogs,
  getAuditLogsByType,
  getAuditLogsForDateRange,
  exportAuditLogsToCSV,
  getAuditLogStatistics,
  cleanupOldAuditLogs,
};
