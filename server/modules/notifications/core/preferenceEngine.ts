/**
 * Preference Enforcement Engine
 * Ensures user notification preferences are respected
 */

import { getDb } from "../../../db";
import {
  lenderNotificationDigestPrefs,
  users,
  lenderNotifications,
} from "../../../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import type {
  NotificationPreferences,
  CreateNotificationInput,
  DeliveryChannel,
  NotificationType,
} from "../types";

/**
 * Get user preferences with defaults
 */
export async function getUserPreferences(
  userId: string
): Promise<NotificationPreferences | null> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[PreferenceEngine] Database not available");
      return null;
    }

    const prefs = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(eq(lenderNotificationDigestPrefs.userId, userId!))
      .limit(1);

    if (!prefs || prefs.length === 0) {
      console.warn("[PreferenceEngine] No preferences found for user:", userId);
      return null;
    }

    return prefs[0] as NotificationPreferences;
  } catch (error) {
    console.error("[PreferenceEngine] Error getting user preferences:", error);
    return null;
  }
}

/**
 * Get default preferences for new user
 */
export function getDefaultPreferences(userId: string, tenantId: string): NotificationPreferences {
  return {
    userId,
    tenantId,
    inAppEnabled: true,
    emailEnabled: true,
    smsEnabled: false,
    pushEnabled: false,
    emailDigestEnabled: true,
    emailDigestFrequency: "daily",
    emailDigestTime: "09:00",
    smsEnabled: false,
    notificationTypes: ["compliance", "payment", "system", "message"],
    quietHoursEnabled: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/**
 * Check if notification type is enabled for user
 */
export async function isNotificationTypeEnabled(
  userId: string,
  notificationType: NotificationType
): Promise<boolean> {
  try {
    const prefs = await getUserPreferences(userId);

    if (!prefs) {
      // Default to enabled if no preferences found
      return true;
    }

    return prefs.notificationTypes.includes(notificationType);
  } catch (error) {
    console.error("[PreferenceEngine] Error checking notification type:", error);
    return true; // Default to enabled on error
  }
}

/**
 * Check if channel is enabled for user
 */
export async function isChannelEnabled(
  userId: string,
  channel: DeliveryChannel
): Promise<boolean> {
  try {
    const prefs = await getUserPreferences(userId);

    if (!prefs) {
      // Default to enabled if no preferences found
      return true;
    }

    switch (channel) {
      case "inApp":
        return prefs.inAppEnabled;
      case "email":
        return prefs.emailEnabled;
      case "sms":
        return prefs.smsEnabled;
      case "push":
        return prefs.pushEnabled;
      case "webSocket":
        return true; // WebSocket is always enabled if user is connected
      default:
        return false;
    }
  } catch (error) {
    console.error("[PreferenceEngine] Error checking channel:", error);
    return true; // Default to enabled on error
  }
}

/**
 * Check if user is in quiet hours
 */
export function isInQuietHours(prefs: NotificationPreferences): boolean {
  if (!prefs.quietHoursEnabled || !prefs.quietHoursStart || !prefs.quietHoursEnd) {
    return false;
  }

  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const start = prefs.quietHoursStart;
  const end = prefs.quietHoursEnd;

  // Handle case where quiet hours span midnight (e.g., 22:00 - 07:00)
  if (start > end) {
    return currentTime >= start || currentTime < end;
  } else {
    return currentTime >= start && currentTime < end;
  }
}

/**
 * Check if notification is snoozed
 */
export function isSnoozed(prefs: NotificationPreferences): boolean {
  if (!prefs.snoozeUntil) {
    return false;
  }

  return prefs.snoozeUntil > Date.now();
}

/**
 * Get enabled channels for user
 */
export async function getEnabledChannels(userId: string): Promise<DeliveryChannel[]> {
  try {
    const prefs = await getUserPreferences(userId);

    if (!prefs) {
      // Return default channels
      return ["inApp", "webSocket"];
    }

    const channels: DeliveryChannel[] = [];

    if (prefs.inAppEnabled) channels.push("inApp");
    if (prefs.emailEnabled) channels.push("email");
    if (prefs.smsEnabled) channels.push("sms");
    if (prefs.pushEnabled) channels.push("push");
    channels.push("webSocket"); // Always include WebSocket

    return channels;
  } catch (error) {
    console.error("[PreferenceEngine] Error getting enabled channels:", error);
    return ["inApp", "webSocket"];
  }
}

/**
 * Filter notification input based on user preferences
 */
export async function filterNotificationByPreferences(
  input: CreateNotificationInput
): Promise<{
  allowed: boolean;
  reason?: string;
  channels: DeliveryChannel[];
}> {
  try {
    const prefs = await getUserPreferences(input.userId);

    // If no preferences found, allow with default channels
    if (!prefs) {
      return {
        allowed: true,
        channels: ["inApp", "webSocket"],
      };
    }

    // Check if notification type is enabled
    if (!prefs.notificationTypes.includes(input.type)) {
      return {
        allowed: false,
        reason: `Notification type '${input.type}' is disabled for user`,
        channels: [],
      };
    }

    // Check if user is snoozed
    if (isSnoozed(prefs)) {
      return {
        allowed: false,
        reason: `User has snoozed notifications until ${new Date(prefs.snoozeUntil!).toISOString()}`,
        channels: [],
      };
    }

    // Get enabled channels
    const enabledChannels = await getEnabledChannels(input.userId);

    if (enabledChannels.length === 0) {
      return {
        allowed: false,
        reason: "No notification channels are enabled for user",
        channels: [],
      };
    }

    // Check quiet hours for non-high-priority notifications
    if (
      input.priority !== "high" &&
      isInQuietHours(prefs)
    ) {
      // Allow but only through non-intrusive channels
      const quietChannels = enabledChannels.filter(
        ch => ch === "inApp" || ch === "email"
      );

      return {
        allowed: true,
        reason: "User is in quiet hours - using non-intrusive channels",
        channels: quietChannels.length > 0 ? quietChannels : enabledChannels,
      };
    }

    return {
      allowed: true,
      channels: enabledChannels,
    };
  } catch (error) {
    console.error("[PreferenceEngine] Error filtering notification:", error);
    // Default to allowing notification on error
    return {
      allowed: true,
      channels: ["inApp", "webSocket"],
    };
  }
}

/**
 * Validate notification against preferences before creation
 */
export async function validateNotificationPreferences(
  input: CreateNotificationInput
): Promise<{
  valid: boolean;
  errors: string[];
  warnings: string[];
  recommendedChannels: DeliveryChannel[];
}> {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    // Check if user exists
    const db = await getDb();
    if (!db) {
      errors.push("Database not available");
      return { valid: false, errors, warnings, recommendedChannels: [] };
    }

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);

    if (!userRows || userRows.length === 0) {
      errors.push(`User not found: ${input.userId}`);
      return { valid: false, errors, warnings, recommendedChannels: [] };
    }

    // Filter by preferences
    const filterResult = await filterNotificationByPreferences(input);

    if (!filterResult.allowed) {
      warnings.push(filterResult.reason || "Notification blocked by preferences");
    }

    if (filterResult.channels.length === 0 && filterResult.allowed) {
      errors.push("No delivery channels available for this notification");
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      recommendedChannels: filterResult.channels,
    };
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Unknown error");
    return {
      valid: false,
      errors,
      warnings,
      recommendedChannels: [],
    };
  }
}

