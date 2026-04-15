import { Resend } from "resend";
import { db, requireDb } from "../db";
import { alerts, alertPreferences, users } from "../../drizzle/schema";
import { eq, and, isNull, desc, limit } from "drizzle-orm";
import crypto from "crypto";

const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Generate a signed unsubscribe token
 * This allows one-click unsubscribe without requiring login
 */
function generateUnsubscribeToken(userId: number, tenantId: number): string {
  const data = `${userId}:${tenantId}:${Date.now()}`;
  const signature = crypto
    .createHmac("sha256", process.env.JWT_SECRET || "secret")
    .update(data)
    .digest("hex");
  return `${Buffer.from(data).toString("base64")}.${signature}`;
}

/**
 * Verify unsubscribe token
 */
export function verifyUnsubscribeToken(
  token: string
): { userId: number; tenantId: number } | null {
  try {
    const [data, signature] = token.split(".");
    const decoded = Buffer.from(data, "base64").toString("utf-8");
    const [userIdStr, tenantIdStr] = decoded.split(":");

    const expectedSignature = crypto
      .createHmac("sha256", process.env.JWT_SECRET || "secret")
      .update(decoded)
      .digest("hex");

    if (signature !== expectedSignature) {
      return null;
    }

    return {
      userId: parseInt(userIdStr),
      tenantId: parseInt(tenantIdStr),
    };
  } catch (error) {
    console.error(`[AlertDigest] Error verifying unsubscribe token: ${error}`);
    return null;
  }
}

/**
 * Format alerts for email digest
 */
function formatAlertsForEmail(alertList: any[]): string {
  if (alertList.length === 0) {
    return "<p>No alerts to report.</p>";
  }

  const groupedByType = alertList.reduce(
    (acc, alert) => {
      if (!acc[alert.type]) {
        acc[alert.type] = [];
      }
      acc[alert.type].push(alert);
      return acc;
    },
    {} as Record<string, any[]>
  );

  let html = "<div>";

  for (const [type, typeAlerts] of Object.entries(groupedByType)) {
    html += `<div style="margin-bottom: 20px;">`;
    html += `<h3 style="color: #333; margin-bottom: 10px; text-transform: capitalize;">${type.replace(/_/g, " ")}</h3>`;
    html += `<ul style="list-style: none; padding: 0;">`;

    for (const alert of typeAlerts) {
      const severityColor =
        alert.severity === "critical"
          ? "#dc2626"
          : alert.severity === "high"
            ? "#ea580c"
            : alert.severity === "medium"
              ? "#f59e0b"
              : "#10b981";

      html += `<li style="margin-bottom: 12px; padding: 12px; background: #f9fafb; border-left: 4px solid ${severityColor}; border-radius: 4px;">`;
      html += `<div style="font-weight: 600; color: #1f2937; margin-bottom: 4px;">${alert.title}</div>`;
      html += `<div style="color: #6b7280; font-size: 14px; margin-bottom: 4px;">${alert.message}</div>`;
      html += `<div style="color: #9ca3af; font-size: 12px;">${new Date(alert.timestamp).toLocaleString()}</div>`;
      html += `</li>`;
    }

    html += `</ul>`;
    html += `</div>`;
  }

  html += `</div>`;
  return html;
}

/**
 * Send alert digest email to a user
 */
