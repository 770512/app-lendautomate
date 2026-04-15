/**
 * Notification Audit Log Database Helpers
 * Tracks all preference changes and delivery attempts
 */

import { getDb } from "../../../db";
import { auditLog, notificationAuditLog, users } from "../../../../drizzle/schema";
import { eq, and, desc, gte, lte, lt, gt, count, sql } from "drizzle-orm";

/**
 * Audit log entry types
 */
export type AuditLogType =
  | "preference_change"
  | "delivery_attempt"
  | "bounce_received"
  | "complaint_received"
  | "channel_disabled"
  | "channel_enabled"
  | "digest_sent"
  | "digest_failed"
  | "snooze_applied"
  | "snooze_expired"
  | "test_email_sent"
  | "preference_reset";

/**
 * Audit log entry
 */
export interface AuditLogEntry {
  id?: string;
  userId: string;
  actorName?: string;
  actorEmail?: string;
  type: AuditLogType;
  action: string;
  details: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp?: number;
  createdAt?: Date;
}

/**
 * Log preference change
 */
export async function logPreferenceChange(
  userId: string,
  action: string,
  details: Record<string, any>,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return;
    }

     // Insert into the real auditLog table
    await db.insert(auditLog).values({
      userId: userId ? Number(userId) : undefined,
      entityType: "preference",
      action,
      after: { ...details },
      ipAddress,
      userAgent,
    });
  } catch (error) {
    console.error("[AuditLog] Error logging preference change:", error);
  }
}

/**
 * Log delivery attempt
 */
export async function logDeliveryAttempt(
  userId: string,
  notificationId: string,
  channel: string,
  status: "sent" | "delivered" | "failed" | "bounced" | "complained",
  details: Record<string, any>,
  ipAddress?: string
): Promise<void> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return;
    }

     // Insert into the real auditLog table
    await db.insert(auditLog).values({
      userId: userId ? Number(userId) : undefined,
      entityType: "delivery",
      entityId: notificationId,
      action: status,
      metadata: { channel, status, ...details },
      ipAddress,
    });
  } catch (error) {
    console.error("[AuditLog] Error logging delivery attempt:", error);
  }
}

/**
 * Log bounce received
 */
export async function logBounceReceived(
  userId: string,
  email: string,
  bounceType: "permanent" | "temporary",
  bounceSubtype?: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "bounce_received", {
      email,
      bounceType,
      bounceSubtype,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging bounce:", error);
  }
}

/**
 * Log complaint received
 */
export async function logComplaintReceived(
  userId: string,
  email: string,
  complaintType: string,
  complaintSubtype?: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "complaint_received", {
      email,
      complaintType,
      complaintSubtype,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging complaint:", error);
  }
}

/**
 * Log channel disabled
 */
export async function logChannelDisabled(
  userId: string,
  channel: string,
  reason: string,
  ipAddress?: string
): Promise<void> {
  try {

    await logPreferenceChange(
      userId,
      "channel_disabled",
      {
        channel,
        reason,
        timestamp: Date.now(),
      },
      ipAddress
    );
  } catch (error) {
    console.error("[AuditLog] Error logging channel disabled:", error);
  }
}

/**
 * Log channel enabled
 */
export async function logChannelEnabled(
  userId: string,
  channel: string,
  ipAddress?: string
): Promise<void> {
  try {

    await logPreferenceChange(
      userId,
      "channel_enabled",
      {
        channel,
        timestamp: Date.now(),
      },
      ipAddress
    );
  } catch (error) {
    console.error("[AuditLog] Error logging channel enabled:", error);
  }
}

/**
 * Log digest sent
 */
export async function logDigestSent(
  userId: string,
  digestType: "daily" | "weekly",
  notificationCount: number,
  recipientEmail: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "digest_sent", {
      digestType,
      notificationCount,
      recipientEmail,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging digest sent:", error);
  }
}

/**
 * Log digest failed
 */
export async function logDigestFailed(
  userId: string,
  digestType: "daily" | "weekly",
  error: string,
  recipientEmail: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "digest_failed", {
      digestType,
      error,
      recipientEmail,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging digest failed:", error);
  }
}

/**
 * Log snooze applied
 */
export async function logSnoozeApplied(
  userId: string,
  notificationId: string,
  snoozeUntil: number,
  duration: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "snooze_applied", {
      notificationId,
      snoozeUntil,
      duration,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging snooze applied:", error);
  }
}

