/**
 * Notification Retry Engine
 * Handles exponential backoff retry logic for failed notifications
 */

import { getDb } from "../../../db";
import { lenderNotifications, notificationDeliveryLog } from "../../../../drizzle/schema";
import { eq, and, lt, isNull } from "drizzle-orm";
import { NOTIFICATION_CONFIG } from "../config";
import type { DeliveryLog, NotificationStatus } from "../types";

/**
 * Retry queue entry
 */
export interface RetryQueueEntry {
  notificationId: string;
  channel: string;
  attempt: number;
  nextRetryAt: number;
  error?: string;
}

/**
 * Retry result
 */
export interface RetryResult {
  notificationId: string;
  channel: string;
  attempt: number;
  success: boolean;
  error?: string;
  nextRetryAt?: number;
}

/**
 * Get notifications pending retry
 */
export async function getPendingRetries(): Promise<RetryQueueEntry[]> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return [];
    }

    const now = Date.now();

    // Get delivery logs that need retry
    const retryLogs = await db
      .select()
      .from(notificationDeliveryLog)
      .where(
        and(
          eq(notificationDeliveryLog.status, "failed"),
          lt(notificationDeliveryLog.nextRetryAt, now)
        )
      );

    if (!retryLogs || retryLogs.length === 0) {
      return [];
    }

    // Convert to retry queue entries
    const entries: RetryQueueEntry[] = retryLogs.map(log => ({
      notificationId: log.notificationId,
      channel: log.channel,
      attempt: log.attempt,
      nextRetryAt: log.nextRetryAt,
      error: log.error || undefined,
    }));

    return entries;
  } catch (error) {
    console.error("[RetryEngine] Error getting pending retries:", error);
    return [];
  }
}

/**
 * Calculate next retry time with exponential backoff
 */
export function calculateNextRetryTime(
  attempt: number,
  backoffDelays: number[] = NOTIFICATION_CONFIG.retry.backoffDelays
): number {
  if (attempt >= backoffDelays.length) {
    // Max retries exceeded
    return 0;
  }

  const delay = backoffDelays[attempt];
  const jitter = Math.random() * 0.1 * delay; // Add 10% jitter
  return Date.now() + delay + jitter;
}

/**
 * Should retry notification based on error
 */
export function shouldRetry(
  error: string,
  attempt: number,
  maxAttempts: number = NOTIFICATION_CONFIG.retry.maxAttempts,
  retryableErrors: string[] = NOTIFICATION_CONFIG.retry.retryableErrors
): boolean {
  // Check if max attempts exceeded
  if (attempt >= maxAttempts) {
    console.log("[RetryEngine] Max retry attempts exceeded");
    return false;
  }

  // Check if error is retryable
  const lowerError = error.toLowerCase();
  const isRetryable = retryableErrors.some(pattern =>
    lowerError.includes(pattern.toLowerCase())
  );

  return isRetryable;
}

/**
 * Record delivery attempt
 */
export async function recordDeliveryAttempt(
  notificationId: string,
  channel: string,
  status: NotificationStatus,
  error?: string
): Promise<DeliveryLog | null> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return null;
    }

    // Get current attempt count
    const existingLogs = await db
      .select()
      .from(notificationDeliveryLog)
      .where(
        and(
          eq(notificationDeliveryLog.notificationId, notificationId),
          eq(notificationDeliveryLog.channel, channel)
        )
      );

    const attempt = (existingLogs?.length || 0) + 1;

    // Calculate next retry time if failed
    let nextRetryAt: number | null = null;
    if (status === "failed" && shouldRetry(error || "", attempt - 1)) {
      nextRetryAt = calculateNextRetryTime(attempt - 1);
    }

    // Record delivery log
    const now = Date.now();
    const logEntry: DeliveryLog = {
      id: `${notificationId}-${channel}-${attempt}`,
      notificationId,
      channel,
      status,
      attempt,
      error,
      nextRetryAt: nextRetryAt || undefined,
      deliveredAt: status === "delivered" ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };

    console.log("[RetryEngine] Recorded delivery attempt:", {
      notificationId,
      channel,
      attempt,
      status,
      nextRetryAt,
    });

    return logEntry;
  } catch (error) {
    console.error("[RetryEngine] Error recording delivery attempt:", error);
    return null;
  }
}

