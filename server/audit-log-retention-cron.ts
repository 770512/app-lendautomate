/**
 * audit-log-retention-cron.ts
 *
 * Runs nightly at 2 AM and deletes audit log entries older than the configured
 * retention period (default: 90 days).
 *
 * Schedule: "0 2 * * *" — every day at 02:00 server time
 */
import cron from "node-cron";
import { cleanupOldAuditLogs } from "./modules/notifications/audit/auditLog.db";

const RETENTION_DAYS = 90;

/**
 * Start the nightly audit log retention cron.
 * Deletes audit logs older than RETENTION_DAYS using cleanupOldAuditLogs.
 */
export function startAuditLogRetentionCron(): void {
  // Schedule: "0 2 * * *" — nightly at 2 AM
  cron.schedule("0 2 * * *", async () => {
    console.log("[AuditLogRetention] Running nightly cleanup...");
    try {
      const deleted = await cleanupOldAuditLogs(RETENTION_DAYS);
      console.log(`[AuditLogRetention] Deleted ${deleted} audit log entries older than ${RETENTION_DAYS} days.`);
    } catch (error) {
      console.error("[AuditLogRetention] Error during cleanup:", error);
    }
  });
  console.log("[AuditLogRetention] Nightly retention cron scheduled (0 2 * * *).");
}