/**
 * Log snooze expired
 */
export async function logSnoozeExpired(
  userId: string,
  notificationId: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "snooze_expired", {
      notificationId,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging snooze expired:", error);
  }
}

/**
 * Log test email sent
 */
export async function logTestEmailSent(
  userId: string,
  recipientEmail: string,
  emailType: string
): Promise<void> {
  try {

    await logPreferenceChange(userId, "test_email_sent", {
      recipientEmail,
      emailType,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[AuditLog] Error logging test email sent:", error);
  }
}

/**
 * Log preference reset
 */
export async function logPreferenceReset(
  userId: string,
  ipAddress?: string
): Promise<void> {
  try {

    await logPreferenceChange(
      userId,
      "preference_reset",
      {
        timestamp: Date.now(),
      },
      ipAddress
    );
  } catch (error) {
    console.error("[AuditLog] Error logging preference reset:", error);
  }
}

/**
 * Get audit logs for user
 */
export async function getUserAuditLogs(
  userId: string,
  limit: number = 100,
  offset: number = 0
): Promise<AuditLogEntry[]> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return [];
    }
    const rows = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.userId, Number(userId)))
      .orderBy(desc(auditLog.createdAt))
      .limit(limit)
      .offset(offset);
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.userId ?? ""),
      type: (r.entityType as AuditLogType) ?? "preference_change",
      action: r.action,
      details: (r.after ?? r.metadata ?? {}) as Record<string, any>,
      ipAddress: r.ipAddress ?? undefined,
      userAgent: r.userAgent ?? undefined,
      timestamp: r.createdAt?.getTime(),
      createdAt: r.createdAt,
    }));
  } catch (error) {
    console.error("[AuditLog] Error getting audit logs:", error);
    return [];
  }
}

/**
 * Get audit logs by type
 */
export async function getAuditLogsByType(
  type: AuditLogType,
  startDate?: Date,
  endDate?: Date,
  limit: number = 100
): Promise<AuditLogEntry[]> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return [];
    }
    const conditions = [
      eq(auditLog.entityType, type),
      ...(startDate ? [gte(auditLog.createdAt, startDate)] : []),
      ...(endDate   ? [lte(auditLog.createdAt, endDate)]   : []),
    ];
    const rows = await db
      .select()
      .from(auditLog)
      .where(and(...conditions))
      .orderBy(desc(auditLog.createdAt))
      .limit(limit);
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.userId ?? ""),
      type: (r.entityType as AuditLogType) ?? "preference_change",
      action: r.action,
      details: (r.after ?? r.metadata ?? {}) as Record<string, any>,
      ipAddress: r.ipAddress ?? undefined,
      userAgent: r.userAgent ?? undefined,
      timestamp: r.createdAt?.getTime(),
      createdAt: r.createdAt,
    }));
  } catch (error) {
    console.error("[AuditLog] Error getting audit logs by type:", error);
    return [];
  }
}

/**
 * Get audit logs for date range
 */
export async function getAuditLogsForDateRange(
  startDate: Date,
  endDate: Date,
  userId?: string,
  limit: number = 500
): Promise<AuditLogEntry[]> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return [];
    }
    const conditions = [
      gte(auditLog.createdAt, startDate),
      lte(auditLog.createdAt, endDate),
      ...(userId ? [eq(auditLog.userId, Number(userId))] : []),
    ];
    // Join with users table to enrich with actorName and actorEmail
    const rows = await db
      .select({
        id: auditLog.id,
        userId: auditLog.userId,
        entityType: auditLog.entityType,
        action: auditLog.action,
        after: auditLog.after,
        metadata: auditLog.metadata,
        ipAddress: auditLog.ipAddress,
        userAgent: auditLog.userAgent,
        createdAt: auditLog.createdAt,
        actorName: users.name,
        actorEmail: users.email,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(auditLog.createdAt))
      .limit(limit);
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.userId ?? ""),
      actorName: r.actorName ?? undefined,
      actorEmail: r.actorEmail ?? undefined,
      type: (r.entityType as AuditLogType) ?? "preference_change",
      action: r.action,
      details: (r.after ?? r.metadata ?? {}) as Record<string, any>,
      ipAddress: r.ipAddress ?? undefined,
      userAgent: r.userAgent ?? undefined,
      timestamp: r.createdAt?.getTime(),
      createdAt: r.createdAt,
    }));
  } catch (error) {
    console.error("[AuditLog] Error getting audit logs for date range:", error);
    return [];
  }
}
/**
  * Export audit logs to CSV
 */
