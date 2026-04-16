import { getDb } from "./db";
import { lenderNotifications } from "../drizzle/schema";
import { eq, and, gt, lte , sql } from "drizzle-orm";

export type SnoozeOption = "1h" | "4h" | "1d" | "custom";

export interface SnoozePreset {
  id: SnoozeOption;
  label: string;
  durationMs: number;
  description: string;
}

export const SNOOZE_PRESETS: SnoozePreset[] = [
  {
    id: "1h",
    label: "1 Hour",
    durationMs: 60 * 60 * 1000,
    description: "Snooze for 1 hour",
  },
  {
    id: "4h",
    label: "4 Hours",
    durationMs: 4 * 60 * 60 * 1000,
    description: "Snooze for 4 hours",
  },
  {
    id: "1d",
    label: "1 Day",
    durationMs: 24 * 60 * 60 * 1000,
    description: "Snooze for 1 day",
  },
];

/**
 * Snooze a notification until a specific time
 */
export async function snoozeNotification(
  notificationId: number,
  snoozeUntil: Date
): Promise<boolean> {
  try {
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return false;
    }
    const result = await database
      .update(lenderNotifications)
      .set({
        snoozeUntil: snoozeUntil.getTime(),
        updatedAt: Date.now(),
      })
      .where(eq(lenderNotifications.id, notificationId));

    return !!result;
  } catch (error) {
    console.error("[NotificationSnooze] Error snoozing notification:", error);
    return false;
  }
}

/**
 * Snooze notification by preset duration
 */
export async function snoozeNotificationByPreset(
  notificationId: number,
  preset: SnoozeOption
): Promise<boolean> {
  const presetData = SNOOZE_PRESETS.find(p => p.id === preset);
  if (!presetData) {
    return false;
  }

  const snoozeUntil = new Date(Date.now() + presetData.durationMs);
  return snoozeNotification(notificationId, snoozeUntil);
}

/**
 * Snooze notification by custom duration (in milliseconds)
 */
export async function snoozeNotificationByDuration(
  notificationId: number,
  durationMs: number
): Promise<boolean> {
  if (durationMs <= 0) {
    return false;
  }

  const snoozeUntil = new Date(Date.now() + durationMs);
  return snoozeNotification(notificationId, snoozeUntil);
}

/**
 * Unsnooze a notification (remove snooze)
 */
export async function unsnoozeNotification(notificationId: number): Promise<boolean> {
  try {
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return false;
    }
    const result = await database
      .update(lenderNotifications)
      .set({
        snoozeUntil: null,
        updatedAt: Date.now(),
      })
      .where(eq(lenderNotifications.id, notificationId));

    return !!result;
  } catch (error) {
    console.error("[NotificationSnooze] Error unsnoozing notification:", error);
    return false;
  }
}

/**
 * Get snoozed notifications for a user
 */
export async function getSnoozedNotifications(
  userId: string,
  tenantId: string
): Promise<any[]> {
  try {
    const now = Date.now();
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return [];
    }
    const result = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId!),
          eq(lenderNotifications.tenantId, tenantId!),
          gt(lenderNotifications.snoozeUntil, now)
        )
      );

    return result || [];
  } catch (error) {
    console.error("[NotificationSnooze] Error fetching snoozed notifications:", error);
    return [];
  }
}

/**
 * Get snoozed count for a user
 */
export async function getSnoozedCount(userId: string, tenantId: string): Promise<number> {
  try {
    const now = Date.now();
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return 0;
    }
    const result = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId!),
          eq(lenderNotifications.tenantId, tenantId!),
          gt(lenderNotifications.snoozeUntil, now)
        )
      );

    return result?.length || 0;
  } catch (error) {
    console.error("[NotificationSnooze] Error fetching snoozed count:", error);
    return 0;
  }
}

/**
 * Unsnooze expired notifications (snooze time has passed)
 */
export async function unsnoozeExpiredNotifications(): Promise<number> {
  try {
    const now = Date.now();
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return 0;
    }
    const result = await database
      .update(lenderNotifications)
      .set({
        snoozeUntil: null,
        updatedAt: now,
      })
      .where(
        and(
          lte(lenderNotifications.snoozeUntil, now),
          gt(lenderNotifications.snoozeUntil, 0)
        )
      );

    console.log(`[NotificationSnooze] Unsnoozed ${result} expired notifications`);
    return result || 0;
  } catch (error) {
    console.error("[NotificationSnooze] Error unsnoozing expired notifications:", error);
    return 0;
  }
}

/**
 * Get active (non-snoozed) notifications for a user
 */
export async function getActiveNotifications(
  userId: string,
  tenantId: string,
  limit: number = 50,
  offset: number = 0
): Promise<any[]> {
  try {
    const now = Date.now();
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return [];
    }
    const result = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId!),
          eq(lenderNotifications.tenantId, tenantId!),
          // Either no snooze set or snooze has expired
          (sql`${lenderNotifications.snoozeUntil} IS NULL` ||
            lte(lenderNotifications.snoozeUntil, now))
        )
      )
      .limit(limit)
      .offset(offset);

    return result || [];
  } catch (error) {
    console.error("[NotificationSnooze] Error fetching active notifications:", error);
    return [];
  }
}

/**
 * Get snooze info for a notification
 */
export async function getSnoozeInfo(notificationId: number): Promise<{
  isSnoozed: boolean;
  snoozeUntil?: Date;
  remainingMs?: number;
} | null> {
  try {
    const database = await getDb();
    if (!database) {
      console.error("[NotificationSnooze] Database connection failed");
      return null;
    }
    const result = await database
      .select()
      .from(lenderNotifications)
      .where(eq(lenderNotifications.id, notificationId));

    if (!result || result.length === 0) {
      return null;
    }

    const notification = result[0];
    const now = Date.now();

    if (!notification.snoozeUntil || notification.snoozeUntil <= now) {
      return {
        isSnoozed: false,
      };
    }

    return {
      isSnoozed: true,
      snoozeUntil: new Date(notification.snoozeUntil),
      remainingMs: notification.snoozeUntil - now,
    };
  } catch (error) {
    console.error("[NotificationSnooze] Error fetching snooze info:", error);
    return null;
  }
}

/**
 * Format remaining snooze time
 */
export function formatRemainingSnoozeTime(remainingMs: number): string {
  const seconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}d ${hours % 24}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${seconds}s`;
}

/**
 * Get snooze preset by duration
 */
export function getSnoozePresetByDuration(durationMs: number): SnoozeOption | null {
  const preset = SNOOZE_PRESETS.find(p => p.durationMs === durationMs);
  return preset?.id || null;
}

/**
 * Calculate snooze duration from preset
 */
export function getSnoozePresetDuration(preset: SnoozeOption): number {
  const presetData = SNOOZE_PRESETS.find(p => p.id === preset);
  return presetData?.durationMs || 0;
}
