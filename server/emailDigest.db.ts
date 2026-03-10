import { getDb } from "./db";
import { lenderNotifications, lenderNotificationDigestPrefs } from "../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";

export type DigestFrequency = "daily" | "weekly" | "disabled";

export interface DigestPreference {
  userId: string;
  tenantId: string;
  digestFrequency: DigestFrequency;
  digestTime: string; // HH:mm format
  lastDigestSentAt?: number;
  nextDigestAt?: number;
}

export interface DigestNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  createdAt: number;
  category: string;
}

export interface EmailDigest {
  userId: string;
  tenantId: string;
  frequency: DigestFrequency;
  digestTime: string;
  notifications: DigestNotification[];
  totalCount: number;
  unreadCount: number;
  generatedAt: Date;
}

/**
 * Get user's digest preferences
 */
export async function getDigestPreferences(
  userId: string,
  tenantId: string
): Promise<DigestPreference | null> {
  try {
    const database = await getDb();
    if (!database) return null;

    const result = await database
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    if (!result || result.length === 0) {
      return null;
    }

    const pref = result[0];
    return {
      userId,
      tenantId,
      digestFrequency: (pref.digestFrequency as DigestFrequency) || "disabled",
      digestTime: pref.digestTime || "09:00",
      lastDigestSentAt: pref.lastDigestSentAt,
      nextDigestAt: pref.nextDigestAt,
    };
  } catch (error) {
    console.error("[EmailDigest] Error fetching digest preferences:", error);
    return null;
  }
}

/**
 * Update digest preferences
 */
export async function updateDigestPreferences(
  userId: string,
  tenantId: string,
  frequency: DigestFrequency,
  digestTime: string
): Promise<boolean> {
  try {
    const database = await getDb();
    if (!database) return false;

    const nextDigestAt = calculateNextDigestTime(frequency, digestTime);

    const result = await database
      .update(lenderNotificationDigestPrefs)
      .set({
        digestFrequency: frequency,
        digestTime,
        nextDigestAt,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    return !!result;
  } catch (error) {
    console.error("[EmailDigest] Error updating digest preferences:", error);
    return false;
  }
}

/**
 * Get notifications for digest (since last digest)
 */
export async function getNotificationsForDigest(
  userId: string,
  tenantId: string,
  sinceTimestamp?: number
): Promise<DigestNotification[]> {
  try {
    const database = await getDb();
    if (!database) return [];

    const since = sinceTimestamp || Date.now() - 24 * 60 * 60 * 1000; // Default: last 24 hours

    const result = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId),
          gte(lenderNotifications.createdAt, since)
        )
      );

    return (result || []).map(n => ({
      id: n.id,
      title: n.title || "",
      message: n.message || "",
      type: n.type || "",
      createdAt: n.createdAt || 0,
      category: categorizeNotificationType(n.type || ""),
    }));
  } catch (error) {
    console.error("[EmailDigest] Error fetching digest notifications:", error);
    return [];
  }
}

/**
 * Build email digest content
 */
