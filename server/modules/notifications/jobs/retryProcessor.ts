/**
 * Retry Processor Cron Job
 * Processes pending notification retries on a schedule
 */

import { retryEngine } from "../core/retryEngine";
import { CRON_SCHEDULES } from "../config";

/**
 * Process pending retries job
 */
export async function processPendingRetriesJob(): Promise<void> {
  try {
    console.log("[RetryProcessor] Starting pending retry processing job");

    const result = await retryEngine.processPendingRetries();

    console.log("[RetryProcessor] Job completed:", {
      processed: result.processed,
      successful: result.successful,
      failed: result.failed,
    });

    // Log metrics for monitoring
    if (result.processed > 0) {
      const successRate = Math.round((result.successful / result.processed) * 100);
      console.log("[RetryProcessor] Success rate:", `${successRate}%`);
    }
  } catch (error) {
    console.error("[RetryProcessor] Job failed:", error);
  }
}

/**
 * Cleanup old retry logs job
 */
export async function cleanupRetryLogsJob(): Promise<void> {
  try {
    console.log("[RetryProcessor] Starting retry logs cleanup job");

    const deleted = await retryEngine.cleanupOldRetryLogs(30);

    console.log("[RetryProcessor] Cleanup completed:", {
      deletedLogs: deleted,
    });
  } catch (error) {
    console.error("[RetryProcessor] Cleanup job failed:", error);
  }
}

/**
 * Get retry statistics job (for monitoring)
 */
export async function getRetryStatsJob(): Promise<void> {
  try {
    console.log("[RetryProcessor] Collecting retry statistics");

    const stats = await retryEngine.getRetryStatistics(7);

    console.log("[RetryProcessor] Retry statistics:", {
      totalAttempts: stats.totalAttempts,
      successfulRetries: stats.successfulRetries,
      failedRetries: stats.failedRetries,
      successRate: `${stats.successRate}%`,
      averageAttemptsPerNotification: stats.averageAttemptsPerNotification,
    });

    // Alert if success rate is too low
    if (stats.successfulRetries + stats.failedRetries > 0 && stats.successRate < 50) {
      console.warn("[RetryProcessor] Low retry success rate detected:", stats.successRate);
    }
  } catch (error) {
    console.error("[RetryProcessor] Stats collection failed:", error);
  }
}

/**
 * Start retry processor jobs
 */
export async function startRetryProcessorJobs(): Promise<void> {
  try {
    console.log("[RetryProcessor] Starting retry processor jobs");

    // In production, these would be scheduled with node-cron or similar
    // For now, just log that they're ready to be scheduled

    console.log("[RetryProcessor] Retry processor jobs ready");
    console.log("[RetryProcessor] Retry schedule:", CRON_SCHEDULES.retryEngine);
    console.log("[RetryProcessor] Cleanup schedule:", CRON_SCHEDULES.cleanupOldNotifications);
  } catch (error) {
    console.error("[RetryProcessor] Failed to start jobs:", error);
  }
}

/**
 * Stop retry processor jobs
 */
export async function stopRetryProcessorJobs(): Promise<void> {
  try {
    console.log("[RetryProcessor] Stopping retry processor jobs");
    // Cleanup code would go here
  } catch (error) {
    console.error("[RetryProcessor] Failed to stop jobs:", error);
  }
}

export const retryProcessor = {
  processPendingRetriesJob,
  cleanupRetryLogsJob,
  getRetryStatsJob,
  startRetryProcessorJobs,
  stopRetryProcessorJobs,
};
