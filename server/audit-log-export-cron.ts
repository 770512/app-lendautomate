/**
 * audit-log-export-cron.ts
 *
 * Runs hourly and checks each tenant's auditLogExportCadence setting to decide
 * whether to send the CSV export for that tenant this hour.
 *
 * Supported cadences (stored in tenant_settings.auditLogExportCadence):
 *   "daily"   — fires every day at the configured hour (auditLogExportHour)
 *   "weekly"  — fires every Monday at the configured hour
 *   "monthly" — fires on the 1st of each month at the configured hour
 *
 * Defaults: enabled=true, cadence="weekly", hour=7
 */

import cron from "node-cron";
import { getDb } from "./db";
import { auditLog, users, tenants, tenantSettings } from "../../drizzle/schema";
import { and, eq, gte, or } from "drizzle-orm";
import { sendEmail } from "./_core/email";

// ── HTML email builder ─────────────────────────────────────────────────────────
function buildHtml(adminName: string, periodStart: Date, periodEnd: Date, rowCount: number, cadence: string): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const periodLabel = cadence === "daily" ? "the past 24 hours" : cadence === "monthly" ? "the past month" : cadence === "quarterly" ? "the past 90 days" : "the past 7 days";
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
      <h2 style="color:#1d4ed8">Audit Log Export</h2>
      <p>Hi ${adminName},</p>
      <p>
        Please find attached the audit log export for your platform covering
        <strong>${fmt(periodStart)}</strong> to <strong>${fmt(periodEnd)}</strong>
        (${periodLabel}).
      </p>
      <p>This export contains <strong>${rowCount} event${rowCount === 1 ? "" : "s"}</strong>.</p>
      <p style="color:#6b7280;font-size:13px">
        This is an automated ${cadence} export. You can configure the schedule in
        Super Admin → Configuration → Settings → Audit Log Export.
      </p>
    </div>
  `;
}

// ── Count CSV rows (excluding header) ─────────────────────────────────────────
function countCsvRows(csv: string): number {
  if (!csv) return 0;
  const lines = csv.split("\n").filter((l) => l.trim().length > 0);
  return Math.max(0, lines.length - 1);
}

// ── Determine if a tenant should receive its export this hour ─────────────────
function shouldRunForTenant(cadence: string, exportHour: number, now: Date): boolean {
  const h = now.getHours();
  if (h !== exportHour) return false;
  if (cadence === "daily") return true;
  if (cadence === "weekly") return now.getDay() === 1; // Monday
  if (cadence === "monthly") return now.getDate() === 1;
  if (cadence === "quarterly") {
    // Fire on the 1st of Jan (0), Apr (3), Jul (6), Oct (9)
    const m = now.getMonth();
    return now.getDate() === 1 && (m === 0 || m === 3 || m === 6 || m === 9);
  }
  return false;
}

// ── Core export function for a single tenant ──────────────────────────────────
async function exportForTenant(tenantId: number, tenantName: string, cadence: string, now: Date): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const lookbackMs =
    cadence === "daily"
      ? 24 * 60 * 60 * 1000
      : cadence === "monthly"
      ? 31 * 24 * 60 * 60 * 1000
      : cadence === "quarterly"
      ? 90 * 24 * 60 * 60 * 1000
      : 7 * 24 * 60 * 60 * 1000;
  const periodStart = new Date(now.getTime() - lookbackMs);

  const recentLogs = await db
    .select({ id: auditLog.id })
    .from(auditLog)
    .where(and(eq(auditLog.tenantId, tenantId), gte(auditLog.createdAt, periodStart)))
    .limit(1);

  if (recentLogs.length === 0) {
    console.log(`[AuditLogExportCron] No audit logs for tenant ${tenantId} (${tenantName}) — skipping`);
    return;
  }

  const allLogs = await db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.tenantId, tenantId), gte(auditLog.createdAt, periodStart)))
    .orderBy(auditLog.createdAt);

  const header = ["Timestamp", "User Email", "Entity Type", "Entity ID", "Action", "IP Address"];
  const csvRows = [header.join(",")];
  for (const log of allLogs) {
    const row = [
      new Date(log.createdAt).toISOString(),
      log.userEmail ?? "",
      log.entityType,
      log.entityId ?? "",
      log.action,
      log.ipAddress ?? "",
    ];
    csvRows.push(row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","));
  }
  const csv = csvRows.join("\n");
  const rowCount = countCsvRows(csv);
  if (rowCount === 0) return;

  const admins = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.tenantId, tenantId), or(eq(users.role, "admin"), eq(users.role, "super_admin"))));

  if (admins.length === 0) {
    console.warn(`[AuditLogExportCron] No admin users for tenant ${tenantId}`);
    return;
  }

  const csvBuffer = Buffer.from(csv, "utf-8");
  const dateLabel = now.toISOString().slice(0, 10);
  const filename = `audit-log-${tenantId}-${dateLabel}.csv`;
  const cadenceLabel = cadence.charAt(0).toUpperCase() + cadence.slice(1);

  for (const admin of admins) {
    if (!admin.email) continue;
    try {
      await sendEmail({
        to: admin.email,
        subject: `[LendAutomate] ${cadenceLabel} Audit Log Export — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
        html: buildHtml(admin.name ?? "Admin", periodStart, now, rowCount, cadence),
        attachments: [{ filename, content: csvBuffer, contentType: "text/csv" }],
      });
      console.log(`[AuditLogExportCron] Sent ${cadence} CSV to ${admin.email} (tenant ${tenantId}, ${rowCount} rows)`);
    } catch (emailErr) {
      console.error(`[AuditLogExportCron] Failed to send to ${admin.email}:`, emailErr);
    }
  }
}

