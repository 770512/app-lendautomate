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

  const [alert] = await db
    .insert(alerts)
    .values({
      tenantId: input.tenantId,
      userId: input.userId,
      type: input.type,
      severity: input.severity,
      title: input.title,
      message: input.message,
      resolved: false,
    })
    .returning();

  if (!alert) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create alert",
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

    // Fetch alerts
    const alertList = await db
      .select()
      .from(alerts)
      .where(and(...conditions))
      .orderBy(desc(alerts.timestamp))
      .limit(limit)
      .offset(offset);

    // Fetch count - use a simpler approach
    const countQuery = await db
      .select({ count: sql<number>`COUNT(*) as count` })
      .from(alerts)
      .where(and(...conditions));

    let total = 0;
    if (countQuery && Array.isArray(countQuery) && countQuery.length > 0) {
      const countObj = countQuery[0];
      if (countObj && typeof countObj === 'object' && 'count' in countObj) {
        const countValue = countObj.count;
        total = typeof countValue === 'number' ? countValue : Number(countValue) || 0;
      }
    }

    return {
      alerts: alertList || [],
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

  const [alert] = await db
    .update(alerts)
    .set({
      resolved: true,
      resolvedAt: new Date(),
      resolvedBy: input.resolvedBy,
      resolutionNotes: input.resolutionNotes,
    })
    .where(and(eq(alerts.id, input.alertId), eq(alerts.tenantId, input.tenantId)))
    .returning();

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

  // Create default preferences
  const [newPrefs] = await db
    .insert(alertPreferences)
    .values({
      tenantId: input.tenantId,
      userId: input.userId,
      enabledAlertTypes: ["error_rate", "response_time", "sync_failed", "rate_limit"],
      enabledSeverities: ["high", "critical"],
      inAppNotifications: true,
      emailNotifications: true,
      slackNotifications: false,
      digestFrequency: "daily",
    })
    .returning();

  if (!newPrefs) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create alert preferences",
    });
  }

  return newPrefs;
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

  const updateData: any = {};
  if (input.enabledAlertTypes) updateData.enabledAlertTypes = input.enabledAlertTypes;
  if (input.enabledSeverities) updateData.enabledSeverities = input.enabledSeverities;
  if (input.inAppNotifications !== undefined) updateData.inAppNotifications = input.inAppNotifications;
  if (input.emailNotifications !== undefined) updateData.emailNotifications = input.emailNotifications;
  if (input.slackNotifications !== undefined) updateData.slackNotifications = input.slackNotifications;
  if (input.slackWebhookUrl) updateData.slackWebhookUrl = input.slackWebhookUrl;
  if (input.digestFrequency) updateData.digestFrequency = input.digestFrequency;
  if (input.quietHoursStart) updateData.quietHoursStart = input.quietHoursStart;
  if (input.quietHoursEnd) updateData.quietHoursEnd = input.quietHoursEnd;
  if (input.quietHoursTimezone) updateData.quietHoursTimezone = input.quietHoursTimezone;
  if (input.dndEnabled !== undefined) updateData.dndEnabled = input.dndEnabled;
  if (input.dndUntil) updateData.dndUntil = input.dndUntil;

  const [updated] = await db
    .update(alertPreferences)
    .set(updateData)
    .where(and(eq(alertPreferences.tenantId, input.tenantId), eq(alertPreferences.userId, input.userId)))
    .returning();

  if (!updated) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Alert preferences not found",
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

  // Check if alert type is enabled
  if (prefs.enabledAlertTypes && !prefs.enabledAlertTypes.includes(input.alertType)) {
    return false;
  }

  // Check if severity is enabled
  if (prefs.enabledSeverities && !prefs.enabledSeverities.includes(input.severity)) {
    return false;
  }

  // Check quiet hours
  if (prefs.quietHoursStart && prefs.quietHoursEnd) {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const [startHour, startMin] = prefs.quietHoursStart.split(":").map(Number);
    const [endHour, endMin] = prefs.quietHoursEnd.split(":").map(Number);
    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;

    if (startTime < endTime) {
      if (currentTime >= startTime && currentTime < endTime) return false;
    } else {
      if (currentTime >= startTime || currentTime < endTime) return false;
    }
  }

  // Check DND
  if (prefs.dndEnabled && prefs.dndUntil && new Date() < prefs.dndUntil) {
    return false;
  }

  return true;
}

/**
 * Get alert history for an alert
 */
export async function getAlertHistory(alertId: number): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(alertHistory)
    .where(eq(alertHistory.alertId, alertId))
    .orderBy(desc(alertHistory.timestamp));
}

/**
 * Get count of unresolved alerts for a user
 */
export async function getUnresolvedAlertCount(tenantId: number, userId: number): Promise<number> {
  try {
    const db = await getDb();
    if (!db) return 0;

    const result = await db
      .select({ count: sql<number>`COUNT(*) as count` })
      .from(alerts)
      .where(and(eq(alerts.tenantId, tenantId), eq(alerts.userId, userId), eq(alerts.resolved, false)));

    if (result && Array.isArray(result) && result.length > 0) {
      const countObj = result[0];
      if (countObj && typeof countObj === 'object' && 'count' in countObj) {
        const countValue = countObj.count;
        return typeof countValue === 'number' ? countValue : Number(countValue) || 0;
      }
    }

    return 0;
  } catch (error) {
    console.error("[getUnresolvedAlertCount] Error:", error);
    return 0;
  }
}
