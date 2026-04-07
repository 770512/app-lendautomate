/**
 * audit-log-retention-cron.ts
 *
 * Runs nightly at 2 AM and deletes audit log entries older than each tenant's
 * configured retention period (auditLogRetentionDays in tenant_settings, default: 90 days).
 *
 * Schedule: "0 2 * * *" — every day at 02:00 server time
 */
import cron from "node-cron";
import { eq } from "drizzle-orm";
import { cleanupOldAuditLogs } from "./modules/notifications/audit/auditLog.db";
import { getDb } from "./db";
import { tenants, tenantSettings } from "../../drizzle/schema";

const DEFAULT_RETENTION_DAYS = 90;

/**
 * Fetch all active tenants with their configured auditLogRetentionDays.
 */
async function getTenantsWithRetentionDays(): Promise<Array<{ tenantId: number; retentionDays: number }>> {
  try {
    const db = await getDb();
    if (!db) return [];
    const rows = await db
      .select({
        tenantId: tenants.id,
        retentionDays: tenantSettings.auditLogRetentionDays,
      })
      .from(tenants)
      .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
      .where(eq(tenants.status, "active"));
    return rows.map((r) => ({
      tenantId: r.tenantId,
      retentionDays: r.retentionDays ?? DEFAULT_RETENTION_DAYS,
    }));
  } catch (err) {
    console.error("[AuditLogRetention] Failed to fetch tenant retention settings:", err);
    return [];
  }
}

/**
 * Start the nightly audit log retention cron.
 * Reads each tenant's auditLogRetentionDays from tenant_settings and calls
 * cleanupOldAuditLogs(retentionDays) per tenant.
 */
export function startAuditLogRetentionCron(): void {
  // Schedule: "0 2 * * *" — nightly at 2 AM
  cron.schedule("0 2 * * *", async () => {
    console.log("[AuditLogRetention] Running nightly cleanup...");
    try {
      const tenantList = await getTenantsWithRetentionDays();
      if (tenantList.length === 0) {
        // Fallback: run global cleanup with default retention
        const deleted = await cleanupOldAuditLogs(DEFAULT_RETENTION_DAYS);
        console.log(`[AuditLogRetention] Deleted ${deleted} audit log entries older than ${DEFAULT_RETENTION_DAYS} days (global fallback).`);
        return;
      }
      let totalDeleted = 0;
      for (const { tenantId, retentionDays } of tenantList) {
        const deleted = await cleanupOldAuditLogs(retentionDays, tenantId);
        totalDeleted += deleted;
        if (deleted > 0) {
          console.log(`[AuditLogRetention] Tenant ${tenantId}: deleted ${deleted} entries older than ${retentionDays} days.`);
        }
      }
      console.log(`[AuditLogRetention] Nightly cleanup complete. Total deleted: ${totalDeleted}.`);
    } catch (error) {
      console.error("[AuditLogRetention] Error during cleanup:", error);
    }
  });
  console.log("[AuditLogRetention] Nightly retention cron scheduled (0 2 * * *) — reads retentionDays from tenantSettings.");
}
