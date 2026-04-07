import { getDb } from "./db";
import { alerts } from "../drizzle/schema";
import { eq, and, gte, desc } from "drizzle-orm";

/**
 * Check if a duplicate alert exists within the deduplication window (5 minutes)
 * Returns true if a duplicate was found and the new alert should be skipped
 */
export async function isDuplicateAlert(input: {
  tenantId: number;
  userId: number;
  type: string;
  severity: string;
  deduplicationWindowMinutes?: number;
}): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;

  const windowMinutes = input.deduplicationWindowMinutes || 5;
  const cutoffTime = new Date(Date.now() - windowMinutes * 60 * 1000);

  const recentAlerts = await db
    .select()
    .from(alerts)
    .where(
      and(
        eq(alerts.tenantId, input.tenantId),
        eq(alerts.userId, input.userId),
        eq(alerts.type, input.type),
        eq(alerts.severity, input.severity),
        eq(alerts.resolved, false),
        gte(alerts.timestamp, cutoffTime)
      )
    )
    .orderBy(desc(alerts.timestamp))
    .limit(1);

  return recentAlerts.length > 0;
}

/**
 * Get the most recent unresolved alert of a specific type and severity
 */
export async function getRecentAlert(input: {
  tenantId: number;
  userId: number;
  type: string;
  severity: string;
}): Promise<any | null> {
  const db = await getDb();
  if (!db) return null;

  const result = await db
    .select()
    .from(alerts)
    .where(
      and(
        eq(alerts.tenantId, input.tenantId),
        eq(alerts.userId, input.userId),
        eq(alerts.type, input.type),
        eq(alerts.severity, input.severity),
        eq(alerts.resolved, false)
      )
    )
    .orderBy(desc(alerts.timestamp))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

/**
 * Get deduplication statistics for monitoring
 */
export async function getDeduplicationStats(input: {
  tenantId: number;
  timeWindowMinutes?: number;
}): Promise<{
  totalAlerts: number;
  duplicatesPrevented: number;
  deduplicationRate: number;
}> {
  const db = await getDb();
  if (!db) return { totalAlerts: 0, duplicatesPrevented: 0, deduplicationRate: 0 };

  const windowMinutes = input.timeWindowMinutes || 60;
  const cutoffTime = new Date(Date.now() - windowMinutes * 60 * 1000);

  // Get all alerts in the window
  const allAlerts = await db
    .select()
    .from(alerts)
    .where(
      and(
        eq(alerts.tenantId, input.tenantId),
        gte(alerts.timestamp, cutoffTime)
      )
    );

  // Count unique alert signatures (type + severity combinations)
  const alertSignatures = new Map<string, number>();
  let duplicateCount = 0;

  for (const alert of allAlerts) {
    const signature = `${alert.type}:${alert.severity}`;
    const count = alertSignatures.get(signature) || 0;
    
    if (count > 0) {
      duplicateCount++;
    }
    
    alertSignatures.set(signature, count + 1);
  }

  const totalAlerts = allAlerts.length;
  const deduplicationRate = totalAlerts > 0 ? (duplicateCount / totalAlerts) * 100 : 0;

  return {
    totalAlerts,
    duplicatesPrevented: duplicateCount,
    deduplicationRate: Math.round(deduplicationRate * 100) / 100,
  };
}