// ── Main hourly check ──────────────────────────────────────────────────────────
export async function runAuditLogExportCheck(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[AuditLogExportCron] Database not available");
    return;
  }
  const now = new Date();
  try {
    const rows = await db
      .select({
        tenantId: tenants.id,
        tenantName: tenants.name,
        exportEnabled: tenantSettings.auditLogExportEnabled,
        exportCadence: tenantSettings.auditLogExportCadence,
        exportHour: tenantSettings.auditLogExportHour,
      })
      .from(tenants)
      .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id));

    for (const row of rows) {
      const enabled = row.exportEnabled ?? true;
      if (!enabled) continue;
      const cadence = row.exportCadence ?? "weekly";
      const hour = row.exportHour ?? 7;
      if (!shouldRunForTenant(cadence, hour, now)) continue;
      try {
        await exportForTenant(row.tenantId, row.tenantName ?? `Tenant #${row.tenantId}`, cadence, now);
      } catch (err) {
        console.error(`[AuditLogExportCron] Error for tenant ${row.tenantId}:`, err);
      }
    }
  } catch (err) {
    console.error("[AuditLogExportCron] Unhandled error:", err);
  }
}

// Keep the old function name as an alias for backward compatibility / tests
export async function sendWeeklyAuditLogExport(): Promise<void> {
  return runAuditLogExportCheck();
}

// ── Cron registration ──────────────────────────────────────────────────────────
/**
 * Start the audit log export cron.
 * Runs every hour and checks per-tenant settings to decide whether to send.
 * Cron expression: 0 0 * * * *  (every hour on the hour)
 */
export function startAuditLogExportCron(): void {
  cron.schedule("0 2 * * * *", async () => {
    console.log(`[AuditLogExportCron] Hourly check at ${new Date().toISOString()}`);
    try {
      await runAuditLogExportCheck();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[AuditLogExportCron] Unhandled error:", message);
    }
  });
  console.log("[AuditLogExportCron] Scheduled — runs hourly, respects per-tenant cadence (daily/weekly/monthly).");
}
