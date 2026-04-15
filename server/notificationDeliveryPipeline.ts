import { getDb } from "./db";
import { getWebSocketInstance } from "./notificationWebSocket";
import { lenderNotifications, lenderNotificationDigestPrefs } from "../drizzle/schema";
import { eq, and } from "drizzle-orm";

/**
 * Compute the snoozeUntil timestamp if the user is currently in their quiet hours.
 * Returns null if quiet hours are disabled or the current time is outside the window.
 * The returned timestamp is the Unix-ms of the quietHoursEnd boundary today (or tomorrow
 * if the end hour is earlier in the day than the start hour, i.e. overnight window).
 */
async function computeQuietHoursSnooze(
  userId: string,
  tenantId: string
): Promise<number | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const numericUserId = parseInt(userId, 10);
    const numericTenantId = parseInt(tenantId, 10);
    if (isNaN(numericUserId) || isNaN(numericTenantId)) return null;

    const prefs = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, numericUserId),
          eq(lenderNotificationDigestPrefs.tenantId, numericTenantId)
        )
      )
      .limit(1);
    const pref = prefs[0];
    if (!pref || !pref.quietHoursEnabled) return null;

    const now = new Date();
    const currentHour = now.getHours();
    const start = pref.quietHoursStart; // e.g. 22
    const end = pref.quietHoursEnd;     // e.g. 8

    // Determine whether we are currently inside the quiet window.
    // Handles both same-day (e.g. 9-17) and overnight (e.g. 22-8) windows.
    const inWindow = start <= end
      ? currentHour >= start && currentHour < end   // same-day window
      : currentHour >= start || currentHour < end;  // overnight window

    if (!inWindow) return null;

    // Build the snoozeUntil timestamp: today at quietHoursEnd, or tomorrow if the
    // end hour has already passed midnight (overnight window, past midnight).
    const snooze = new Date(now);
    snooze.setMinutes(0, 0, 0);
    snooze.setHours(end);
    // If end <= currentHour it means the end boundary is tomorrow.
    if (end <= currentHour && start > end) {
      snooze.setDate(snooze.getDate() + 1);
    }
    return snooze.getTime();
  } catch {
    return null;
  }
}

/**
 * Notification Delivery Pipeline
 * Connects notification creation events to WebSocket broadcasts and digest crons
 */

export interface NotificationEvent {
  userId: string;
  tenantId: string;
  title: string;
  message: string;
  type: "compliance" | "payment" | "system" | "message";
  priority?: "high" | "normal" | "low";
  relatedId?: string;
  relatedType?: string;
}

/**
 * Broadcast notification to user via WebSocket
 * Falls back to database if WebSocket is not available
 */
export async function broadcastNotificationToUser(event: NotificationEvent) {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[NotificationDelivery] Database not available");
      return false;
    }

    // Check quiet hours — if the lender is in their quiet window, set snoozeUntil
    // so the notification is suppressed in the bell drawer until quietHoursEnd.
    const quietSnooze = await computeQuietHoursSnooze(event.userId, event.tenantId);

    // Save notification to database
    const result = await db.insert(lenderNotifications).values({
      userId: event.userId,
      tenantId: event.tenantId,
      title: event.title,
      message: event.message,
      type: event.type,
      priority: event.priority || "normal",
      relatedId: event.relatedId,
      relatedType: event.relatedType,
      isRead: false,
      isArchived: false,
      // Suppress delivery until quietHoursEnd if currently in quiet window
      snoozeUntil: quietSnooze ?? undefined,
      createdAt: Date.now(),
    });

    // Only broadcast via WebSocket if NOT in quiet hours
    // (snooze will surface the notification at quietHoursEnd via the cron job)
    const io = getWebSocketInstance();
    if (io && !quietSnooze) {
      io.to(`user:${event.userId}`).emit("notification:new", {
        id: result.lastID,
        ...event,
        createdAt: Date.now(),
        isRead: false,
      });
      console.log(`[NotificationDelivery] Broadcast to user ${event.userId}`);
    } else if (quietSnooze) {
      console.log(`[NotificationDelivery] Notification queued for user ${event.userId} until quiet hours end at ${new Date(quietSnooze).toISOString()}`);
    }

    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting notification:", error);
    return false;
  }
}

/**
 * Broadcast notification to entire tenant via WebSocket
 */
export async function broadcastNotificationToTenant(event: Omit<NotificationEvent, "userId">) {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[NotificationDelivery] Database not available");
      return false;
    }

    // Get all users in tenant
    const users = await db.query.users.findMany({
      where: (users: any, { eq }) => eq(users.tenantId, event.tenantId),
      columns: { id: true },
    });

    let broadcastCount = 0;

    // Save notification for each user
    for (const user of users) {
      try {
        await db.insert(lenderNotifications).values({
          userId: user.id,
          tenantId: event.tenantId,
          title: event.title,
          message: event.message,
          type: event.type,
          priority: event.priority || "normal",
          relatedId: event.relatedId,
          relatedType: event.relatedType,
          isRead: false,
          isArchived: false,
          createdAt: Date.now(),
        });
        broadcastCount++;
      } catch (error) {
        console.error(`[NotificationDelivery] Error saving notification for user ${user.id}:`, error);
      }
    }

    // Broadcast via WebSocket if available
    const io = getWebSocketInstance();
    if (io) {
      io.to(`tenant:${event.tenantId}`).emit("notification:new", {
        ...event,
        createdAt: Date.now(),
        isRead: false,
      });
      console.log(`[NotificationDelivery] Broadcast to tenant ${event.tenantId} (${broadcastCount} users)`);
    }

    return broadcastCount > 0;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting to tenant:", error);
    return false;
  }
}