export async function exportAuditLogsToCSV(
  userId?: string,
  startDate?: Date,
  endDate?: Date,
  typeFilter?: string,    // optional: filter by log type
  searchQuery?: string,  // optional: free-text search across userId/action/details
  cursor?: number,       // cursor-based pagination: start after this auditLog id
  actionFilter?: string, // optional: filter by exact action value (e.g. ACCESS_REQUEST_RESOLVED)
): Promise<string> {
  try {
    const batchSize = 500;
    const csvRows: string[] = [];
    const header = ["Timestamp", "Actor Name", "Actor Email", "User ID", "Type", "Action", "Details", "IP Address", "User Agent"];
    csvRows.push(header.join(","));

    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return csvRows.join("\n");
    }

    // Uses db.select().from(auditLog) in paginated batches to avoid timeouts on large exports
    // Cursor-based pagination: fetch in batches to avoid timeouts on large exports

    let afterId = cursor ?? 0;
    let hasMore = true;

    // Paginate through all matching records using gt(auditLog.id, afterId)
    while (hasMore) {
      const effectiveStart = startDate || new Date(0);
      const effectiveEnd = endDate || new Date();
      const conditions: any[] = [
        gte(auditLog.createdAt, effectiveStart),
        lte(auditLog.createdAt, effectiveEnd),
        gt(auditLog.id, afterId),
        ...(userId ? [eq(auditLog.userId, Number(userId))] : []),
      ];

      const batch = await db
        .select({
          id: auditLog.id,
          userId: auditLog.userId,
          entityType: auditLog.entityType,
          action: auditLog.action,
          after: auditLog.after,
          metadata: auditLog.metadata,
          ipAddress: auditLog.ipAddress,
          userAgent: auditLog.userAgent,
          createdAt: auditLog.createdAt,
          actorName: users.name,
          actorEmail: users.email,
        })
        .from(auditLog)
        .leftJoin(users, eq(auditLog.userId, users.id))
        .where(and(...conditions))
        .orderBy(auditLog.id)
        .limit(batchSize);

      if (batch.length === 0) {
        hasMore = false;
        break;
      }

      for (const r of batch) {
        const logType = (r.entityType as string) ?? "";
        const logAction = r.action ?? "";
        const logDetails = (r.after ?? r.metadata ?? {}) as Record<string, any>;

        // Apply type filter
        if (typeFilter && logType !== typeFilter) continue;

        // Apply action filter
        if (actionFilter && logAction !== actionFilter) continue;

        // Apply search query filter (includes actorName and actorEmail)
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const matchesSearch =
            (String(r.userId ?? "")).toLowerCase().includes(q) ||
            logAction.toLowerCase().includes(q) ||
            JSON.stringify(logDetails).toLowerCase().includes(q) ||
            (r.actorName ?? "").toLowerCase().includes(q) ||
            (r.actorEmail ?? "").toLowerCase().includes(q);
          if (!matchesSearch) continue;
        }

        const row = [
          r.createdAt ? new Date(r.createdAt).toISOString() : "",
          r.actorName ?? "",
          r.actorEmail ?? "",
          String(r.userId ?? ""),
          logType,
          logAction,
          JSON.stringify(logDetails).replace(/"/g, '""'),
          r.ipAddress ?? "",
          r.userAgent ?? "",
        ];
        csvRows.push(row.map((cell) => `"${cell}"`).join(","));
      }

      // Advance cursor to last fetched id
      afterId = batch[batch.length - 1].id;

      // If we got fewer than batchSize rows, we've reached the end
      if (batch.length < batchSize) {
        hasMore = false;
      }
    }

    return csvRows.join("\n");
  } catch (error) {
    console.error("[AuditLog] Error exporting audit logs:", error);
    const fallbackHeader = ["Timestamp", "Actor Name", "Actor Email", "User ID", "Type", "Action", "Details", "IP Address", "User Agent"];
    return fallbackHeader.join(",");
  }
}

/**
 * Get audit log statistics.
 * Optimised: single SQL GROUP BY query instead of fetching all rows into JS.
 */
