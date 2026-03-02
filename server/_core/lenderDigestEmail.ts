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
  const db = await getDb();
  if (!db) {
    console.error("[LenderDigestEmail] Database not available");
    return;
  }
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
      const whereConditions = [
        eq(lenderNotifications.userId, user.userId),
        isNull(lenderNotifications.readAt),
      ];
      if (lastSent) {
        whereConditions.push(desc(lenderNotifications.createdAt));
      }
      const unreadNotifications = await db
        .select()
        .from(lenderNotifications)
        .where(and(...whereConditions))
        .orderBy(desc(lenderNotifications.createdAt))
        .limit(50);

      if (unreadNotifications.length === 0) continue;

      // Build email content
      const emailContent = buildDigestEmail(
        user.userName || "Lender",
        user.digestFrequency as "daily" | "weekly",
        unreadNotifications,
        user.userEmail
      );

      // Send email
      try {
        await sendEmail({
          to: user.userEmail,
          subject: `Your ${user.digestFrequency === "daily" ? "Daily" : "Weekly"} Notification Digest from LendAutomate`,
          html: emailContent,
        });

        // Update lastDigestSentAt
        await db
          .update(lenderNotificationDigestPrefs)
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
  }>,
  userEmail: string
): string {
  const frequencyLabel = frequency === "daily" ? "Daily" : "Weekly";
  const appUrl = process.env.VITE_FRONTEND_URL || "https://app.lendautomate.com";
  const preferencesUrl = `${appUrl}/settings/notifications`;
  const unsubscribeUrl = `${appUrl}/api/digest/unsubscribe?email=${encodeURIComponent(userEmail)}&token=digest`;

  const notificationItems = notifications
    .map(
      (notif) => `
    <tr style="border-bottom: 1px solid #e5e7eb;">
      <td style="padding: 16px 0;">
        <div style="margin-bottom: 4px;">
          <strong style="color: #1e40af;">${escapeHtml(notif.title)}</strong>
          <span style="color: #9ca3af; font-size: 12px; margin-left: 8px;">${escapeHtml(notif.type)}</span>
        </div>
        <p style="margin: 0; color: #374151; font-size: 14px; line-height: 1.5;">${escapeHtml(notif.body)}</p>
        <p style="margin: 8px 0 0; color: #9ca3af; font-size: 12px;">
          ${new Date(notif.createdAt).toLocaleString()}
        </p>
        ${notif.url ? `<a href="${escapeHtml(notif.url)}" style="color: #3b82f6; text-decoration: none; font-size: 12px; margin-top: 8px; display: inline-block; font-weight: 500;">View notification →</a>` : ""}
      </td>
    </tr>
  `
    )
    .join("");

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>LendAutomate - ${frequencyLabel} Notification Digest</title>
      <style>
        body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb; }
        .container { max-width: 600px; margin: 0 auto; background: #f9fafb; padding: 24px; }
        .email-wrapper { background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); padding: 32px; text-align: center; }
        .logo { font-size: 24px; font-weight: 700; color: white; margin: 0 0 16px; letter-spacing: -0.5px; }
        .logo-subtitle { color: rgba(255, 255, 255, 0.9); font-size: 14px; margin: 0; }
        .content { padding: 32px; }
        .greeting { margin: 0 0 24px; color: #374151; font-size: 14px; }
        .digest-summary { margin: 0 0 24px; color: #374151; font-size: 14px; }
        .notifications-table { width: 100%; border-collapse: collapse; margin: 24px 0; }
        .cta-button { background: #3b82f6; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block; margin: 32px 0; }
        .cta-button:hover { background: #2563eb; }
        .footer { background: #f3f4f6; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb; }
        .footer-text { margin: 0; color: #6b7280; font-size: 12px; line-height: 1.6; }
        .footer-link { color: #3b82f6; text-decoration: none; }
        .footer-link:hover { text-decoration: underline; }
        .divider { height: 1px; background: #e5e7eb; margin: 16px 0; }
        .unsubscribe-section { margin-top: 16px; padding-top: 16px; border-top: 1px solid #e5e7eb; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="email-wrapper">
          <!-- Header with Logo -->
          <div class="header">
            <div class="logo">📊 LendAutomate</div>
            <p class="logo-subtitle">Private Lending Platform</p>
            <h1 style="margin: 16px 0 8px; color: white; font-size: 24px; font-weight: 700;">
              ${frequencyLabel} Notification Digest
            </h1>
            <p style="margin: 0; color: rgba(255, 255, 255, 0.9); font-size: 14px;">
              You have ${notifications.length} unread notification${notifications.length !== 1 ? "s" : ""}
            </p>
          </div>

          <!-- Main Content -->
          <div class="content">
            <p class="greeting">
              Hi ${escapeHtml(userName)},
            </p>
            <p class="digest-summary">
              Here's a summary of your unread notifications from the past ${frequency === "daily" ? "day" : "week"}. Stay informed about important updates to your loans and funds.
            </p>

            <!-- Notifications List -->
            <table class="notifications-table">
              <tbody>
                ${notificationItems}
              </tbody>
            </table>

            <!-- Call to Action -->
            <div style="text-align: center;">
              <a href="${appUrl}/notifications" class="cta-button">View All Notifications</a>
            </div>
          </div>

          <!-- Footer -->
          <div class="footer">
            <p class="footer-text">
              You're receiving this because you have ${frequency} notification digests enabled.
            </p>
            <p class="footer-text">
              <a href="${preferencesUrl}" class="footer-link">Manage notification preferences</a> • 
              <a href="${unsubscribeUrl}" class="footer-link">Unsubscribe from digests</a>
            </p>
            <p class="footer-text" style="margin-top: 16px; color: #9ca3af;">
              © ${new Date().getFullYear()} LendAutomate. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
}