export async function sendAlertDigestEmail(
  userId: number,
  tenantId: number,
  userEmail: string,
  userName: string,
  digestFrequency: "daily" | "weekly"
): Promise<boolean> {
  try {
    console.log(
      `[AlertDigest] Sending ${digestFrequency} digest to user ${userId} (${userEmail})`
    );

    // Get unresolved alerts
    const timeRange =
      digestFrequency === "daily"
        ? new Date(Date.now() - 24 * 60 * 60 * 1000)
        : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const userAlerts = await db
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.tenantId, tenantId),
          eq(alerts.userId, userId),
          isNull(alerts.resolvedAt)
        )
      )
      .orderBy(desc(alerts.timestamp))
      .limit(50);

    const unsubscribeToken = generateUnsubscribeToken(userId, tenantId);
    const unsubscribeUrl = `${process.env.VITE_FRONTEND_URL}/api/alerts/unsubscribe?token=${unsubscribeToken}`;

    const alertsHtml = formatAlertsForEmail(userAlerts);

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
    .header h1 { margin: 0; font-size: 24px; }
    .content { background: white; padding: 30px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; text-align: center; }
    .unsubscribe { margin-top: 10px; }
    .unsubscribe a { color: #667eea; text-decoration: none; }
    .alert-count { font-size: 14px; color: #6b7280; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Alert Digest Report</h1>
      <p>${digestFrequency === "daily" ? "Daily" : "Weekly"} Summary</p>
    </div>
    <div class="content">
      <p>Hello ${userName},</p>
      <p>Here's your ${digestFrequency} alert digest. You have <strong>${userAlerts.length}</strong> unresolved alert(s).</p>
      
      <div class="alert-count">
        ${userAlerts.length === 0 ? "✅ No alerts to report" : `⚠️ ${userAlerts.length} alert(s) requiring attention`}
      </div>

      ${alertsHtml}

      <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
        Log in to your dashboard to view more details and manage your alerts.
      </p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} LendAutomate. All rights reserved.</p>
      <div class="unsubscribe">
        <p>
          <a href="${unsubscribeUrl}">Unsubscribe from ${digestFrequency} digests</a>
        </p>
      </div>
    </div>
  </div>
</body>
</html>
    `;

    const response = await resend.emails.send({
      from: "alerts@lendautomate.com",
      to: userEmail,
      subject: `LendAutomate ${digestFrequency === "daily" ? "Daily" : "Weekly"} Alert Digest - ${userAlerts.length} Alert(s)`,
      html: emailHtml,
    });

    if (response.error) {
      console.error(`[AlertDigest] Error sending email: ${response.error.message}`);
      return false;
    }

    console.log(`[AlertDigest] Email sent successfully to ${userEmail}`);
    return true;
  } catch (error) {
    console.error(`[AlertDigest] Error sending digest email: ${error}`);
    return false;
  }
}

/**
 * Send daily alert digests to all users who have opted in
 */
export async function sendDailyAlertDigests(): Promise<void> {
  try {
    console.log("[AlertDigest] Starting daily digest job");

    // Get all users with daily digest enabled
    const usersWithDailyDigest = await db
      .select({
        userId: alertPreferences.userId,
        tenantId: alertPreferences.tenantId,
        digestFrequency: alertPreferences.digestFrequency,
      })
      .from(alertPreferences)
      .where(eq(alertPreferences.digestFrequency, "daily"));

    console.log(
      `[AlertDigest] Found ${usersWithDailyDigest.length} users with daily digest enabled`
    );

    for (const pref of usersWithDailyDigest) {
      try {
        // Get user email
        const user = await db
          .select()
          .from(users)
          .where(eq(users.id, pref.userId))
          .limit(1);

        if (!user || user.length === 0) {
          console.warn(`[AlertDigest] User ${pref.userId} not found`);
          continue;
        }

        await sendAlertDigestEmail(
          pref.userId,
          pref.tenantId,
          user[0].email,
          user[0].name || "User",
          "daily"
        );
      } catch (error) {
        console.error(
          `[AlertDigest] Error processing user ${pref.userId}: ${error}`
        );
      }
    }

    console.log("[AlertDigest] Daily digest job completed");
  } catch (error) {
    console.error(`[AlertDigest] Error in daily digest job: ${error}`);
  }
}

/**
 * Send weekly alert digests to all users who have opted in
 */
export async function sendWeeklyAlertDigests(): Promise<void> {
  try {
    console.log("[AlertDigest] Starting weekly digest job");

    // Get all users with weekly digest enabled
    const usersWithWeeklyDigest = await db
      .select({
        userId: alertPreferences.userId,
        tenantId: alertPreferences.tenantId,
        digestFrequency: alertPreferences.digestFrequency,
      })
      .from(alertPreferences)
      .where(eq(alertPreferences.digestFrequency, "weekly"));

    console.log(
      `[AlertDigest] Found ${usersWithWeeklyDigest.length} users with weekly digest enabled`
    );

    for (const pref of usersWithWeeklyDigest) {
      try {
        // Get user email
        const user = await db
          .select()
          .from(users)
          .where(eq(users.id, pref.userId))
          .limit(1);

        if (!user || user.length === 0) {
          console.warn(`[AlertDigest] User ${pref.userId} not found`);
          continue;
        }

        await sendAlertDigestEmail(
          pref.userId,
          pref.tenantId,
          user[0].email,
          user[0].name || "User",
          "weekly"
        );
      } catch (error) {
        console.error(
          `[AlertDigest] Error processing user ${pref.userId}: ${error}`
        );
      }
    }

    console.log("[AlertDigest] Weekly digest job completed");
  } catch (error) {
    console.error(`[AlertDigest] Error in weekly digest job: ${error}`);
  }
}