export async function getAuditLogStatistics(days: number = 7): Promise<{
  totalLogs: number;
  preferenceChanges: number;
  deliveryAttempts: number;
  bouncesReceived: number;
  complaintsReceived: number;
  channelsDisabled: number;
  digestsSent: number;
  digestsFailed: number;
}> {
  const zero = { totalLogs: 0, preferenceChanges: 0, deliveryAttempts: 0, bouncesReceived: 0, complaintsReceived: 0, channelsDisabled: 0, digestsSent: 0, digestsFailed: 0 };
  try {
    const db = await getDb();
    if (!db) return zero;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    // Single aggregation query: GROUP BY entityType within the date window
    const rows = await db
      .select({
        entityType: auditLog.entityType,
        cnt: count(auditLog.id),
      })
      .from(auditLog)
      .where(and(gte(auditLog.createdAt, startDate), lte(auditLog.createdAt, new Date())))
      .groupBy(auditLog.entityType);
    const map: Record<string, number> = {};
    let total = 0;
    for (const r of rows) {
      const n = Number(r.cnt);
      map[r.entityType] = n;
      total += n;
    }
    return {
      totalLogs: total,
      preferenceChanges: map["preference_change"] ?? 0,
      deliveryAttempts: map["delivery_attempt"] ?? 0,
      bouncesReceived: map["bounce_received"] ?? 0,
      complaintsReceived: map["complaint_received"] ?? 0,
      channelsDisabled: map["channel_disabled"] ?? 0,
      digestsSent: map["digest_sent"] ?? 0,
      digestsFailed: map["digest_failed"] ?? 0,
    };
  } catch (error) {
    console.error("[AuditLog] Error getting audit log statistics:", error);
    return zero;
  }
}

/**
 * Clean up old audit logs (retention policy)
 */
export async function cleanupOldAuditLogs(retentionDays: number = 90, tenantId?: number): Promise<number> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[AuditLog] Database not available");
      return 0;
    }

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    // Delete audit logs older than the cutoff date, optionally scoped to a specific tenant
    const whereClause = tenantId
      ? and(lt(auditLog.createdAt, cutoffDate), eq(auditLog.tenantId, tenantId))
      : lt(auditLog.createdAt, cutoffDate);
    const result = await db.delete(auditLog).where(whereClause);
    const deletedCount = (result as any)?.rowsAffected ?? 0;
    return deletedCount;
  } catch (error) {
    console.error("[AuditLog] Error cleaning up audit logs:", error);
    return 0;
  }
}

/**
 * Count audit logs matching the given filters.
 * Optimised: uses SQL COUNT with optional type filter.
 * When searchQuery is provided, uses a leftJoin with users to match actorName
 * and actorEmail via SQL LIKE instead of fetching all rows into JS.
 */
export async function countAuditLogs(
  startDate?: Date,
  endDate?: Date,
  typeFilter?: string,
  searchQuery?: string,
): Promise<number> {
  try {
    const db = await getDb();
    if (!db) return 0;
    const effectiveStart = startDate || new Date(0);
    const effectiveEnd = endDate || new Date();
    // No free-text search: pure SQL COUNT (no join needed)
    if (!searchQuery) {
      const conds: any[] = [gte(auditLog.createdAt, effectiveStart), lte(auditLog.createdAt, effectiveEnd), ...(typeFilter ? [eq(auditLog.entityType, typeFilter)] : [])];
      const [{ total }] = await db.select({ total: count(auditLog.id) }).from(auditLog).where(and(...conds));
      return Number(total);
    }
    // Free-text search: push LIKE conditions to SQL (actorName=users.name, actorEmail=users.email)
    const likeQ = `%${searchQuery}%`;
    const conditions: any[] = [
      gte(auditLog.createdAt, effectiveStart),
      lte(auditLog.createdAt, effectiveEnd),
      ...(typeFilter ? [eq(auditLog.entityType, typeFilter)] : []),
      sql`(
        CAST(${auditLog.userId} AS CHAR) LIKE ${likeQ} OR
        ${auditLog.action} LIKE ${likeQ} OR
        CAST(${auditLog.after} AS CHAR) LIKE ${likeQ} OR
        CAST(${auditLog.metadata} AS CHAR) LIKE ${likeQ} OR
        ${users.name} LIKE ${likeQ} OR  -- actorName
        ${users.email} LIKE ${likeQ}    -- actorEmail
      )`,
    ];
    const [{ total }] = await db
      .select({ total: count(auditLog.id) })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.userId, users.id))
      .where(and(...conditions));
    return Number(total);
  } catch {
    return 0;
  }
}

/**
 * Export audit log helpers
 */
export const auditLogDb = {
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
};
