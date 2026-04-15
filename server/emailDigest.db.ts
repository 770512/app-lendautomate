/**
 * emailDigest.db.ts
 *
 * Query helpers for the email digest feature.
 * Aligned with the actual lenderNotificationDigestPrefs schema:
 *   - userId / tenantId are numbers (int FK)
 *   - No `digestTime` or `nextDigestAt` columns — timing is handled by the
 *     `quietHoursStart`/`quietHoursEnd` fields and the cron schedule.
 *   - `lastDigestSentAt` is a Date | null (MySQL timestamp)
 *   - lenderNotifications uses `body` (not `message`) and `createdAt` is a Date
 */

import { getDb } from "./db";
import { lenderNotifications, lenderNotificationDigestPrefs } from "../drizzle/schema";
import { eq, and, gte } from "drizzle-orm";

export type DigestFrequency = "daily" | "weekly" | "disabled";

export interface DigestPreference {
  userId: number;
  tenantId: number;
  digestFrequency: DigestFrequency;
  lastDigestSentAt: Date | null;
}

export interface DigestNotification {
  id: number;
  title: string;
  message: string; // mapped from lenderNotifications.body
  type: string;
  createdAt: Date;
  category: string;
}

export interface EmailDigest {
  userId: number;
  tenantId: number;
  frequency: DigestFrequency;
  notifications: DigestNotification[];
  totalCount: number;
  unreadCount: number;
  generatedAt: Date;
}

/**
 * Get user's digest preferences
 */
export async function getDigestPreferences(
  userId: number,
  tenantId: number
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

    if (!result || result.length === 0) return null;

    const pref = result[0];
    return {
      userId,
      tenantId,
      digestFrequency: (pref.digestFrequency as DigestFrequency) || "disabled",
      lastDigestSentAt: pref.lastDigestSentAt ?? null,
    };
  } catch (error) {
    console.error("[EmailDigest] Error fetching digest preferences:", error);
    return null;
  }
}

/**
 * Update digest frequency preference
 */
export async function updateDigestPreferences(
  userId: number,
  tenantId: number,
  frequency: DigestFrequency
): Promise<boolean> {
  try {
    const database = await getDb();
    if (!database) return false;

    await database
      .update(lenderNotificationDigestPrefs)
      .set({ digestFrequency: frequency })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    return true;
  } catch (error) {
    console.error("[EmailDigest] Error updating digest preferences:", error);
    return false;
  }
}

/**
 * Get notifications for digest (since last digest or last 24 h)
 */
export async function getNotificationsForDigest(
  userId: number,
  tenantId: number,
  since?: Date
): Promise<DigestNotification[]> {
  try {
    const database = await getDb();
    if (!database) return [];

    const sinceDate = since ?? new Date(Date.now() - 24 * 60 * 60 * 1000);

    const result = await database
      .select()
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, userId),
          eq(lenderNotifications.tenantId, tenantId),
          gte(lenderNotifications.createdAt, sinceDate)
        )
      );

    return (result ?? []).map(n => ({
      id: n.id,
      title: n.title ?? "",
      message: n.body ?? "",
      type: n.type ?? "",
      createdAt: n.createdAt,
      category: categorizeNotificationType(n.type ?? ""),
    }));
  } catch (error) {
    console.error("[EmailDigest] Error fetching digest notifications:", error);
    return [];
  }
}

/**
 * Calculate next digest time based on frequency and preferred time
 */
