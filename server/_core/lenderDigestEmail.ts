/**
 * Lender Notification Digest Email Job
 * Sends daily/weekly email digests of unread notifications to lenders
 * Runs every hour and checks which users should receive digests
 */
import { getDb } from "../db";
import {
  lenderNotifications,
  lenderNotificationDigestPrefs,
  users,
} from "../../drizzle/schema";
import { eq, and, isNull, desc, ne } from "drizzle-orm";
import { sendEmail } from "./email";

export async function sendLenderNotificationDigests() {
  const db = getDb();
  const now = new Date();

  try {
    // Get all users with digest enabled (daily or weekly)
    const digestUsers = await db
      .select({
        userId: lenderNotificationDigestPrefs.userId,
        tenantId: lenderNotificationDigestPrefs.tenantId,
        digestFrequency: lenderNotificationDigestPrefs.digestFrequency,
        lastDigestSentAt: lenderNotificationDigestPrefs.lastDigestSentAt,
        userEmail: users.email,
        userName: users.name,
      })
      .from(lenderNotificationDigestPrefs)
      .innerJoin(users, eq(users.id, lenderNotificationDigestPrefs.userId))
      .where(ne(lenderNotificationDigestPrefs.digestFrequency, "disabled"));

    for (const user of digestUsers) {
      if (!user.userEmail) continue;

      // Check if it's time to send this user's digest
      const lastSent = user.lastDigestSentAt ? new Date(user.lastDigestSentAt) : null;
      const shouldSend = shouldSendDigest(user.digestFrequency as "daily" | "weekly", lastSent, now);

      if (!shouldSend) continue;

      // Get unread notifications since last digest
      const unreadNotifications = await db
        .select()
        .from(lenderNotifications)
        .where(
          and(
            eq(lenderNotifications.userId, user.userId),
            isNull(lenderNotifications.readAt),
            lastSent ? desc(lenderNotifications.createdAt) : undefined
          )
        )
        .orderBy(desc(lenderNotifications.createdAt))
        .limit(50);

      if (unreadNotifications.length === 0) continue;

      // Build email content
      const emailContent = buildDigestEmail(
        user.userName || "Lender",
        user.digestFrequency as "daily" | "weekly",
        unreadNotifications
      );

      // Send email
      try {
        await sendEmail({
          to: user.userEmail,
          subject: `Your ${user.digestFrequency === "daily" ? "Daily" : "Weekly"} Notification Digest`,
          html: emailContent,
        });

        // Update lastDigestSentAt
        await db.update(lenderNotificationDigestPrefs)
          .set({ lastDigestSentAt: now })
          .where(
            and(
              eq(lenderNotificationDigestPrefs.userId, user.userId),
              eq(lenderNotificationDigestPrefs.tenantId, user.tenantId)
            )
          );
      } catch (error) {
        console.error(`Failed to send digest email to user ${user.userId}:`, error);
      }
    }
  } catch (error) {
    console.error("Error in sendLenderNotificationDigests:", error);
  }
}

function shouldSendDigest(
  frequency: "daily" | "weekly",
  lastSent: Date | null,
  now: Date
): boolean {
  if (!lastSent) return true; // First time, send immediately

  const hoursSinceLastSent = (now.getTime() - lastSent.getTime()) / (1000 * 60 * 60);

  if (frequency === "daily") {
    // Send if 24+ hours have passed
    return hoursSinceLastSent >= 24;
  } else if (frequency === "weekly") {
    // Send if 7+ days have passed
    return hoursSinceLastSent >= 7 * 24;
  }

  return false;
}

function buildDigestEmail(
  userName: string,
  frequency: "daily" | "weekly",
  notifications: Array<{
    id: number;
    type: string;
    title: string;
    body: string;
    url?: string | null;
    createdAt: Date;
  }>
): string {
  const frequencyLabel = frequency === "daily" ? "Daily" : "Weekly";

  const notificationItems = notifications
    .map(
      (notif) => `
    <tr style="border-bottom: 1px solid #e5e7eb;">
      <td style="padding: 16px 0;">
        <div style="margin-bottom: 4px;">
          <strong style="color: #111827;">${notif.title}</strong>
          <span style="color: #9ca3af; font-size: 12px; margin-left: 8px;">${notif.type}</span>
        </div>
        <p style="margin: 0; color: #374151; font-size: 14px; line-height: 1.5;">${notif.body}</p>
        <p style="margin: 8px 0 0; color: #9ca3af; font-size: 12px;">
          ${new Date(notif.createdAt).toLocaleString()}
        </p>
        ${notif.url ? `<a href="${notif.url}" style="color: #6366f1; text-decoration: none; font-size: 12px; margin-top: 8px; display: inline-block;">View →</a>` : ""}
      </td>
    </tr>
  `
    )
    .join("");

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f9fafb; padding: 24px;">
      <div style="background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 32px; text-align: center;">
          <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 700;">
            ${frequencyLabel} Notification Digest
          </h1>
          <p style="margin: 8px 0 0; color: rgba(255, 255, 255, 0.9); font-size: 14px;">
            You have ${notifications.length} unread notification${notifications.length !== 1 ? "s" : ""}
          </p>
        </div>

        <!-- Content -->
        <div style="padding: 32px;">
          <p style="margin: 0 0 24px; color: #374151; font-size: 14px;">
            Hi ${userName},
          </p>
          <p style="margin: 0 0 24px; color: #374151; font-size: 14px;">
            Here's a summary of your unread notifications from the past ${frequency === "daily" ? "day" : "week"}:
          </p>

          <!-- Notifications List -->
          <div style="margin: 24px 0;">
            <table style="width: 100%; border-collapse: collapse;">
              <tbody>
                ${notificationItems}
              </tbody>
            </table>
          </div>

          <!-- CTA -->
          <div style="margin: 32px 0 0; text-align: center;">
            <a href="${process.env.VITE_FRONTEND_URL || "https://app.lendautomate.com"}/notifications" style="background: #6366f1; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">
              View All Notifications
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div style="background: #f3f4f6; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0; color: #6b7280; font-size: 12px;">
            You're receiving this because you have ${frequency} notification digests enabled.
            <a href="${process.env.VITE_FRONTEND_URL || "https://app.lendautomate.com"}/settings/notifications" style="color: #6366f1; text-decoration: none;">
              Manage preferences
            </a>
          </p>
        </div>
      </div>
    </div>
  `;
}
