import { getDb } from "../db";
import { lenderNotifications, lenderNotificationDigestPrefs, users } from "../../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { sendDigestEmail } from "./resend";
import { generateDigestEmailHtml, generateDigestEmailText, type DigestEmailData } from "./templates/digestEmail";

/**
 * Email Digest Service
 * Handles sending notification digest emails
 */

export interface DigestEmailRecord {
  id: string;
  userId: string;
  tenantId: string;
  sentAt: number;
  notificationCount: number;
  status: "sent" | "failed" | "bounced";
  error?: string;
}

/**
 * Send digest email for user
 */
export async function sendUserDigestEmail(
  userId: string,
  tenantId: string,
  digestType: "daily" | "weekly"
): Promise<DigestEmailRecord> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    // Get user
    const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (!user || user.length === 0) {
      throw new Error(`User not found: ${userId}`);
    }

    const userData = user[0];
    if (!userData.email) {
      throw new Error(`User has no email: ${userId}`);
    }

    // Get user preferences
    const prefs = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(eq(lenderNotificationDigestPrefs.userId, userId!))
      .limit(1);

    if (!prefs || prefs.length === 0) {
      throw new Error(`No digest preferences found for user: ${userId}`);
    }

    const userPrefs = prefs[0];

    // Check if email digest is enabled
    if (!userPrefs.emailDigestEnabled) {
      return {
        id: `digest-${userId}-${Date.now()}`,
        userId,
        tenantId,
        sentAt: Date.now(),
        notificationCount: 0,
        status: "failed",
        error: "Email digest disabled for user",
      };
    }

    // Get notifications for digest (last 24 hours for daily, last 7 days for weekly)
    const now = Date.now();
    const startTime = digestType === "daily" ? now - 24 * 60 * 60 * 1000 : now - 7 * 24 * 60 * 60 * 1000;

    const notifications = await db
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
    if (!notifications || notifications.length === 0) {
      return {
        id: `digest-${userId}-${Date.now()}`,
        userId,
        tenantId,
        sentAt: Date.now(),
        notificationCount: 0,
        status: "failed",
        error: "No notifications to send",
      };
    }

    // Build email data
    const baseUrl = process.env.VITE_APP_URL || "https://app.lendautomate.com";
    const digestEmailData: DigestEmailData = {
      userName: userData.name || userData.email,
      userEmail: userData.email,
      notifications: notifications.map(n => ({
        id: n.id,
        title: n.title,
        description: n.description || undefined,
        type: (n.type || "system") as "compliance" | "payment" | "system" | "message",
        priority: (n.priority || "normal") as "high" | "normal" | "low",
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
        id: `digest-${userId}-${Date.now()}`,
        userId,
        tenantId,
        sentAt: Date.now(),
        notificationCount: notifications.length,
        status: "failed",
        error: sendResult.error || "Unknown error",
      };
    }

    console.log("[EmailDigest] Digest sent successfully:", {
      userId,
      email: userData.email,
      notificationCount: notifications.length,
      messageId: sendResult.messageId,
    });

    return {
      id: sendResult.messageId || `digest-${userId}-${Date.now()}`,
      userId,
      tenantId,
      sentAt: Date.now(),
      notificationCount: notifications.length,
      status: "sent",
    };
  } catch (error) {
    console.error("[EmailDigest] Error sending digest:", error);

    return {
      id: `digest-error-${userId}-${Date.now()}`,
      userId,
      tenantId,
      sentAt: Date.now(),
      notificationCount: 0,
      status: "failed",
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
  results: DigestEmailRecord[];
}> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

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

    console.log(`[EmailDigest] Sending ${digestType} digests to ${filteredUsers.length} users`);

    // Send digests
    const results: DigestEmailRecord[] = [];
    for (const user of filteredUsers) {
      const result = await sendUserDigestEmail(user.userId, user.tenantId, digestType);
      results.push(result);
    }

    const sent = results.filter(r => r.status === "sent").length;
    const failed = results.filter(r => r.status === "failed").length;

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
export async function sendTestDigestEmail(userId: string, tenantId: string): Promise<DigestEmailRecord> {
  return sendUserDigestEmail(userId, tenantId, "daily");
}

/**
 * Generate unsubscribe token (simplified - in production use JWT)
 */
function generateUnsubscribeToken(userId: string): string {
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
    const db = await getDb();
    if (!db) throw new Error("Database not available");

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
export async function handleEmailBounce(email: string, bounceType: "hard" | "soft"): Promise<void> {
  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    // Find user by email
    const user = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user || user.length === 0) {
      console.warn("[EmailDigest] Bounce for unknown email:", email);
      return;
    }

    const userData = user[0];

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
