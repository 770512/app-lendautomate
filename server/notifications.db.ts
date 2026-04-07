import { getDb } from "./db";
import { lenderNotifications, lenderNotificationDigestPrefs } from "../../drizzle/schema";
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
 * Update notification digest preferences (digestFrequency + optional quiet hours + optional linkExpiryDays)
 */
export async function updateNotificationDigestPrefs(
  userId: number,
  tenantId: number,
  digestFrequency: "daily" | "weekly" | "disabled",
  quietHours?: { enabled: boolean; start: number; end: number },
  linkExpiryDays?: number | null,
  hmdaEmailFrequency?: "daily" | "weekly" | "off"
) {
  const db = await getDb();
  if (!db) return false;

  try {
    const setFields: Partial<typeof lenderNotificationDigestPrefs.$inferInsert> = {
      digestFrequency,
      updatedAt: new Date(),
    };
    if (quietHours !== undefined) {
      setFields.quietHoursEnabled = quietHours.enabled ? 1 : 0;
      setFields.quietHoursStart = quietHours.start;
      setFields.quietHoursEnd = quietHours.end;
    }
    if (linkExpiryDays !== undefined) {
      setFields.linkExpiryDays = linkExpiryDays;
    }
    if (hmdaEmailFrequency !== undefined) {
      setFields.hmdaEmailFrequency = hmdaEmailFrequency;
    }

    // Try to update existing prefs
    const existing = await getNotificationDigestPrefs(userId, tenantId);

    if (existing) {
      await db
        .update(lenderNotificationDigestPrefs)
        .set(setFields)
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
        quietHoursEnabled: quietHours?.enabled ? 1 : 0,
        quietHoursStart: quietHours?.start ?? 22,
        quietHoursEnd: quietHours?.end ?? 8,
        linkExpiryDays: linkExpiryDays ?? null,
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

/**
 * Archive a notification
 */
export async function archiveNotification(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;
  try {
    await db
      .update(lenderNotifications)
      .set({ isArchived: true })
      .where(
        and(
          eq(lenderNotifications.id, notificationId),
          eq(lenderNotifications.userId, userId)
        )
      );
    return true;
  } catch (error) {
    console.error("[Notifications] Error archiving notification:", error);
    return false;
  }
}

/**
 * Snooze a notification until a given timestamp
 */
export async function snoozeNotification(notificationId: number, userId: number, snoozeUntil: number) {
  const db = await getDb();
  if (!db) return false;
  try {
    await db
      .update(lenderNotifications)
      .set({ snoozeUntil })
      .where(
        and(
          eq(lenderNotifications.id, notificationId),
          eq(lenderNotifications.userId, userId)
        )
      );
    return true;
  } catch (error) {
    console.error("[Notifications] Error snoozing notification:", error);
    return false;
  }
}

/**
 * Get notifications with full fields (isRead, isArchived, priority, snoozeUntil)
 */
export async function getLenderNotificationsFull(
  userId: number,
  tenantId: number,
  limit: number = 30,
  includeArchived: boolean = false
) {
  const db = await getDb();
  if (!db) return { notifications: [], total: 0 };
  try {
    const now = Date.now();
    const conditions = [
      eq(lenderNotifications.userId, userId),
      eq(lenderNotifications.tenantId, tenantId),
    ];
    if (!includeArchived) {
      conditions.push(eq(lenderNotifications.isArchived, false));
    }
    const rows = await db
      .select()
      .from(lenderNotifications)
      .where(and(...conditions))
      .orderBy(desc(lenderNotifications.createdAt))
      .limit(limit);
    const total = rows.length;
    return {
      notifications: rows
        .filter(n => !n.snoozeUntil || n.snoozeUntil < now)
        .map(n => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          url: n.url || null,
          isRead: n.isRead,
          isArchived: n.isArchived,
          priority: n.priority || "normal",
          snoozeUntil: n.snoozeUntil || null,
          createdAt: n.createdAt ? n.createdAt.getTime() : Date.now(),
        })),
      total,
    };
  } catch (error) {
    console.error("[Notifications] Error fetching full notifications:", error);
    return { notifications: [], total: 0 };
  }
}

/**
 * Mark notification as read by isRead flag (not readAt)
 */
export async function markNotificationRead(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;
  try {
    await db
      .update(lenderNotifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(lenderNotifications.id, notificationId),
          eq(lenderNotifications.userId, userId)
        )
      );
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Mark all notifications as read (isRead flag)
 */
export async function markAllNotificationsRead(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return 0;
  try {
    const result = await db
      .update(lenderNotifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId),
          eq(lenderNotifications.isRead, false)
        )
      );
    return result.rowsAffected || 0;
  } catch (error) {
    return 0;
  }
}

/**
 * Get unread count using isRead field
 */
export async function getUnreadCountByIsRead(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return 0;
  try {
    const result = await db
      .select({ id: lenderNotifications.id })
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId),
          eq(lenderNotifications.isRead, false),
          eq(lenderNotifications.isArchived, false)
        )
      );
    return result.length;
  } catch (error) {
    return 0;
  }
}