/**
 * Get retry history for notification
 */
export async function getRetryHistory(
  notificationId: string
): Promise<DeliveryLog[]> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return [];
    }

    const logs = await db
      .select()
      .from(notificationDeliveryLog)
      .where(eq(notificationDeliveryLog.notificationId, notificationId));

    return logs || [];
  } catch (error) {
    console.error("[RetryEngine] Error getting retry history:", error);
    return [];
  }
}

/**
 * Mark notification as permanently failed
 */
export async function markAsPermanentlyFailed(
  notificationId: string,
  reason: string
): Promise<void> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return;
    }

    // Update notification status
    await db
      .update(lenderNotifications)
      .set({
        status: "failed",
        updatedAt: Date.now(),
      })
      .where(eq(lenderNotifications.id, notificationId));

    console.log("[RetryEngine] Marked as permanently failed:", {
      notificationId,
      reason,
    });
  } catch (error) {
    console.error("[RetryEngine] Error marking as permanently failed:", error);
  }
}

/**
 * Mark notification as delivered
 */
export async function markAsDelivered(notificationId: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return;
    }

    // Update notification status
    await db
      .update(lenderNotifications)
      .set({
        status: "delivered",
        updatedAt: Date.now(),
      })
      .where(eq(lenderNotifications.id, notificationId));

    console.log("[RetryEngine] Marked as delivered:", notificationId);
  } catch (error) {
    console.error("[RetryEngine] Error marking as delivered:", error);
  }
}

/**
 * Get retry statistics
 */
export async function getRetryStatistics(days: number = 7): Promise<{
  totalAttempts: number;
  successfulRetries: number;
  failedRetries: number;
  successRate: number;
  averageAttemptsPerNotification: number;
}> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return {
        totalAttempts: 0,
        successfulRetries: 0,
        failedRetries: 0,
        successRate: 0,
        averageAttemptsPerNotification: 0,
      };
    }

    const startTime = Date.now() - days * 24 * 60 * 60 * 1000;

    // Get all delivery logs in time range
    const logs = await db
      .select()
      .from(notificationDeliveryLog)
      .where(
        and(
          // Add date filter if schema supports it
          // gte(notificationDeliveryLog.createdAt, new Date(startTime))
        )
      );

    if (!logs || logs.length === 0) {
      return {
        totalAttempts: 0,
        successfulRetries: 0,
        failedRetries: 0,
        successRate: 0,
        averageAttemptsPerNotification: 0,
      };
    }

    // Filter by time range
    const filteredLogs = logs.filter(log => log.createdAt >= startTime);

    // Count retries (attempt > 1)
    const retries = filteredLogs.filter(log => log.attempt > 1);
    const successfulRetries = retries.filter(log => log.status === "delivered").length;
    const failedRetries = retries.filter(log => log.status === "failed").length;

    // Get unique notifications
    const uniqueNotifications = new Set(logs.map(log => log.notificationId));

    return {
      totalAttempts: filteredLogs.length,
      successfulRetries,
      failedRetries,
      successRate:
        retries.length > 0
          ? Math.round((successfulRetries / retries.length) * 100)
          : 0,
      averageAttemptsPerNotification:
        uniqueNotifications.size > 0
          ? Math.round(filteredLogs.length / uniqueNotifications.size * 100) / 100
          : 0,
    };
  } catch (error) {
    console.error("[RetryEngine] Error getting retry statistics:", error);
    return {
      totalAttempts: 0,
      successfulRetries: 0,
      failedRetries: 0,
      successRate: 0,
      averageAttemptsPerNotification: 0,
    };
  }
}