export function calculateNextDigestTime(frequency: DigestFrequency | string, digestTime: string): number {
  if (frequency === "disabled") return 0;

  const [hours, minutes] = digestTime.split(":").map(Number);
  const now = new Date();
  const next = new Date();
  next.setHours(hours, minutes, 0, 0);

  if (frequency === "daily") {
    if (next.getTime() <= now.getTime()) {
      next.setDate(next.getDate() + 1);
    }
    return next.getTime();
  }

  if (frequency === "weekly") {
    // Next Monday
    const dayOfWeek = next.getDay(); // 0=Sun, 1=Mon, ...
    const daysUntilMonday = dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? (next.getTime() <= now.getTime() ? 7 : 0) : 8 - dayOfWeek;
    next.setDate(next.getDate() + daysUntilMonday);
    return next.getTime();
  }

  return 0;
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
  const subject = `${frequencyLabel} Notification Digest — ${digest.totalCount} new notification${digest.totalCount === 1 ? "" : "s"}`;

  const grouped = groupNotificationsByCategory(digest.notifications);

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.6;color:#333}
    .container{max-width:600px;margin:0 auto;padding:20px}
    .header{background:#f5f5f5;padding:20px;border-radius:8px;margin-bottom:20px}
    .header h1{margin:0;font-size:24px;color:#1a1a1a}
    .header p{margin:8px 0 0;color:#666}
    .section{margin-bottom:20px}
    .section-title{font-size:16px;font-weight:600;color:#1a1a1a;margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #e0e0e0}
    .notification{background:#f9f9f9;padding:12px;margin-bottom:8px;border-left:3px solid #007bff;border-radius:4px}
    .notification-title{font-weight:600;color:#1a1a1a;margin-bottom:4px}
    .notification-body{color:#666;font-size:14px;margin-bottom:4px}
    .notification-time{color:#999;font-size:12px}
    .footer{background:#f5f5f5;padding:20px;border-radius:8px;text-align:center;color:#666;font-size:12px;margin-top:20px}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Notification Digest</h1>
      <p>${frequencyLabel} summary · ${digest.totalCount} notification${digest.totalCount === 1 ? "" : "s"} (${digest.unreadCount} Unread)</p>
    </div>
    ${Object.entries(grouped).map(([category, notifications]) => `
    <div class="section">
      <div class="section-title">${category} (${notifications.length})</div>
      ${notifications.map(n => `
      <div class="notification">
        <div class="notification-title">${escapeHtml(n.title)}</div>
        <div class="notification-body">${escapeHtml(n.message)}</div>
        <div class="notification-time">${new Date(n.createdAt).toLocaleString()}</div>
      </div>`).join("")}
    </div>`).join("")}
    <div class="footer">
      <p>This is an automated digest. Manage your notification preferences in the app.</p>
    </div>
  </div>
</body>
</html>`;

  const text = [
    `${frequencyLabel} Notification Digest`,
    `Total: ${digest.totalCount} | Unread: ${digest.unreadCount}`,
    "",
    ...Object.entries(grouped).flatMap(([category, notifications]) => [
      `## ${category} (${notifications.length})`,
      ...notifications.map(n => `- ${n.title}: ${n.message}`),
      "",
    ]),
    "---",
    "Manage your notification preferences in the app.",
  ].join("\n");

  return { subject, html, text };
}

/**
 * Mark digest as sent — updates lastDigestSentAt
 */
export async function markDigestAsSent(
  userId: number,
  tenantId: number
): Promise<boolean> {
  try {
    const database = await getDb();
    if (!database) return false;

    await database
      .update(lenderNotificationDigestPrefs)
      .set({ lastDigestSentAt: new Date() })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    return true;
  } catch (error) {
    console.error("[EmailDigest] Error marking digest as sent:", error);
    return false;
  }
}

/**
 * Get users due for digest (frequency != disabled, lastDigestSentAt is null or older than interval)
 */
export async function getUsersDueForDigest(): Promise<
  Array<{ userId: number; tenantId: number; frequency: DigestFrequency }>
> {
  try {
    const database = await getDb();
    if (!database) return [];

    const result = await database
      .select()
      .from(lenderNotificationDigestPrefs);

    const now = Date.now();

    return (result ?? [])
      .filter(p => {
        if (p.digestFrequency === "disabled") return false;
        const lastSent = p.lastDigestSentAt ? p.lastDigestSentAt.getTime() : 0;
        const intervalMs =
          p.digestFrequency === "weekly"
            ? 7 * 24 * 60 * 60 * 1000
            : 24 * 60 * 60 * 1000;
        return now - lastSent >= intervalMs;
      })
      .map(p => ({
        userId: p.userId,
        tenantId: p.tenantId,
        frequency: p.digestFrequency as DigestFrequency,
      }));
  } catch (error) {
    console.error("[EmailDigest] Error fetching users due for digest:", error);
    return [];
  }
}

// ── helpers ──────────────────────────────────────────────────────────────────

function groupNotificationsByCategory(
  notifications: DigestNotification[]
): Record<string, DigestNotification[]> {
  return notifications.reduce<Record<string, DigestNotification[]>>((acc, n) => {
    const cat = n.category || "Other";
    (acc[cat] ??= []).push(n);
    return acc;
  }, {});
}

function categorizeNotificationType(type: string): string {
  const lower = type.toLowerCase();
  if (lower.includes("compliance") || lower.includes("violation")) return "Compliance";
  if (lower.includes("payment") || lower.includes("invoice")) return "Payments";
  if (lower.includes("message") || lower.includes("comment")) return "Messages";
  return "System";
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}
