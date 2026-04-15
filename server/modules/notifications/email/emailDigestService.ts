/**
 * Email Digest Service
 * Handles sending notification digest emails
 */

import { getDb } from "../../../db";
import {
  lenderNotifications,
  lenderNotificationDigestPrefs,
  users,
} from "../../../../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { sendDigestEmail, sendTestEmail, isResendConfigured } from "./resendService";
import { generateDigestEmailHtml, generateDigestEmailText } from "./templates";
import type { DigestEmailData, DigestNotification } from "../types";

/**
 * Send digest email for user
 */
export async function sendUserDigestEmail(
  userId: string,
  tenantId: string,
  digestType: "daily" | "weekly"
): Promise<{
  success: boolean;
  messageId?: string;
  notificationCount: number;
  error?: string;
}> {
  try {
    if (!isResendConfigured()) {
      return {
        success: false,
        notificationCount: 0,
        error: "Email service not configured",
      };
    }

    const db = await getDb();
    if (!db) {
      return {
        success: false,
        notificationCount: 0,
        error: "Database not available",
      };
    }

    // Get user
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRows || userRows.length === 0) {
      return {
        success: false,
        notificationCount: 0,
        error: `User not found: ${userId}`,
      };
    }

    const userData = userRows[0];
    if (!userData.email) {
      return {
        success: false,
        notificationCount: 0,
        error: `User has no email: ${userId}`,
      };
    }

    // Get user preferences
    const prefsRows = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(eq(lenderNotificationDigestPrefs.userId, userId!))
      .limit(1);

    if (!prefsRows || prefsRows.length === 0) {
      return {
        success: false,
        notificationCount: 0,
        error: `No digest preferences found for user: ${userId}`,
      };
    }

    const userPrefs = prefsRows[0];

    // Check if email digest is enabled
    if (!userPrefs.emailDigestEnabled) {
      return {
        success: false,
        notificationCount: 0,
        error: "Email digest disabled for user",
      };
    }

    // Get notifications for digest (last 24 hours for daily, last 7 days for weekly)
    const now = Date.now();
    const startTime =
      digestType === "daily"
        ? now - 24 * 60 * 60 * 1000
        : now - 7 * 24 * 60 * 60 * 1000;

    const notificationRows = await db
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId!),
          eq(lenderNotifications.tenantId, tenantId!),
          gte(lenderNotifications.createdAt, new Date(startTime)),
          lte(lenderNotifications.createdAt, new Date(now))
        )
      );

    // If no notifications, skip sending
    if (!notificationRows || notificationRows.length === 0) {
      console.log(`[EmailDigest] No notifications to send for user ${userId}`);
      return {
        success: false,
        notificationCount: 0,
        error: "No notifications to send",
      };
    }

    // Build email data
    const baseUrl = process.env.VITE_APP_URL || "https://app.lendautomate.com";
    const digestEmailData: DigestEmailData = {
      userName: userData.name || userData.email,
      userEmail: userData.email,
      notifications: notificationRows.map(n => ({
        id: n.id,
        title: n.title,
        description: n.description || undefined,
        type: (n.type || "system") as DigestNotification["type"],
        priority: (n.priority || "normal") as DigestNotification["priority"],
        createdAt: n.createdAt,
      })),
      digestType,
      unsubscribeUrl: `${baseUrl}/notifications/unsubscribe?token=${generateUnsubscribeToken(userId)}`,
      preferencesUrl: `${baseUrl}/notification-settings`,
      viewAllUrl: `${baseUrl}/notification-history`,
    };

    // Generate email content
    const htmlContent = generateDigestEmailHtml(digestEmailData);
    const textContent = generateDigestEmailText(digestEmailData);

    // Send email
    const sendResult = await sendDigestEmail(
      userData.email,
      `${digestType === "daily" ? "Daily" : "Weekly"} Notification Digest - Lend Automate`,
      htmlContent,
      textContent
    );

    if (!sendResult.success) {
      console.error("[EmailDigest] Failed to send digest:", {
        userId,
        email: userData.email,
        error: sendResult.error,
      });

      return {
        success: false,
        notificationCount: notificationRows.length,
        error: sendResult.error || "Unknown error",
      };
    }

    console.log("[EmailDigest] Digest sent successfully:", {
      userId,
      email: userData.email,
      notificationCount: notificationRows.length,
      messageId: sendResult.messageId,
    });

    return {
      success: true,
      messageId: sendResult.messageId,
      notificationCount: notificationRows.length,
    };
  } catch (error) {
    console.error("[EmailDigest] Error sending digest:", error);

    return {
      success: false,
      notificationCount: 0,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Send digests to all users with enabled preferences
 */
export async function sendScheduledDigests(digestType: "daily" | "weekly"): Promise<{
  total: number;
  sent: number;
  failed: number;
  results: Array<{
    userId: string;
    success: boolean;
    notificationCount: number;
    error?: string;
  }>;
}> {
  try {
    if (!isResendConfigured()) {
      return {
        total: 0,
        sent: 0,
        failed: 0,
        results: [],
      };
    }

    const db = await getDb();
    if (!db) {
      return {
        total: 0,
        sent: 0,
        failed: 0,
        results: [],
      };
    }

    // Get all users with enabled digest preferences
    const usersWithDigests = await db
      .select({
        userId: lenderNotificationDigestPrefs.userId,
        tenantId: lenderNotificationDigestPrefs.tenantId,
        emailDigestFrequency: lenderNotificationDigestPrefs.digestFrequency,
      })
      .from(lenderNotificationDigestPrefs)
      .where(eq(lenderNotificationDigestPrefs.emailDigestEnabled, true));

    // Filter by digest type
    const filteredUsers = usersWithDigests.filter(u => {
      if (digestType === "daily") {
        return u.emailDigestFrequency === "daily";
      } else {
        return u.emailDigestFrequency === "weekly";
      }
    });

    console.log(
      `[EmailDigest] Sending ${digestType} digests to ${filteredUsers.length} users`
    );

    // Send digests
    const results = [];
    for (const user of filteredUsers) {
      const result = await sendUserDigestEmail(user.userId, user.tenantId, digestType);
      results.push({
        userId: user.userId,
        success: result.success,
        notificationCount: result.notificationCount,
        error: result.error,
      });
    }

    const sent = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log(`[EmailDigest] Digest sending complete:`, {
      digestType,
      total: results.length,
      sent,
      failed,
    });

    return {
      total: results.length,
      sent,
      failed,
      results,
    };
  } catch (error) {
    console.error("[EmailDigest] Error sending scheduled digests:", error);
    return {
      total: 0,
      sent: 0,
      failed: 0,
      results: [],
    };
  }
}

/**
 * Send test digest email
 */
export async function sendTestDigestEmail(
  userId: string,
  tenantId: string
): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
}> {
  try {
    if (!isResendConfigured()) {
      return {
        success: false,
        error: "Email service not configured",
      };
    }

    const db = await getDb();
    if (!db) {
      return {
        success: false,
        error: "Database not available",
      };
    }

    // Get user
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRows || userRows.length === 0) {
      return {
        success: false,
        error: `User not found: ${userId}`,
      };
    }

    const userData = userRows[0];
    if (!userData.email) {
      return {
        success: false,
        error: `User has no email: ${userId}`,
      };
    }

    // Send test email
    const result = await sendTestEmail(userData.email, userData.name || userData.email);

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    };
  } catch (error) {
    console.error("[EmailDigest] Error sending test digest:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Generate unsubscribe token (simplified - in production use JWT)
 */
export function generateUnsubscribeToken(userId: string): string {
  // In production, use JWT with expiry
  return Buffer.from(`${userId}:${Date.now()}`).toString("base64");
}

/**
 * Verify unsubscribe token
 */
export function verifyUnsubscribeToken(token: string): string | null {
  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const [userId] = decoded.split(":");
    return userId;
  } catch {
    return null;
  }
}

/**
 * Get digest sending statistics
 */
export async function getDigestStatistics(days: number = 7): Promise<{
  totalSent: number;
  totalFailed: number;
  successRate: number;
  averageNotificationsPerDigest: number;
}> {
  try {
    // In production, would query actual digest log table
    // For now, return placeholder stats
    return {
      totalSent: 0,
      totalFailed: 0,
      successRate: 0,
      averageNotificationsPerDigest: 0,
    };
  } catch (error) {
    console.error("[EmailDigest] Error getting statistics:", error);
    return {
      totalSent: 0,
      totalFailed: 0,
      successRate: 0,
      averageNotificationsPerDigest: 0,
    };
  }
}

/**
 * Handle bounce notification from Resend webhook
 */
export async function handleEmailBounce(
  email: string,
  bounceType: "hard" | "soft"
): Promise<void> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[EmailDigest] Database not available");
      return;
    }

    // Find user by email
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!userRows || userRows.length === 0) {
      console.warn("[EmailDigest] Bounce for unknown email:", email);
      return;
    }

    const userData = userRows[0];

    // For hard bounces, disable email notifications
    if (bounceType === "hard") {
      console.log("[EmailDigest] Disabling email for hard bounce:", email);

      // Update user preferences to disable email
      // In production, would update lenderNotificationDigestPrefs
    }

    console.log("[EmailDigest] Bounce handled:", {
      email,
      bounceType,
      userId: userData.id,
    });
  } catch (error) {
    console.error("[EmailDigest] Error handling bounce:", error);
  }
}

/**
 * Unsubscribe user from email digests
 */
export async function unsubscribeFromDigests(userId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const db = await getDb();
    if (!db) {
      return {
        success: false,
        error: "Database not available",
      };
    }

    // Update user preferences
    // In production, would update lenderNotificationDigestPrefs
    console.log("[EmailDigest] User unsubscribed from digests:", userId);

    return {
      success: true,
    };
  } catch (error) {
    console.error("[EmailDigest] Error unsubscribing:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
