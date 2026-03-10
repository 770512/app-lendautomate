import { getDb } from "./db";
import { getWebSocketInstance } from "./notificationWebSocket";
import { lenderNotifications } from "../drizzle/schema";
import { eq, and } from "drizzle-orm";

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
      createdAt: Date.now(),
    });

    // Broadcast via WebSocket if available
    const io = getWebSocketInstance();
    if (io) {
      io.to(`user:${event.userId}`).emit("notification:new", {
        id: result.lastID,
        ...event,
        createdAt: Date.now(),
        isRead: false,
      });
      console.log(`[NotificationDelivery] Broadcast to user ${event.userId}`);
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
      where: (users, { eq }) => eq(users.tenantId, event.tenantId),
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
          createdAt: Date.now(),
        });
        broadcastCount++;
      } catch (error) {
        console.error(`[NotificationDelivery] Error saving notification for user ${userId}:`, error);
      }
    }

    // Broadcast via WebSocket if available
    const io = getWebSocketInstance();
    if (io) {
      userIds.forEach(userId => {
        io.to(`user:${userId}`).emit("notification:new", {
          ...event,
          createdAt: Date.now(),
          isRead: false,
        });
      });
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