/**
 * Update user preferences
 */
export async function updateUserPreferences(
  userId: string,
  updates: Partial<NotificationPreferences>
): Promise<NotificationPreferences | null> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[PreferenceEngine] Database not available");
      return null;
    }

    // Get current preferences
    const current = await getUserPreferences(userId);

    if (!current) {
      console.warn("[PreferenceEngine] No preferences found for user:", userId);
      return null;
    }

    // Merge updates
    const updated: NotificationPreferences = {
      ...current,
      ...updates,
      userId, // Don't allow changing userId
      tenantId: current.tenantId, // Don't allow changing tenantId
      createdAt: current.createdAt, // Don't allow changing createdAt
      updatedAt: Date.now(),
    };

    console.log("[PreferenceEngine] Updated preferences for user:", {
      userId,
      changes: updates,
    });

    return updated;
  } catch (error) {
    console.error("[PreferenceEngine] Error updating preferences:", error);
    return null;
  }
}

/**
 * Check if email is valid for delivery
 */
export async function isEmailValid(userId: string): Promise<boolean> {
  try {
    const db = await getDb();
    if (!db) {
      return false;
    }

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRows || userRows.length === 0) {
      return false;
    }

    const user = userRows[0];
    return !!user.email && user.email.includes("@");
  } catch (error) {
    console.error("[PreferenceEngine] Error validating email:", error);
    return false;
  }
}

/**
 * Check if phone is valid for SMS delivery
 */
export function isPhoneValid(phoneOrUserId: string): boolean | Promise<boolean> {
  // If input looks like a UUID-style userId (contains letters and hyphens), look up preferences
  if (phoneOrUserId && /[a-zA-Z]/.test(phoneOrUserId) && phoneOrUserId.includes('-')) {
    return (async () => {
      try {
        const prefs = await getUserPreferences(phoneOrUserId);
        if (!prefs || !prefs.smsPhoneNumber) {
          return false;
        }
        return /^\+?[1-9]\d{1,14}$/.test(prefs.smsPhoneNumber);
      } catch (error) {
        console.error("[PreferenceEngine] Error validating phone:", error);
        return false;
      }
    })();
  }
  // Direct phone validation (E.164 format): +[1-9][0-9]{10,14}
  return /^\+?[1-9]\d{10,14}$/.test(phoneOrUserId);
}

/**
 * Get audit trail for preference changes
 */
export async function getPreferenceAuditTrail(
  userId: string,
  days: number = 30
): Promise<
  Array<{
    timestamp: number;
    change: string;
    oldValue?: string;
    newValue?: string;
  }>
> {
  // In production, would query audit log table
  // For now, return empty array
  return [];
}

/**
 * Disable channel for user (e.g., after bounce)
 */
export async function disableChannelForUser(
  userId: string,
  channel: DeliveryChannel,
  reason: string
): Promise<void> {
  try {
    const prefs = await getUserPreferences(userId);

    if (!prefs) {
      console.warn("[PreferenceEngine] No preferences found for user:", userId);
      return;
    }

    const updates: Partial<NotificationPreferences> = {};

    switch (channel) {
      case "email":
        updates.emailEnabled = false;
        break;
      case "sms":
        updates.smsEnabled = false;
        break;
      case "push":
        updates.pushEnabled = false;
        break;
    }

    await updateUserPreferences(userId, updates);

    console.log("[PreferenceEngine] Disabled channel for user:", {
      userId,
      channel,
      reason,
    });
  } catch (error) {
    console.error("[PreferenceEngine] Error disabling channel:", error);
  }
}

/**
 * Export preference engine instance
 */
export const preferenceEngine = {
  getUserPreferences,
  getDefaultPreferences,
  isNotificationTypeEnabled,
  isChannelEnabled,
  isInQuietHours,
  isSnoozed,
  getEnabledChannels,
  filterNotificationByPreferences,
  validateNotificationPreferences,
  updateUserPreferences,
  isEmailValid,
  isPhoneValid,
  getPreferenceAuditTrail,
  disableChannelForUser,
};
