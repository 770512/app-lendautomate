import { getDb } from "./db";
import { lenderNotifications, lenderNotificationDigestPrefs } from "../drizzle/schema";
import { eq, desc, and, isNull } from "drizzle-orm";

/**
 * Get recent notifications for a user
 */
export async function getLenderNotifications(
  userId: number,
  tenantId: number,
  limit: number = 20,
  offset: number = 0
) {
  const db = await getDb();
  if (!db) return { notifications: [], total: 0 };

  try {
    const notifications = await db
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId)
        )
      )
      .orderBy(desc(lenderNotifications.createdAt))
      .limit(limit)
      .offset(offset);

    // Get total count
    const countResult = await db
      .select({ count: lenderNotifications.id })
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId)
        )
      );

    const total = countResult.length;

    return {
      notifications: notifications.map(n => ({
        id: String(n.id),
        type: n.type,
        title: n.title,
        message: n.body,
        timestamp: n.createdAt,
        read: !!n.readAt,
        actionUrl: n.url || undefined,
      })),
      total,
    };
  } catch (error) {
    console.error("[Notifications] Error fetching notifications:", error);
    return { notifications: [], total: 0 };
  }
}

/**
 * Get unread notification count for a user
 */
export async function getUnreadNotificationCount(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return 0;

  try {
    const result = await db
      .select({ count: lenderNotifications.id })
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId),
          isNull(lenderNotifications.readAt)
        )
      );

    return result.length;
  } catch (error) {
    console.error("[Notifications] Error fetching unread count:", error);
    return 0;
  }
}

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;

  try {
    await db
      .update(lenderNotifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(lenderNotifications.id, notificationId),
          eq(lenderNotifications.userId, userId)
        )
      );

    return true;
  } catch (error) {
    console.error("[Notifications] Error marking as read:", error);
    return false;
  }
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsAsRead(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return 0;

  try {
    const result = await db
      .update(lenderNotifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId),
          isNull(lenderNotifications.readAt)
        )
      );

    return result.rowsAffected || 0;
  } catch (error) {
    console.error("[Notifications] Error marking all as read:", error);
    return 0;
  }
}

/**
 * Get notification digest preferences for a user
 */
export async function getNotificationDigestPrefs(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return null;

  try {
    const prefs = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    return prefs[0] || null;
  } catch (error) {
    console.error("[Notifications] Error fetching digest prefs:", error);
    return null;
  }
}

/**
 * Update notification digest preferences
 */
export async function updateNotificationDigestPrefs(
  userId: number,
  tenantId: number,
  digestFrequency: "daily" | "weekly" | "disabled"
) {
  const db = await getDb();
  if (!db) return false;

  try {
    // Try to update existing prefs
    const existing = await getNotificationDigestPrefs(userId, tenantId);

    if (existing) {
      await db
        .update(lenderNotificationDigestPrefs)
        .set({ digestFrequency, updatedAt: new Date() })
        .where(
          and(
            eq(lenderNotificationDigestPrefs.userId, userId),
            eq(lenderNotificationDigestPrefs.tenantId, tenantId)
          )
        );
    } else {
      // Create new prefs
      await db.insert(lenderNotificationDigestPrefs).values({
        userId,
        tenantId,
        digestFrequency,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    return true;
  } catch (error) {
    console.error("[Notifications] Error updating digest prefs:", error);
    return false;
  }
}
