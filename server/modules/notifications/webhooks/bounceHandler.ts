/**
 * Bounce and Complaint Handler
 * Manages email bounce and complaint processing
 */

import { getDb } from "../../../db";
import { users, lenderNotificationDigestPrefs } from "../../../../drizzle/schema";
import { eq } from "drizzle-orm";
import { preferenceEngine } from "../core/preferenceEngine";

/**
 * Bounce record
 */
export interface BounceRecord {
  email: string;
  bounceType: "permanent" | "temporary";
  bounceSubtype?: string;
  timestamp: number;
  notificationId?: string;
}

/**
 * Complaint record
 */
export interface ComplaintRecord {
  email: string;
  complaintType: string;
  complaintSubtype?: string;
  timestamp: number;
  notificationId?: string;
}

/**
 * Find user by email
 */
export async function findUserByEmail(email: string): Promise<string | null> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[BounceHandler] Database not available");
      return null;
    }

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!userRows || userRows.length === 0) {
      console.warn("[BounceHandler] User not found for email:", email);
      return null;
    }

    return userRows[0].id;
  } catch (error) {
    console.error("[BounceHandler] Error finding user by email:", error);
    return null;
  }
}

/**
 * Process hard bounce
 */
export async function processHardBounce(
  email: string,
  bounceSubtype?: string
): Promise<{
  processed: boolean;
  userId?: string;
  reason?: string;
}> {
  try {
    console.log("[BounceHandler] Processing hard bounce:", {
      email,
      bounceSubtype,
    });

    // Find user
    const userId = await findUserByEmail(email);

    if (!userId) {
      return {
        processed: false,
        reason: "User not found",
      };
    }

    // Disable email for user
    await preferenceEngine.disableChannelForUser(
      userId,
      "email",
      `Hard bounce: ${bounceSubtype || "unknown"}`
    );

    console.log("[BounceHandler] Hard bounce processed - email disabled:", {
      userId,
      email,
    });

    return {
      processed: true,
      userId,
    };
  } catch (error) {
    console.error("[BounceHandler] Error processing hard bounce:", error);
    return {
      processed: false,
      reason: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Process soft bounce
 */
export async function processSoftBounce(
  email: string,
  bounceSubtype?: string
): Promise<{
  processed: boolean;
  userId?: string;
  reason?: string;
}> {
  try {
    console.log("[BounceHandler] Processing soft bounce:", {
      email,
      bounceSubtype,
    });

    // Find user
    const userId = await findUserByEmail(email);

    if (!userId) {
      return {
        processed: false,
        reason: "User not found",
      };
    }

    // Log soft bounce for retry
    console.log("[BounceHandler] Soft bounce logged - will retry:", {
      userId,
      email,
      bounceSubtype,
    });

    // In production, would add to retry queue with backoff

    return {
      processed: true,
      userId,
    };
  } catch (error) {
    console.error("[BounceHandler] Error processing soft bounce:", error);
    return {
      processed: false,
      reason: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Process complaint
 */
export async function processComplaint(
  email: string,
  complaintType: string,
  complaintSubtype?: string
): Promise<{
  processed: boolean;
  userId?: string;
  reason?: string;
}> {
  try {
    console.log("[BounceHandler] Processing complaint:", {
      email,
      complaintType,
      complaintSubtype,
    });

    // Find user
    const userId = await findUserByEmail(email);

    if (!userId) {
      return {
        processed: false,
        reason: "User not found",
      };
    }

    // Disable email for user
    await preferenceEngine.disableChannelForUser(
      userId,
      "email",
      `Complaint: ${complaintType} (${complaintSubtype || "unknown"})`
    );

    console.log("[BounceHandler] Complaint processed - email disabled:", {
      userId,
      email,
      complaintType,
    });

    return {
      processed: true,
      userId,
    };
  } catch (error) {
    console.error("[BounceHandler] Error processing complaint:", error);
    return {
      processed: false,
      reason: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Get bounce statistics
 */
export async function getBounceStatistics(days: number = 7): Promise<{
  totalBounces: number;
  hardBounces: number;
  softBounces: number;
  complaints: number;
  affectedUsers: number;
}> {
  // In production, would query bounce/complaint logs
  // For now, return placeholder

  return {
    totalBounces: 0,
    hardBounces: 0,
    softBounces: 0,
    complaints: 0,
    affectedUsers: 0,
  };
}

/**
 * Check if email is on bounce list
 */
export async function isEmailOnBounceList(email: string): Promise<boolean> {
  // In production, would check bounce list table
  // For now, return false

  return false;
}

/**
 * Check if email is on complaint list
 */
export async function isEmailOnComplaintList(email: string): Promise<boolean> {
  // In production, would check complaint list table
  // For now, return false

  return false;
}

/**
 * Suppress email for user
 */
export async function suppressEmailForUser(
  userId: string,
  reason: string
): Promise<void> {
  try {
    console.log("[BounceHandler] Suppressing email for user:", {
      userId,
      reason,
    });

    await preferenceEngine.disableChannelForUser(userId, "email", reason);
  } catch (error) {
    console.error("[BounceHandler] Error suppressing email:", error);
  }
}

/**
 * Unsuppress email for user
 */
export async function unsuppressEmailForUser(userId: string): Promise<void> {
  try {
    console.log("[BounceHandler] Unsuppressing email for user:", userId);

    const prefs = await preferenceEngine.getUserPreferences(userId);

    if (prefs) {
      await preferenceEngine.updateUserPreferences(userId, {
        emailEnabled: true,
      });
    }
  } catch (error) {
    console.error("[BounceHandler] Error unsuppressing email:", error);
  }
}

/**
 * Export bounce handler instance
 */
export const bounceHandler = {
  findUserByEmail,
  processHardBounce,
  processSoftBounce,
  processComplaint,
  getBounceStatistics,
  isEmailOnBounceList,
  isEmailOnComplaintList,
  suppressEmailForUser,
  unsuppressEmailForUser,
};
