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
  const db = await getDb();
  if (!db) return { alerts: [], total: 0 };

  const limit = input.limit || 20;
  const offset = input.offset || 0;

  const conditions = [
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

  const [alertList, countResult] = await Promise.all([
    db
      .select()
      .from(alerts)
      .where(and(...conditions))
      .orderBy(desc(alerts.timestamp))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`cast(count(*) as unsigned)` })
      .from(alerts)
      .where(and(...conditions)),
  ]);

  let total = 0;
  if (countResult && countResult.length > 0 && countResult[0]) {
    const countValue = countResult[0].count;
    total = typeof countValue === 'number' ? countValue : Number(countValue) || 0;
  }

  return {
    alerts: alertList,
    total,
  };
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

  const [prefs] = await db
    .insert(alertPreferences)
    .values({
      tenantId: input.tenantId,
      userId: input.userId,
      enabledAlertTypes: ["error_rate", "response_time", "sync_failed", "rate_limit"],
      enabledSeverities: ["high", "critical"],
      inAppNotifications: true,
      emailNotifications: false,
      slackNotifications: false,
    })
    .returning();

  if (!prefs) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create alert preferences",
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
  digestFrequency?: "daily" | "weekly" | "off";
  quietHoursStart?: string;
  quietHoursEnd?: string;
  quietHoursTimezone?: string;
  dndEnabled?: boolean;
  dndUntil?: Date;
}): Promise<AlertPreference> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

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

  const [prefs] = await db
    .update(alertPreferences)
    .set(updateData)
    .where(and(eq(alertPreferences.tenantId, input.tenantId), eq(alertPreferences.userId, input.userId)))
    .returning();

  if (!prefs) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Alert preferences not found",
    });
  }

  return prefs;
}

/**
 * Check if an alert should be sent based on user preferences
 */
export async function shouldSendAlert(input: {
  tenantId: number;
  userId: number;
  alertType: string;
  severity: string;
}): Promise<boolean> {
  const prefs = await getOrCreateAlertPreferences({
    tenantId: input.tenantId,
    userId: input.userId,
  });

  // Check if alert type is enabled
  if (!prefs.enabledAlertTypes.includes(input.alertType)) {
    return false;
  }

  // Check if severity is enabled
  if (!prefs.enabledSeverities.includes(input.severity)) {
    return false;
  }

  // Check quiet hours
  if (prefs.quietHoursStart && prefs.quietHoursEnd && prefs.quietHoursTimezone) {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: prefs.quietHoursTimezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const currentTime = formatter.format(now);
    if (currentTime >= prefs.quietHoursStart && currentTime <= prefs.quietHoursEnd) {
      return false;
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
export async function getAlertHistory(input: {
  tenantId: number;
  alertId: number;
}): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(alertHistory)
    .where(and(eq(alertHistory.tenantId, input.tenantId), eq(alertHistory.alertId, input.alertId)))
    .orderBy(desc(alertHistory.timestamp));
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

  const result = await db
    .select()
    .from(alerts)
    .where(and(eq(alerts.tenantId, input.tenantId), eq(alerts.userId, input.userId), eq(alerts.resolved, false)));

  return result.length;
}
