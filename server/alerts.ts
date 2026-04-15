import { getDb } from "./db";
import { alerts, alertPreferences, alertHistory, Alert, InsertAlert, AlertPreference, InsertAlertPreference } from "../drizzle/schema";
import { eq, and, desc, lte, gte, inArray, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

/**
 * Create a new alert
 */
export async function createAlert(input: {
  tenantId: number;
  userId: number;
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  message: string;
}): Promise<Alert> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

  const insertResult = await db
    .insert(alerts)
    .values({
      tenantId: input.tenantId,
      userId: input.userId,
      type: input.type,
      severity: input.severity,
      title: input.title,
      message: input.message,
      resolved: false,
    }).$returningId();

  const insertedId = insertResult[0]?.id;
  if (!insertedId) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create alert",
    });
  }

  const [alert] = await db.select().from(alerts).where(eq(alerts.id, insertedId)).limit(1);
  if (!alert) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to retrieve created alert",
    });
  }

  return alert;
}

/**
 * Get alerts for a user with filtering and pagination
 */
export async function getAlerts(input: {
  tenantId: number;
  userId: number;
  resolved?: boolean;
  types?: string[];
  severities?: string[];
  limit?: number;
  offset?: number;
}): Promise<{ alerts: Alert[]; total: number }> {
  try {
    const db = await getDb();
    if (!db) return { alerts: [], total: 0 };

    const limit = input.limit || 20;
    const offset = input.offset || 0;

    const conditions: any[] = [
      eq(alerts.tenantId, input.tenantId),
      eq(alerts.userId, input.userId),
    ];

    if (input.resolved !== undefined) {
      conditions.push(eq(alerts.resolved, input.resolved));
    }

    if (input.types && input.types.length > 0) {
      conditions.push(inArray(alerts.type, input.types));
    }

    if (input.severities && input.severities.length > 0) {
      conditions.push(inArray(alerts.severity, input.severities as any));
    }

    // Fetch alerts with explicit column selection
    const alertList = await db
      .select({
        id: alerts.id,
        tenantId: alerts.tenantId,
        userId: alerts.userId,
        type: alerts.type,
        severity: alerts.severity,
        title: alerts.title,
        message: alerts.message,
        resolved: alerts.resolved,
        timestamp: alerts.timestamp,
        resolvedAt: alerts.resolvedAt,
        resolvedBy: alerts.resolvedBy,
        resolutionNotes: alerts.resolutionNotes,
      })
      .from(alerts)
      .where(and(...conditions))
      .orderBy(desc(alerts.timestamp))
      .limit(limit)
      .offset(offset);

    // Fetch count with proper casting
    const countResult = await db
      .select({ count: sql<number>`CAST(COUNT(*) AS SIGNED)` })
      .from(alerts)
      .where(and(...conditions));

    let total = 0;
    if (Array.isArray(countResult) && countResult.length > 0) {
      const row = countResult[0];
      if (row && typeof row === 'object' && 'count' in row) {
        total = Number(row.count) || 0;
      }
    }

    // Filter out any alerts with undefined id
    const validAlerts = (alertList || []).filter(alert => alert && alert.id !== undefined && alert.id !== null);

    return {
      alerts: validAlerts as Alert[],
      total,
    };
  } catch (error) {
    console.error("[getAlerts] Error:", error);
    return { alerts: [], total: 0 };
  }
}

/**
 * Resolve an alert
 */
export async function resolveAlert(input: {
  tenantId: number;
  alertId: number;
  resolvedBy: number;
  resolutionNotes?: string;
}): Promise<Alert> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

  await db
    .update(alerts)
    .set({
      resolved: true,
      resolvedAt: new Date(),
      resolvedBy: input.resolvedBy,
      resolutionNotes: input.resolutionNotes,
    })
    .where(and(eq(alerts.id, input.alertId), eq(alerts.tenantId, input.tenantId)));

  const [alert] = await db.select().from(alerts).where(and(eq(alerts.id, input.alertId), eq(alerts.tenantId, input.tenantId))).limit(1);
  if (!alert) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Alert not found",
    });
  }

  return alert;
}

/**
 * Delete an alert
 */
export async function deleteAlert(input: {
  tenantId: number;
  alertId: number;
}): Promise<void> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

  await db
    .delete(alerts)
    .where(and(eq(alerts.id, input.alertId), eq(alerts.tenantId, input.tenantId)));
}

/**
 * Get or create alert preferences for a user
 */
export async function getOrCreateAlertPreferences(input: {
  tenantId: number;
  userId: number;
}): Promise<AlertPreference> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

  const existing = await db
    .select()
    .from(alertPreferences)
    .where(and(eq(alertPreferences.tenantId, input.tenantId), eq(alertPreferences.userId, input.userId)))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  const prefInsertResult = await db
    .insert(alertPreferences)
    .values({
      tenantId: input.tenantId,
      userId: input.userId,
      enabledAlertTypes: [],
      enabledSeverities: ["high", "critical"],
      inAppNotifications: true,
      emailNotifications: false,
      slackNotifications: false,
      digestFrequency: "daily",
    }).$returningId();

  const prefId = prefInsertResult[0]?.id;
  if (!prefId) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create alert preferences",
    });
  }

  const [prefs] = await db.select().from(alertPreferences).where(eq(alertPreferences.id, prefId)).limit(1);
  if (!prefs) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to retrieve alert preferences",
    });
  }

  return prefs;
}

