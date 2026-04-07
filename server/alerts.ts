import { db } from "./db";
import { alerts, alertPreferences, alertHistory, Alert, InsertAlert, AlertPreference, InsertAlertPreference } from "../../drizzle/schema";
import { eq, and, desc, lte, gte, inArray } from "drizzle-orm";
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
      .select({ count: alerts.id })
      .from(alerts)
      .where(and(...conditions)),
  ]);

  return {
    alerts: alertList,
    total: countResult.length,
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

  // Log the resolution action
  await db.insert(alertHistory).values({
    tenantId: input.tenantId,
    alertId: input.alertId,
    action: "resolved",
    performedBy: input.resolvedBy,
    notes: input.resolutionNotes,
  });

  return alert;
}

/**
 * Delete an alert
 */
export async function deleteAlert(input: {
  tenantId: number;
  alertId: number;
}): Promise<void> {
  const result = await db
    .delete(alerts)
    .where(and(eq(alerts.id, input.alertId), eq(alerts.tenantId, input.tenantId)));

  if (result.rowsAffected === 0) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Alert not found",
    });
  }
}

/**
 * Get or create alert preferences for a user
 */
export async function getOrCreateAlertPreferences(input: {
  tenantId: number;
  userId: number;
}): Promise<AlertPreference> {
  const existing = await db
    .select()
    .from(alertPreferences)
    .where(
      and(
        eq(alertPreferences.tenantId, input.tenantId),
        eq(alertPreferences.userId, input.userId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  // Create default preferences
  const [prefs] = await db
    .insert(alertPreferences)
    .values({
      tenantId: input.tenantId,
      userId: input.userId,
      enabledAlertTypes: JSON.stringify([
        "error_rate",
        "response_time",
        "sync_failed",
        "rate_limit",
        "api_degradation",
      ]),
      enabledSeverities: JSON.stringify(["high", "critical"]),
      inAppNotifications: true,
      emailNotifications: true,
      slackNotifications: false,
      digestFrequency: "daily",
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
  digestFrequency?: "off" | "daily" | "weekly";
  quietHoursStart?: string;
  quietHoursEnd?: string;
  quietHoursTimezone?: string;
  dndEnabled?: boolean;
  dndUntil?: Date;
}): Promise<AlertPreference> {
  const updates: any = {};

  if (input.enabledAlertTypes) {
    updates.enabledAlertTypes = JSON.stringify(input.enabledAlertTypes);
  }

  if (input.enabledSeverities) {
    updates.enabledSeverities = JSON.stringify(input.enabledSeverities);
  }

  if (input.inAppNotifications !== undefined) {
    updates.inAppNotifications = input.inAppNotifications;
  }

  if (input.emailNotifications !== undefined) {
    updates.emailNotifications = input.emailNotifications;
  }

  if (input.slackNotifications !== undefined) {
    updates.slackNotifications = input.slackNotifications;
  }

  if (input.slackWebhookUrl !== undefined) {
    updates.slackWebhookUrl = input.slackWebhookUrl;
  }

  if (input.digestFrequency !== undefined) {
    updates.digestFrequency = input.digestFrequency;
  }

  if (input.quietHoursStart !== undefined) {
    updates.quietHoursStart = input.quietHoursStart;
  }

  if (input.quietHoursEnd !== undefined) {
    updates.quietHoursEnd = input.quietHoursEnd;
  }

  if (input.quietHoursTimezone !== undefined) {
    updates.quietHoursTimezone = input.quietHoursTimezone;
  }

  if (input.dndEnabled !== undefined) {
    updates.dndEnabled = input.dndEnabled;
  }

  if (input.dndUntil !== undefined) {
    updates.dndUntil = input.dndUntil;
  }

  const [prefs] = await db
    .update(alertPreferences)
    .set(updates)
    .where(
      and(
        eq(alertPreferences.tenantId, input.tenantId),
        eq(alertPreferences.userId, input.userId)
      )
    )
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
  severity: "low" | "medium" | "high" | "critical";
}): Promise<boolean> {
  const prefs = await getOrCreateAlertPreferences({
    tenantId: input.tenantId,
    userId: input.userId,
  });

  // Check if DND is enabled
  if (prefs.dndEnabled && prefs.dndUntil && prefs.dndUntil > new Date()) {
    return false;
  }

  // Check if alert type is enabled
  const enabledTypes = JSON.parse(prefs.enabledAlertTypes);
  if (!enabledTypes.includes(input.alertType)) {
    return false;
  }

  // Check if severity is enabled
  const enabledSeverities = JSON.parse(prefs.enabledSeverities);
  if (!enabledSeverities.includes(input.severity)) {
    return false;
  }

  // Check quiet hours
  if (prefs.quietHoursStart && prefs.quietHoursEnd) {
    const now = new Date();
    const [startHour, startMin] = prefs.quietHoursStart.split(":").map(Number);
    const [endHour, endMin] = prefs.quietHoursEnd.split(":").map(Number);

    const startTime = new Date(now);
    startTime.setHours(startHour, startMin, 0, 0);

    const endTime = new Date(now);
    endTime.setHours(endHour, endMin, 0, 0);

    if (now >= startTime && now <= endTime) {
      return false;
    }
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
  return db
    .select()
    .from(alertHistory)
    .where(
      and(
        eq(alertHistory.tenantId, input.tenantId),
        eq(alertHistory.alertId, input.alertId)
      )
    )
    .orderBy(desc(alertHistory.timestamp));
}

/**
 * Get unresolved alerts count for a user
 */
export async function getUnresolvedAlertCount(input: {
  tenantId: number;
  userId: number;
}): Promise<number> {
  const result = await db
    .select({ count: alerts.id })
    .from(alerts)
    .where(
      and(
        eq(alerts.tenantId, input.tenantId),
        eq(alerts.userId, input.userId),
        eq(alerts.resolved, false)
      )
    );

  return result.length;
}