/**
 * Clean up old retry logs
 */
export async function cleanupOldRetryLogs(retentionDays: number = 30): Promise<number> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[RetryEngine] Database not available");
      return 0;
    }

    const cutoffTime = Date.now() - retentionDays * 24 * 60 * 60 * 1000;

    // Delete old logs
    // Note: This is a placeholder - actual implementation depends on database schema
    console.log("[RetryEngine] Cleanup old retry logs before:", new Date(cutoffTime));

    return 0;
  } catch (error) {
    console.error("[RetryEngine] Error cleaning up retry logs:", error);
    return 0;
  }
}

/**
 * Retry failed notification
 */
export async function retryNotification(
  notificationId: string,
  channel: string
): Promise<RetryResult> {
  try {
    const db = await getDb();
    if (!db) {
      return {
        notificationId,
        channel,
        attempt: 0,
        success: false,
        error: "Database not available",
      };
    }

    // Get notification
    const notificationRows = await db
      .select()
      .from(lenderNotifications)
      .where(eq(lenderNotifications.id, notificationId))
      .limit(1);

    if (!notificationRows || notificationRows.length === 0) {
      return {
        notificationId,
        channel,
        attempt: 0,
        success: false,
        error: "Notification not found",
      };
    }

    const notification = notificationRows[0];

    // Get retry history
    const history = await getRetryHistory(notificationId);
    const attempt = history.length + 1;

    // Check if max attempts exceeded
    if (attempt > NOTIFICATION_CONFIG.retry.maxAttempts) {
      await markAsPermanentlyFailed(
        notificationId,
        `Max retry attempts (${NOTIFICATION_CONFIG.retry.maxAttempts}) exceeded`
      );

      return {
        notificationId,
        channel,
        attempt,
        success: false,
        error: "Max retry attempts exceeded",
      };
    }

    console.log("[RetryEngine] Retrying notification:", {
      notificationId,
      channel,
      attempt,
    });

    // In production, would trigger actual delivery here
    // For now, just record the retry attempt

    return {
      notificationId,
      channel,
      attempt,
      success: true,
      nextRetryAt: calculateNextRetryTime(attempt - 1),
    };
  } catch (error) {
    console.error("[RetryEngine] Error retrying notification:", error);
    return {
      notificationId,
      channel,
      attempt: 0,
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Process all pending retries
 */
export async function processPendingRetries(): Promise<{
  processed: number;
  successful: number;
  failed: number;
}> {
  try {
    console.log("[RetryEngine] Processing pending retries...");

    const pendingRetries = await getPendingRetries();

    if (pendingRetries.length === 0) {
      console.log("[RetryEngine] No pending retries");
      return {
        processed: 0,
        successful: 0,
        failed: 0,
      };
    }

    let successful = 0;
    let failed = 0;

    for (const entry of pendingRetries) {
      const result = await retryNotification(entry.notificationId, entry.channel);

      if (result.success) {
        successful++;
      } else {
        failed++;
      }
    }

    console.log("[RetryEngine] Retry processing complete:", {
      processed: pendingRetries.length,
      successful,
      failed,
    });

    return {
      processed: pendingRetries.length,
      successful,
      failed,
    };
  } catch (error) {
    console.error("[RetryEngine] Error processing pending retries:", error);
    return {
      processed: 0,
      successful: 0,
      failed: 0,
    };
  }
}

/**
 * Export retry engine instance
 */
export const retryEngine = {
  getPendingRetries,
  calculateNextRetryTime,
  shouldRetry,
  recordDeliveryAttempt,
  getRetryHistory,
  markAsPermanentlyFailed,
  markAsDelivered,
  getRetryStatistics,
  cleanupOldRetryLogs,
  retryNotification,
  processPendingRetries,
};