/**
 * Broadcast notification to multiple users via WebSocket
 */
export async function broadcastNotificationToUsers(
  userIds: string[],
  tenantId: string,
  event: Omit<NotificationEvent, "userId" | "tenantId">
) {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[NotificationDelivery] Database not available");
      return false;
    }

    let broadcastCount = 0;

    // Save notification for each user
    for (const userId of userIds) {
      try {
        const quietSnooze = await computeQuietHoursSnooze(userId, tenantId);
        await db.insert(lenderNotifications).values({
          userId,
          tenantId,
          title: event.title,
          message: event.message,
          type: event.type,
          priority: event.priority || "normal",
          relatedId: event.relatedId,
          relatedType: event.relatedType,
          isRead: false,
          isArchived: false,
          snoozeUntil: quietSnooze ?? undefined,
          createdAt: Date.now(),
        });
        broadcastCount++;
      } catch (error) {
        console.error(`[NotificationDelivery] Error saving notification for user ${userId}:`, error);
      }
    }

    // Broadcast via WebSocket if available (skip users in quiet hours)
    const io = getWebSocketInstance();
    if (io) {
      for (const userId of userIds) {
        const quietSnooze = await computeQuietHoursSnooze(userId, tenantId);
        if (!quietSnooze) {
          io.to(`user:${userId}`).emit("notification:new", {
            ...event,
            createdAt: Date.now(),
            isRead: false,
          });
        }
      }
      console.log(`[NotificationDelivery] Broadcast to ${broadcastCount} users`);
    }

    return broadcastCount > 0;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting to users:", error);
    return false;
  }
}

/**
 * Mark notification as read via WebSocket
 */
export async function markNotificationAsReadBroadcast(
  notificationId: number,
  userId: string,
  tenantId: string
) {
  try {
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${userId}`).emit("notification:read", {
        id: notificationId,
      });
      console.log(`[NotificationDelivery] Broadcast read status for notification ${notificationId}`);
    }
    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting read status:", error);
    return false;
  }
}

/**
 * Archive notification via WebSocket
 */
export async function archiveNotificationBroadcast(
  notificationId: number,
  userId: string,
  tenantId: string
) {
  try {
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${userId}`).emit("notification:archived", {
        id: notificationId,
      });
      console.log(`[NotificationDelivery] Broadcast archive status for notification ${notificationId}`);
    }
    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting archive status:", error);
    return false;
  }
}

/**
 * Trigger digest email via WebSocket notification
 */
export async function triggerDigestEmailBroadcast(
  userId: string,
  tenantId: string,
  digestType: "daily" | "weekly"
) {
  try {
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${userId}`).emit("digest:send", {
        type: digestType,
        timestamp: Date.now(),
      });
      console.log(`[NotificationDelivery] Broadcast digest trigger for user ${userId}`);
    }
    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting digest trigger:", error);
    return false;
  }
}

/**
 * Broadcast snooze expiry via WebSocket
 */
export async function broadcastSnoozeExpiryBroadcast(
  notificationId: number,
  userId: string,
  tenantId: string
) {
  try {
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${userId}`).emit("notification:snooze-expired", {
        id: notificationId,
      });
      console.log(`[NotificationDelivery] Broadcast snooze expiry for notification ${notificationId}`);
    }
    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting snooze expiry:", error);
    return false;
  }
}

/**
 * Broadcast notification sound preference change
 */
export async function broadcastSoundPreferenceChange(
  userId: string,
  tenantId: string,
  soundEnabled: boolean,
  soundType: string
) {
  try {
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${userId}`).emit("notification:sound-preference-changed", {
        soundEnabled,
        soundType,
      });
      console.log(`[NotificationDelivery] Broadcast sound preference change for user ${userId}`);
    }
    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting sound preference:", error);
    return false;
  }
}

/**
 * Broadcast notification preferences change
 */
export async function broadcastPreferencesChange(
  userId: string,
  tenantId: string,
  preferences: Record<string, any>
) {
  try {
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${userId}`).emit("notification:preferences-changed", preferences);
      console.log(`[NotificationDelivery] Broadcast preferences change for user ${userId}`);
    }
    return true;
  } catch (error) {
    console.error("[NotificationDelivery] Error broadcasting preferences:", error);
    return false;
  }
}

/**
 * Health check for notification delivery pipeline
 */
export async function checkDeliveryPipelineHealth(): Promise<{
  websocket: boolean;
  database: boolean;
  healthy: boolean;
}> {
  try {
    const db = await getDb();
    const io = getWebSocketInstance();

    return {
      websocket: !!io,
      database: !!db,
      healthy: !!(io && db),
    };
  } catch (error) {
    console.error("[NotificationDelivery] Health check failed:", error);
    return {
      websocket: false,
      database: false,
      healthy: false,
    };
  }
}