export function buildDigestContent(digest: EmailDigest): {
  subject: string;
  html: string;
  text: string;
} {
  const frequencyLabel = digest.frequency === "daily" ? "Daily" : "Weekly";
  const subject = `${frequencyLabel} Notification Digest - ${digest.totalCount} new notifications`;

  // Group notifications by category
  const grouped = groupNotificationsByCategory(digest.notifications);

  // Build HTML content
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f5f5f5; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .header h1 { margin: 0; font-size: 24px; color: #1a1a1a; }
        .header p { margin: 8px 0 0 0; color: #666; }
        .section { margin-bottom: 20px; }
        .section-title { font-size: 16px; font-weight: 600; color: #1a1a1a; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e0e0e0; }
        .notification { background: #f9f9f9; padding: 12px; margin-bottom: 8px; border-left: 3px solid #007bff; border-radius: 4px; }
        .notification-title { font-weight: 600; color: #1a1a1a; margin-bottom: 4px; }
        .notification-message { color: #666; font-size: 14px; margin-bottom: 4px; }
        .notification-time { color: #999; font-size: 12px; }
        .footer { background: #f5f5f5; padding: 20px; border-radius: 8px; text-align: center; color: #666; font-size: 12px; margin-top: 20px; }
        .stats { display: flex; gap: 20px; margin-bottom: 20px; }
        .stat { flex: 1; background: #f0f0f0; padding: 12px; border-radius: 4px; text-align: center; }
        .stat-value { font-size: 24px; font-weight: 600; color: #007bff; }
        .stat-label { font-size: 12px; color: #666; margin-top: 4px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Notification Digest</h1>
          <p>${frequencyLabel} summary of your notifications</p>
        </div>

        <div class="stats">
          <div class="stat">
            <div class="stat-value">${digest.totalCount}</div>
            <div class="stat-label">Total Notifications</div>
          </div>
          <div class="stat">
            <div class="stat-value">${digest.unreadCount}</div>
            <div class="stat-label">Unread</div>
          </div>
        </div>

        ${Object.entries(grouped)
          .map(
            ([category, notifications]) => `
          <div class="section">
            <div class="section-title">${category} (${notifications.length})</div>
            ${notifications
              .map(
                n => `
              <div class="notification">
                <div class="notification-title">${escapeHtml(n.title)}</div>
                <div class="notification-message">${escapeHtml(n.message)}</div>
                <div class="notification-time">${new Date(n.createdAt).toLocaleString()}</div>
              </div>
            `
              )
              .join("")}
          </div>
        `
          )
          .join("")}

        <div class="footer">
          <p>This is an automated digest. You can manage your notification preferences in the app.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  // Build text content
  const text = `
${frequencyLabel} Notification Digest

Total: ${digest.totalCount} notifications
Unread: ${digest.unreadCount}

${Object.entries(grouped)
  .map(
    ([category, notifications]) => `
${category} (${notifications.length})
${notifications
  .map(
    n => `
- ${n.title}
  ${n.message}
  ${new Date(n.createdAt).toLocaleString()}
`
  )
  .join("")}
`
  )
  .join("")}

---
This is an automated digest. Manage your notification preferences in the app.
  `.trim();

  return { subject, html, text };
}

/**
 * Mark digest as sent
 */
export async function markDigestAsSent(
  userId: string,
  tenantId: string
): Promise<boolean> {
  try {
    const database = await getDb();
    if (!database) return false;

    const prefs = await getDigestPreferences(userId, tenantId);
    if (!prefs) return false;

    const nextDigestAt = calculateNextDigestTime(prefs.digestFrequency, prefs.digestTime);

    const result = await database
      .update(lenderNotificationDigestPrefs)
      .set({
        lastDigestSentAt: Date.now(),
        nextDigestAt,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    return !!result;
  } catch (error) {
    console.error("[EmailDigest] Error marking digest as sent:", error);
    return false;
  }
}

/**
 * Calculate next digest time
 */
export function calculateNextDigestTime(frequency: DigestFrequency, digestTime: string): number {
  const [hours, minutes] = digestTime.split(":").map(Number);
  const now = new Date();
  const next = new Date();

  next.setHours(hours, minutes, 0, 0);

  if (frequency === "daily") {
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
  } else if (frequency === "weekly") {
    // Next Monday at digestTime
    const daysUntilMonday = (1 - next.getDay() + 7) % 7 || 7;
    next.setDate(next.getDate() + daysUntilMonday);
    if (next <= now) {
      next.setDate(next.getDate() + 7);
    }
  }

  return next.getTime();
}

/**
 * Group notifications by category
 */
function groupNotificationsByCategory(
  notifications: DigestNotification[]
): Record<string, DigestNotification[]> {
  const grouped: Record<string, DigestNotification[]> = {};

  notifications.forEach(notif => {
    const category = notif.category || "Other";
    if (!grouped[category]) {
      grouped[category] = [];
    }
    grouped[category].push(notif);
  });

  return grouped;
}

/**
 * Categorize notification type
 */
function categorizeNotificationType(type: string): string {
  const lower = type.toLowerCase();
  if (lower.includes("compliance") || lower.includes("violation")) return "Compliance";
  if (lower.includes("payment") || lower.includes("invoice")) return "Payments";
  if (lower.includes("message") || lower.includes("comment")) return "Messages";
  return "System";
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * Get users due for digest
 */
export async function getUsersDueForDigest(): Promise<
  Array<{
    userId: string;
    tenantId: string;
    frequency: DigestFrequency;
    digestTime: string;
  }>
> {
  try {
    const database = await getDb();
    if (!database) return [];

    const now = Date.now();
    const result = await database
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          lte(lenderNotificationDigestPrefs.nextDigestAt, now),
          eq(lenderNotificationDigestPrefs.digestFrequency, "daily" as any)
        )
      );

    return (result || [])
      .filter(p => p.digestFrequency !== "disabled")
      .map(p => ({
        userId: p.userId,
        tenantId: p.tenantId,
        frequency: p.digestFrequency as DigestFrequency,
        digestTime: p.digestTime || "09:00",
      }));
  } catch (error) {
    console.error("[EmailDigest] Error fetching users due for digest:", error);
    return [];
  }
}