/**
 * Update alert preferences
 */
export async function updateAlertPreferences(input: {
  tenantId: number;
  userId: number;
  enabledAlertTypes?: string[];
  enabledSeverities?: string[];
  inAppNotifications?: boolean;
  emailNotifications?: boolean;
  slackNotifications?: boolean;
  slackWebhookUrl?: string;
  digestFrequency?: "off" | "daily" | "weekly";
  quietHoursStart?: string;
  quietHoursEnd?: string;
  quietHoursTimezone?: string;
  dndEnabled?: boolean;
  dndUntil?: Date;
}): Promise<AlertPreference> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

  const prefs = await getOrCreateAlertPreferences({
    tenantId: input.tenantId,
    userId: input.userId,
  });

  const updateData: any = {};
  if (input.enabledAlertTypes !== undefined) updateData.enabledAlertTypes = input.enabledAlertTypes;
  if (input.enabledSeverities !== undefined) updateData.enabledSeverities = input.enabledSeverities;
  if (input.inAppNotifications !== undefined) updateData.inAppNotifications = input.inAppNotifications;
  if (input.emailNotifications !== undefined) updateData.emailNotifications = input.emailNotifications;
  if (input.slackNotifications !== undefined) updateData.slackNotifications = input.slackNotifications;
  if (input.slackWebhookUrl !== undefined) updateData.slackWebhookUrl = input.slackWebhookUrl;
  if (input.digestFrequency !== undefined) updateData.digestFrequency = input.digestFrequency;
  if (input.quietHoursStart !== undefined) updateData.quietHoursStart = input.quietHoursStart;
  if (input.quietHoursEnd !== undefined) updateData.quietHoursEnd = input.quietHoursEnd;
  if (input.quietHoursTimezone !== undefined) updateData.quietHoursTimezone = input.quietHoursTimezone;
  if (input.dndEnabled !== undefined) updateData.dndEnabled = input.dndEnabled;
  if (input.dndUntil !== undefined) updateData.dndUntil = input.dndUntil;

  await db
    .update(alertPreferences)
    .set(updateData)
    .where(and(eq(alertPreferences.tenantId, input.tenantId), eq(alertPreferences.userId, input.userId)));

  const [updated] = await db.select().from(alertPreferences).where(and(eq(alertPreferences.tenantId, input.tenantId), eq(alertPreferences.userId, input.userId))).limit(1);
  if (!updated) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to update alert preferences",
    });
  }

  return updated;
}

/**
 * Check if an alert should be sent based on user preferences
 */
export async function shouldSendAlert(input: {
  tenantId: number;
  userId: number;
  alertType: string;
  severity: "low" | "medium" | "high" | "critical";
}): Promise<boolean> {
  const prefs = await getOrCreateAlertPreferences({
    tenantId: input.tenantId,
    userId: input.userId,
  });

  // Check if DND is active
  if (prefs.dndEnabled && prefs.dndUntil && new Date() < prefs.dndUntil) {
    return false;
  }

  // Check if alert type is enabled
  if (prefs.enabledAlertTypes && prefs.enabledAlertTypes.length > 0) {
    if (!prefs.enabledAlertTypes.includes(input.alertType)) {
      return false;
    }
  }

  // Check if severity is enabled
  if (prefs.enabledSeverities && prefs.enabledSeverities.length > 0) {
    if (!prefs.enabledSeverities.includes(input.severity)) {
      return false;
    }
  }

  // Check quiet hours
  if (prefs.quietHoursStart && prefs.quietHoursEnd) {
    const now = new Date();
    const [startHour, startMin] = prefs.quietHoursStart.split(":").map(Number);
    const [endHour, endMin] = prefs.quietHoursEnd.split(":").map(Number);
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const quietStart = startHour * 60 + startMin;
    const quietEnd = endHour * 60 + endMin;

    if (quietStart < quietEnd) {
      if (currentTime >= quietStart && currentTime < quietEnd) return false;
    } else {
      if (currentTime >= quietStart || currentTime < quietEnd) return false;
    }
  }

  return true;
}

/**
 * Get alert history for audit trail
 */
export async function getAlertHistory(input: {
  tenantId: number;
  alertId: number;
  limit?: number;
  offset?: number;
}): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(alertHistory)
    .where(and(eq(alertHistory.tenantId, input.tenantId), eq(alertHistory.alertId, input.alertId)))
    .orderBy(desc(alertHistory.timestamp))
    .limit(input.limit || 50)
    .offset(input.offset || 0);
}

/**
 * Get count of unresolved alerts for a user
 */
export async function getUnresolvedAlertCount(input: {
  tenantId: number;
  userId: number;
}): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  try {
    const result = await db
      .select({ count: sql<number>`CAST(COUNT(*) AS SIGNED)` })
      .from(alerts)
      .where(
        and(
          eq(alerts.tenantId, input.tenantId),
          eq(alerts.userId, input.userId),
          eq(alerts.resolved, false)
        )
      );

    if (Array.isArray(result) && result.length > 0) {
      const row = result[0];
      if (row && typeof row === 'object' && 'count' in row) {
        return Number(row.count) || 0;
      }
    }

    return 0;
  } catch (error) {
    console.error("[getUnresolvedAlertCount] Error:", error);
    return 0;
  }
}
