/**
 * Notification Creator Service
 * Creates notifications with preference enforcement
 */

import { getDb } from "../../../db";
import { lenderNotifications } from "../../../../drizzle/schema";
import { preferenceEngine } from "./preferenceEngine";
import { retryEngine } from "./retryEngine";
import type { CreateNotificationInput, Notification } from "../types";

/**
 * Create notification with preference enforcement
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<{
  notification: Notification | null;
  created: boolean;
  reason?: string;
  channels: string[];
}> {
  try {
    console.log("[NotificationCreator] Creating notification:", {
      userId: input.userId,
      type: input.type,
      priority: input.priority,
    });

    // Validate preferences
    const validation = await preferenceEngine.validateNotificationPreferences(input);

    if (!validation.valid) {
      console.warn("[NotificationCreator] Notification blocked by validation:", {
        userId: input.userId,
        errors: validation.errors,
      });

      return {
        notification: null,
        created: false,
        reason: validation.errors[0] || "Validation failed",
        channels: [],
      };
    }

    // Filter by preferences
    const filterResult = await preferenceEngine.filterNotificationByPreferences(input);

    if (!filterResult.allowed) {
      console.log("[NotificationCreator] Notification blocked by preferences:", {
        userId: input.userId,
        reason: filterResult.reason,
      });

      return {
        notification: null,
        created: false,
        reason: filterResult.reason,
        channels: [],
      };
    }

    if (filterResult.channels.length === 0) {
      console.warn("[NotificationCreator] No delivery channels available:", {
        userId: input.userId,
      });

      return {
        notification: null,
        created: false,
        reason: "No delivery channels available",
        channels: [],
      };
    }

    // Create notification in database
    const db = await getDb();
    if (!db) {
      return {
        notification: null,
        created: false,
        reason: "Database not available",
        channels: [],
      };
    }

    const now = Date.now();
    const notificationId = `notif-${input.userId}-${now}`;

    const notification: Notification = {
      id: notificationId,
      userId: input.userId,
      tenantId: input.tenantId,
      type: input.type,
      priority: input.priority || "normal",
      title: input.title,
      message: input.message,
      metadata: input.metadata,
      status: "pending",
      channels: filterResult.channels,
      read: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    // Insert into database
    await db.insert(lenderNotifications).values({
      id: notificationId,
      userId: input.userId,
      tenantId: input.tenantId,
      type: input.type,
      priority: input.priority || "normal",
      title: input.title,
      message: input.message,
      metadata: JSON.stringify(input.metadata || {}),
      status: "pending",
      read: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    });

    console.log("[NotificationCreator] Notification created:", {
      notificationId,
      userId: input.userId,
      channels: filterResult.channels,
    });

    return {
      notification,
      created: true,
      channels: filterResult.channels,
    };
  } catch (error) {
    console.error("[NotificationCreator] Error creating notification:", error);

    return {
      notification: null,
      created: false,
      reason: error instanceof Error ? error.message : "Unknown error",
      channels: [],
    };
  }
}

/**
 * Create bulk notifications with preference enforcement
 */
export async function createBulkNotifications(
  inputs: CreateNotificationInput[]
): Promise<{
  created: number;
  failed: number;
  results: Array<{
    input: CreateNotificationInput;
    notification: Notification | null;
    created: boolean;
    reason?: string;
  }>;
}> {
  const results = [];
  let created = 0;
  let failed = 0;

  for (const input of inputs) {
    const result = await createNotification(input);

    results.push({
      input,
      notification: result.notification,
      created: result.created,
      reason: result.reason,
    });

    if (result.created) {
      created++;
    } else {
      failed++;
    }
  }

  console.log("[NotificationCreator] Bulk creation complete:", {
    total: inputs.length,
    created,
    failed,
  });

  return {
    created,
    failed,
    results,
  };
}

/**
 * Create notification with automatic retry on failure
 */
export async function createNotificationWithRetry(
  input: CreateNotificationInput,
  maxAttempts: number = 3
): Promise<{
  notification: Notification | null;
  created: boolean;
  attempts: number;
  reason?: string;
}> {
  let lastError: string | undefined;
  let attempts = 0;

  for (let i = 0; i < maxAttempts; i++) {
    attempts++;

    try {
      const result = await createNotification(input);

      if (result.created) {
        return {
          notification: result.notification,
          created: true,
          attempts,
        };
      }

      lastError = result.reason;

      // Check if error is retryable
      if (lastError && !preferenceEngine.shouldRetry?.(lastError, i)) {
        return {
          notification: null,
          created: false,
          attempts,
          reason: lastError,
        };
      }

      // Wait before retry
      if (i < maxAttempts - 1) {
        const delay = Math.pow(2, i) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Unknown error";
      console.error("[NotificationCreator] Attempt failed:", {
        attempt: i + 1,
        error: lastError,
      });
    }
  }

  return {
    notification: null,
    created: false,
    attempts,
    reason: lastError || "Max retries exceeded",
  };
}

/**
 * Get notification creation statistics
 */
export async function getNotificationStats(days: number = 7): Promise<{
  totalCreated: number;
  totalBlocked: number;
  blockedByPreferences: number;
  blockedByValidation: number;
  successRate: number;
  averageChannelsPerNotification: number;
}> {
  // In production, would query statistics from database
  // For now, return placeholder

  return {
    totalCreated: 0,
    totalBlocked: 0,
    blockedByPreferences: 0,
    blockedByValidation: 0,
    successRate: 0,
    averageChannelsPerNotification: 0,
  };
}

/**
 * Export notification creator instance
 */
export const notificationCreator = {
  createNotification,
  createBulkNotifications,
  createNotificationWithRetry,
  getNotificationStats,
};
